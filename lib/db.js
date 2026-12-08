import { Pool } from "pg";
import crypto from "crypto";
import { getMockPool } from "./db-mock.js";

export function isPlaceholderEnv(value) {
  if (typeof value !== "string") return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  return /^YOUR_[A-Z0-9_]+_HERE$/i.test(trimmed);
}

export function isValidDatabaseUrl(rawUrl = process.env.DATABASE_URL) {
  if (isPlaceholderEnv(rawUrl)) return false;
  const trimmed = rawUrl.trim();
  if (!/^postgres(?:ql)?:\/\//i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return Boolean(parsed.hostname && !isPlaceholderEnv(parsed.hostname));
  } catch {
    return false;
  }
}

export function isUsingRealDatabase() {
  return isValidDatabaseUrl(process.env.DATABASE_URL);
}

function getResolvedConnectionString(rawUrl = process.env.DATABASE_URL) {
  if (!isValidDatabaseUrl(rawUrl)) return null;
  const trimmed = rawUrl.trim();

  try {
    const parsed = new URL(trimmed);
    // If connecting directly to Supabase db.<ref>.supabase.co, route through IPv4 pooler to prevent IPv6 ENOENT/timeout
    const match = parsed.hostname.match(/^db\.([a-z0-9]+)\.supabase\.co$/i);
    if (match) {
      const projectRef = match[1];
      const rawPoolerHost = process.env.DATABASE_POOLER_HOST;
      const poolerRegion = !isPlaceholderEnv(rawPoolerHost)
        ? rawPoolerHost.trim()
        : "aws-0-ap-southeast-1.pooler.supabase.com";
      // WHATWG URL.password is already percent-encoded; preserve as-is to avoid double-encoding special characters
      const encodedPassword = parsed.password || "";
      const dbPath = parsed.pathname && parsed.pathname !== "/" ? parsed.pathname : "/postgres";
      const search = parsed.search || "";
      return `postgresql://postgres.${projectRef}:${encodedPassword}@${poolerRegion}:6543${dbPath}${search}`;
    }
  } catch {
    // Return trimmed URL if parsing fails
  }
  return trimmed;
}

function getPoolMax() {
  const raw = process.env.PG_POOL_MAX;
  if (!isPlaceholderEnv(raw)) {
    const parsed = parseInt(raw.trim(), 10);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 50) {
      return parsed;
    }
  }
  return process.env.NODE_ENV === "production" ? 3 : 10;
}

function resolveSslOption(connectionString) {
  try {
    const parsed = new URL(connectionString);
    const isLocalHost =
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname === "::1";
    const sslMode = (parsed.searchParams.get("sslmode") || "").toLowerCase();
    if (sslMode === "disable") return false;
    if (isLocalHost && !sslMode) return false;
    return { rejectUnauthorized: false };
  } catch {
    return { rejectUnauthorized: false };
  }
}

export function getDbConfigSignature() {
  const connectionString = getResolvedConnectionString();
  if (!connectionString) return "mock";
  const max = getPoolMax();
  return crypto
    .createHash("sha256")
    .update(`${connectionString}|max=${max}`)
    .digest("hex");
}

export function isTransientDbError(err) {
  if (!err) return false;
  const code = String(err.code || "");
  const message = String(err.message || "");
  if (
    code === "ECONNRESET" ||
    code === "ETIMEDOUT" ||
    code === "EPIPE" ||
    code === "EAI_AGAIN" ||
    code === "57P01" ||
    code === "08006" ||
    code === "08001" ||
    code === "08003" ||
    code === "08P01" ||
    /Client network socket disconnected|secure TLS connection|terminated unexpectedly|socket hang up|Connection closed|connection timeout|timeout expired/i.test(
      message
    )
  ) {
    return true;
  }
  if (err.cause && err.cause !== err) {
    return isTransientDbError(err.cause);
  }
  return false;
}

