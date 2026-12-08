'use client';

import { useEffect } from "react";
import { isChunkLoadFailure, purgeSwCachesAndReload } from "@/lib/pwa-recovery";

/**
 * Proteksi pemulihan otomatis 1x berbatas cooldown (30 detik) ketika browser
 * mengalami ChunkLoadError / stale build pasca deploy ulang atau cache SW lama.
 */
export default function ChunkErrorRecovery() {
  useEffect(() => {
    if (typeof window === "undefined" || window.__mytaskChunkRecoveryBound) {
      return undefined;
    }
    window.__mytaskChunkRecoveryBound = true;

    let timerId = null;
    const scheduleRecovery = () => {
      if (timerId) return;
      timerId = setTimeout(() => {
        timerId = null;
        purgeSwCachesAndReload({ bypassCooldown: false });
      }, 600);
    };

    const handleWindowError = (event) => {
      const target = event?.target;
      if (
        target &&
        target.tagName === "SCRIPT" &&
        typeof target.src === "string" &&
        target.src.includes("/_next/static/")
      ) {
        scheduleRecovery();
        return;
      }

      const err = event?.error || event?.message;
      const filename = event?.filename || "";
      if (isChunkLoadFailure(err, filename)) {
        scheduleRecovery();
      }
    };

    const handleUnhandledRejection = (event) => {
      if (isChunkLoadFailure(event?.reason)) {
        event.preventDefault?.();
        scheduleRecovery();
      }
    };

    window.addEventListener("error", handleWindowError, true);
    window.addEventListener("unhandledrejection", handleUnhandledRejection);

    return () => {
      if (timerId) clearTimeout(timerId);
      window.__mytaskChunkRecoveryBound = false;
      window.removeEventListener("error", handleWindowError, true);
      window.removeEventListener("unhandledrejection", handleUnhandledRejection);
    };
  }, []);

  return null;
}
