/**
 * Client PWA Cache Recovery & In-App Browser Detection Helpers
 * lib/pwa-recovery.js
 */

export const CHUNK_RELOAD_STORAGE_KEY = "mytask_chunk_reload_at";
export const CHUNK_RELOAD_COOLDOWN_MS = 30_000;

export function isChunkLoadFailure(errorLike, filename = "") {
  const name = String(errorLike?.name || "");
  const message = String(errorLike?.message || errorLike || "");
  const file = String(filename || "");

  if (
    name === "ChunkLoadError" ||
    /Loading chunk [^\s]+ failed/i.test(message) ||
    /ChunkLoadError/i.test(message) ||
    /Failed to fetch dynamically imported module/i.test(message) ||
    /Importing a module script failed/i.test(message)
  ) {
    return true;
  }

  if (
    /Unexpected token ['"]?<['"]?/i.test(message) &&
    (!file || file.includes("/_next/static/"))
  ) {
    return true;
  }

  return false;
}

/**
 * Membersihkan seluruh cache Service Worker (shells & chunks) serta memicu
 * update/unregister SW basi sebelum memuat ulang halaman secara bersih.
 */
export async function purgeSwCachesAndReload({ bypassCooldown = false } = {}) {
  if (typeof window === "undefined") return false;

  if (!bypassCooldown) {
    try {
      const now = Date.now();
      const lastReload = Number(sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY) || "0");
      if (Number.isFinite(lastReload) && now - lastReload < CHUNK_RELOAD_COOLDOWN_MS) {
        return false;
      }
      sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
    } catch {
      if (window.__mytaskChunkReloadTriggered) return false;
      window.__mytaskChunkReloadTriggered = true;
    }
  } else {
    try {
      sessionStorage.removeItem(CHUNK_RELOAD_STORAGE_KEY);
    } catch {
      // Abaikan jika sessionStorage diblokir
    }
    window.__mytaskChunkReloadTriggered = false;
  }

  try {
    if ("caches" in window && window.caches) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((key) => window.caches.delete(key).catch(() => false)));
    }
  } catch {
    // Abaikan kegagalan penghapusan cache
  }

  try {
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        regs.map((reg) => reg.unregister().catch(() => false))
      );
    }
  } catch {
    // Abaikan kegagalan unregister SW
  }

  try {
    const targetUrl = new URL(window.location.href);
    targetUrl.searchParams.set("_v", String(Date.now()));
    window.location.replace(targetUrl.toString());
  } catch {
    window.location.reload();
  }

  return true;
}

/**
 * Mendeteksi In-App Browser / WebView (WhatsApp, TikTok, Instagram, Facebook, LINE)
 * yang memblokir Google OAuth dan menahan cache HTTP secara agresif.
 */
export function detectInAppBrowser(userAgent = "") {
  const ua =
    typeof userAgent === "string" && userAgent
      ? userAgent
      : typeof navigator !== "undefined"
        ? String(navigator.userAgent || "")
        : "";

  if (!ua) return { isInApp: false, appName: "" };

  if (/WhatsApp/i.test(ua)) return { isInApp: true, appName: "WhatsApp" };
  if (/BytedanceWebview|musical_ly|TikTok|TTWebView/i.test(ua)) {
    return { isInApp: true, appName: "TikTok" };
  }
  if (/Instagram/i.test(ua)) return { isInApp: true, appName: "Instagram" };
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return { isInApp: true, appName: "Facebook" };
  if (/\bLine\//i.test(ua)) return { isInApp: true, appName: "LINE" };
  if (/;\s*wv\b/i.test(ua)) return { isInApp: true, appName: "Browser Aplikasi" };

  return { isInApp: false, appName: "" };
}
