/**
 * Single Source of Truth untuk versi aplikasi & metadata rilis MyTask.
 */

export const APP_NAME = "MyTask";
export const APP_SEMVER = "1.5.0";
export const APP_VERSION = `v${APP_SEMVER}`;

export const APP_RELEASE_SUMMARY =
  "Tema Natal (Christmas Square), Tema Cosmic Galaxy, dan Kolaborasi Tugas Real-Time";

export const WHATS_NEW_STORAGE_KEY = "mytask_whatsnew_v1_5_0_seen";
export const OPEN_WHATS_NEW_EVENT = "mytask:open-whats-new";

export function triggerOpenWhatsNew() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(OPEN_WHATS_NEW_EVENT));
}
