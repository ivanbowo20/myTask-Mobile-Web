/**
 * Collaboration Domain Schemas, Validation, Crypto & Security Guards
 * lib/modules/collaboration/collab.schemas.js
 */

import crypto from "crypto";
import { isPlaceholderEnv } from "../../db.js";
import { sanitizePlainText } from "../../sync/subtasks.js";

export const MAX_COLLABORATORS_PER_TASK = 15;
export const MAX_PENDING_INVITES_PER_TASK = 20;
export const INVITE_TTL_DAYS = 7;
export const INVITE_TTL_MS = INVITE_TTL_DAYS * 24 * 60 * 60 * 1000;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RAW_TOKEN_REGEX = /^[A-Za-z0-9_-]{32,128}$/;

function getCollabEncryptionKey() {
  const rawSecret = process.env.BETTER_AUTH_SECRET;
  const material =
    !isPlaceholderEnv(rawSecret) && rawSecret.trim().length >= 16
      ? rawSecret.trim()
      : globalThis.__ephemeralBetterAuthSecret ||
        (globalThis.__ephemeralBetterAuthSecret = crypto.randomBytes(32).toString("hex"));

  return crypto
    .createHash("sha256")
    .update(`mytask-collab-token:${material}`)
    .digest();
}

/**
 * Menghasilkan token undangan acak kriptografis 256-bit (URL-safe).
 *
 * @returns {string}
 */
export function generateInviteToken() {
  return crypto.randomBytes(32).toString("base64url");
}

/**
 * Menghasilkan hash SHA-256 deterministik dari raw token untuk disimpan di database.
 * Mencegah kebocoran token aktif apabila terjadi read-only dump database.
 *
 * @param {string} rawToken
 * @returns {string}
 */
export function hashInviteToken(rawToken) {
  if (typeof rawToken !== "string" || !rawToken) return "";
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

/**
 * Mengenkripsi token mentah (AES-256-GCM) agar Owner dapat menyalin ulang link aktif.
 *
 * @param {string} rawToken
 * @returns {string}
 */
export function encryptShareToken(rawToken) {
  const key = getCollabEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(String(rawToken), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${authTag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

/**
 * Mendekripsi token link undangan terenkripsi milik Owner.
 *
 * @param {string} sealed
 * @returns {string | null}
 */
export function decryptShareToken(sealed) {
  if (typeof sealed !== "string") return null;
  const parts = sealed.split(".");
  if (parts.length !== 3) return null;
  try {
    const key = getCollabEncryptionKey();
    const iv = Buffer.from(parts[0], "base64url");
    const authTag = Buffer.from(parts[1], "base64url");
    const encrypted = Buffer.from(parts[2], "base64url");
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

export function isValidEmailFormat(email) {
  if (typeof email !== "string") return false;
  const trimmed = email.trim();
  if (trimmed.length < 5 || trimmed.length > 254) return false;
  return EMAIL_REGEX.test(trimmed);
}

export function normalizeEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

export function isValidRawInviteToken(token) {
  return typeof token === "string" && RAW_TOKEN_REGEX.test(token.trim());
}

/**
 * Membersihkan callbackUrl agar hanya mengizinkan path relatif internal (anti Open Redirect).
 *
 * @param {string | null | undefined} rawUrl
 * @param {string} [fallback="/dashboard"]
 * @returns {string}
 */
export function sanitizeCallbackUrl(rawUrl, fallback = "/dashboard") {
  if (typeof rawUrl !== "string") return fallback;
  const trimmed = rawUrl.trim();
  if (!trimmed) return fallback;
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  if (/[\r\n\0]/.test(trimmed)) {
    return fallback;
  }
  try {
    const parsed = new URL(trimmed, "http://localhost");
    if (parsed.origin !== "http://localhost") {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/**
 * Validasi CSRF berbasis Origin / Host / Sec-Fetch-Site untuk endpoint mutasi kolaborasi.
 * Melindungi aplikasi ketika cookie sesi menggunakan SameSite=None.
 *
 * @param {Request} request
 * @returns {boolean}
 */
export function assertSameOrigin(request) {
  if (!request?.headers) return false;

  const secFetchSite = (request.headers.get("sec-fetch-site") || "").toLowerCase();
  if (secFetchSite === "cross-site") {
    return false;
  }

  const allowedHosts = new Set();
  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = request.headers.get("host");
  if (forwardedHost) allowedHosts.add(forwardedHost.split(",")[0].trim().toLowerCase());
  if (host) allowedHosts.add(host.split(",")[0].trim().toLowerCase());

  const candidateUrls = [
    process.env.APP_URL,
    process.env.BETTER_AUTH_URL,
    process.env.NEXT_PUBLIC_APP_URL,
  ];
  for (const raw of candidateUrls) {
    if (!isPlaceholderEnv(raw)) {
      try {
        allowedHosts.add(new URL(raw.trim()).host.toLowerCase());
      } catch {
        // Ignore malformed configured URL
      }
    }
  }
  if (process.env.VERCEL_URL) {
    allowedHosts.add(process.env.VERCEL_URL.trim().toLowerCase());
  }

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      return allowedHosts.has(new URL(origin).host.toLowerCase());
    } catch {
      return false;
    }
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return allowedHosts.has(new URL(referer).host.toLowerCase());
    } catch {
      return false;
    }
  }

  return true;
}

/**
 * Membersihkan baris user menjadi DTO kolaborator aman (tanpa field sensitif).
 */
export function serializeCollaborator(row) {
  if (!row) return null;
  return {
    id: String(row.user_id || row.id || ""),
    name: sanitizePlainText(row.name || row.user_name || "Pengguna", 120) || "Pengguna",
    email: String(row.email || row.user_email || ""),
    image: row.image || row.user_image || null,
    emailVerified: Boolean(row.email_verified ?? row.emailVerified),
    role: row.role || "editor",
    joinedAt: row.joined_at ? new Date(row.joined_at).toISOString() : null,
  };
}

/**
 * Membersihkan baris invite/join_request menjadi DTO UI yang aman.
 */
export function serializeCollabNotification(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    taskId: Number(row.task_id),
    taskTitle: sanitizePlainText(row.task_title || "Tugas Tanpa Judul", 255) || "Tugas Tanpa Judul",
    inviteType: row.invite_type,
    status: row.status,
    actorName: sanitizePlainText(row.actor_name || "Pengguna", 120) || "Pengguna",
    actorEmail: String(row.actor_email || ""),
    actorImage: row.actor_image || null,
    actorVerified: Boolean(row.actor_verified),
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
    expiresAt: row.expires_at ? new Date(row.expires_at).toISOString() : null,
  };
}
