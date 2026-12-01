'use client';

import { useEffect } from 'react';

const RELOAD_STORAGE_KEY = 'mytask_chunk_reload_at';
const RELOAD_COOLDOWN_MS = 30_000;

function isChunkLoadFailure(errorLike, filename = '') {
  const name = String(errorLike?.name || '');
  const message = String(errorLike?.message || errorLike || '');
  const file = String(filename || '');

  if (
    name === 'ChunkLoadError' ||
    /Loading chunk [^\s]+ failed/i.test(message) ||
    /ChunkLoadError/i.test(message) ||
    /Failed to fetch dynamically imported module/i.test(message) ||
    /Importing a module script failed/i.test(message)
  ) {
    return true;
  }

  // HTML 404/500 yang dikembalikan untuk aset chunk JS lama -> "Unexpected token '<'"
  if (
    /Unexpected token ['"]?<['"]?/i.test(message) &&
    (!file || file.includes('/_next/static/'))
  ) {
    return true;
  }

  return false;
}

function triggerSafeOneTimeReload() {
  if (typeof window === 'undefined') return;
  try {
    const now = Date.now();
    const lastReload = Number(sessionStorage.getItem(RELOAD_STORAGE_KEY) || '0');
    if (Number.isFinite(lastReload) && now - lastReload < RELOAD_COOLDOWN_MS) {
      return;
    }
    sessionStorage.setItem(RELOAD_STORAGE_KEY, String(now));
  } catch {
    // Jika sessionStorage diblokir, tetap batasi lewat flag memori window
    if (window.__mytaskChunkReloadTriggered) return;
    window.__mytaskChunkReloadTriggered = true;
  }

  setTimeout(() => {
    window.location.reload();
  }, 800);
}

/**
 * Proteksi pemulihan otomatis 1x berbatas cooldown (30 detik) ketika browser
 * mengalami ChunkLoadError / stale build pasca deploy ulang atau restart server.
 */
export default function ChunkErrorRecovery() {
  useEffect(() => {
    const handleWindowError = (event) => {
      const target = event?.target;
      if (
        target &&
        target.tagName === 'SCRIPT' &&
        typeof target.src === 'string' &&
        target.src.includes('/_next/static/')
      ) {
        triggerSafeOneTimeReload();
        return;
      }

      const err = event?.error || event?.message;
      const filename = event?.filename || '';
      if (isChunkLoadFailure(err, filename)) {
        triggerSafeOneTimeReload();
      }
    };

    const handleUnhandledRejection = (event) => {
      if (isChunkLoadFailure(event?.reason)) {
        event.preventDefault?.();
        triggerSafeOneTimeReload();
      }
    };

    window.addEventListener('error', handleWindowError, true);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);

    return () => {
      window.removeEventListener('error', handleWindowError, true);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, []);

  return null;
}