export function getDbPool() {
  // Hormati mock/custom pool yang disuntikkan secara eksternal (misalnya oleh unit test)
  if (globalThis._pgPool && !(globalThis._pgPool instanceof Pool)) {
    return globalThis._pgPool;
  }

  const connectionString = getResolvedConnectionString();
  if (!connectionString) {
    if (globalThis._pgPool) {
      const stalePool = globalThis._pgPool;
      globalThis._pgPool = null;
      globalThis._pgPoolConfigHash = null;
      if (typeof stalePool?.end === "function") {
        stalePool.end().catch(() => {});
      }
    }
    return getMockPool();
  }

  const max = getPoolMax();
  const configHash = crypto
    .createHash("sha256")
    .update(`${connectionString}|max=${max}`)
    .digest("hex");

  if (!globalThis._pgPool || globalThis._pgPoolConfigHash !== configHash) {
    if (globalThis._pgPool) {
      const stalePool = globalThis._pgPool;
      if (typeof stalePool?.end === "function") {
        stalePool.end().catch(() => {});
      }
    }

    globalThis._pgPool = new Pool({
      connectionString,
      ssl: resolveSslOption(connectionString),
      max,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
    });
    globalThis._pgPoolConfigHash = configHash;

    // Prevent unhandled error event crash on idle database client
    globalThis._pgPool.on("error", (err) => {
      console.error("Unexpected error on idle pg client:", err);
    });

    // Bungkus pool.connect dengan retry backoff untuk menahan kegagalan TLS handshake / socket drop transien
    const rawConnect = globalThis._pgPool.connect.bind(globalThis._pgPool);
    globalThis._pgPool.connect = function resilientConnect(cb) {
      const attemptConnect = async () => {
        const delays = [150, 350];
        for (let attempt = 0; attempt <= delays.length; attempt++) {
          try {
            return await rawConnect();
          } catch (err) {
            if (attempt < delays.length && isTransientDbError(err)) {
              console.warn(
                `[DB] Transient TLS/socket error on pool.connect (attempt ${attempt + 1}/${delays.length + 1}), retrying in ${delays[attempt]}ms:`,
                err.message
              );
              await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
              continue;
            }
            throw err;
          }
        }
      };

      if (typeof cb === "function") {
        attemptConnect().then(
          (client) => cb(null, client, client.release.bind(client)),
          (err) => cb(err, undefined, () => {})
        );
        return undefined;
      }
      return attemptConnect();
    };

    try {
      const parsed = new URL(connectionString);
      console.info(`[DB] PostgreSQL pool initialized for ${parsed.hostname}:${parsed.port || "5432"} (max=${max})`);
    } catch {
      console.info(`[DB] PostgreSQL pool initialized (max=${max})`);
    }
  }
  return globalThis._pgPool;
}

/**
 * Menutup pool PostgreSQL lama (jika ada) dan memuat ulang koneksi baru dari environment aktif.
 * Memastikan perubahan DATABASE_URL / PG_POOL_MAX langsung aktif tanpa state pool usang.
 */
export async function reloadDbPool() {
  if (globalThis._pgPool) {
    const oldPool = globalThis._pgPool;
    globalThis._pgPool = null;
    globalThis._pgPoolConfigHash = null;
    try {
      if (typeof oldPool?.end === "function") {
        await oldPool.end();
      }
    } catch (err) {
      console.warn("[DB] Error while closing previous PostgreSQL pool:", err?.message || err);
    }
  }
  return getDbPool();
}

export async function query(text, params) {
  const p = getDbPool();
  const delays = [150, 350];
  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      return await p.query(text, params);
    } catch (err) {
      if (attempt < delays.length && isTransientDbError(err)) {
        console.warn(
          `[DB] Retrying database query after transient connection error (attempt ${attempt + 1}/${delays.length + 1}):`,
          err.message
        );
        await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
        continue;
      }
      throw err;
    }
  }
}

/**
 * Menjalankan fungsi di dalam transaksi PostgreSQL terisolasi.
 * Menjamin BEGIN, COMMIT, ROLLBACK saat terjadi error, dan selalu release client di blok finally.
 * 
 * @template T
 * @param {(client: import("pg").PoolClient) => Promise<T>} fn 
 * @returns {Promise<T>}
 */
export async function withTransaction(fn) {
  const pool = getDbPool();
  const client = await pool.connect();
  let hasError = false;
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    hasError = true;
    try {
      await client.query("ROLLBACK");
    } catch (_) {
      // Abaikan error rollback jika koneksi terputus
    }
    throw err;
  } finally {
    client.release(hasError);
  }
}
