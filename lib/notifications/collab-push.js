/**
 * Collaboration Web Push Dispatcher (PWA Notifications)
 * lib/notifications/collab-push.js
 *
 * Mengirim notifikasi push langsung ke perangkat yang sudah mendaftarkan
 * PushSubscription di MyTask agar undangan kolaborasi & persetujuan
 * tidak tertahan di folder Spam email.
 */

import webpush from "web-push";
import { isPlaceholderEnv, query } from "../db.js";

function sanitizeInternalUrl(rawUrl) {
  if (typeof rawUrl !== "string") return "/tugas/kolaborasi";
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return "/tugas/kolaborasi";
  }
  return trimmed;
}

function getVapidConfig() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;

  if (
    isPlaceholderEnv(publicKey) ||
    isPlaceholderEnv(privateKey) ||
    !publicKey ||
    !privateKey
  ) {
    return null;
  }

  return {
    subject: "mailto:admin@mytask.local",
    publicKey: publicKey.trim(),
    privateKey: privateKey.trim(),
  };
}

/**
 * Mengirim push notification kolaborasi ke seluruh perangkat aktif milik userId.
 * Selalu fail-safe (tidak melempar error agar mutasi DB utama tetap berhasil).
 *
 * @returns {Promise<{ sentCount: number, hasSubscriptions: boolean, vapidConfigured: boolean, skipped?: string }>}
 */
export async function sendCollabPushNotification({
  userId,
  title,
  body,
  url = "/tugas/kolaborasi",
  tag = "mytask-collab",
}) {
  if (!userId) {
    return {
      sentCount: 0,
      hasSubscriptions: false,
      vapidConfigured: false,
      skipped: "missing_user",
    };
  }

  try {
    const subsResult = await query(
      `SELECT id, endpoint, p256dh, auth
         FROM public.push_subscriptions
        WHERE user_id = $1;`,
      [String(userId)]
    );

    const rows = subsResult?.rows || [];
    const hasSubscriptions = rows.length > 0;
    if (!hasSubscriptions) {
      return {
        sentCount: 0,
        hasSubscriptions: false,
        vapidConfigured: Boolean(getVapidConfig()),
        skipped: "no_subscription",
      };
    }

    const mockSender =
      typeof globalThis.__mockCollabPushSender === "function"
        ? globalThis.__mockCollabPushSender
        : null;

    const vapid = getVapidConfig();
    if (!mockSender && !vapid) {
      return {
        sentCount: 0,
        hasSubscriptions: true,
        vapidConfigured: false,
        skipped: "vapid_unconfigured",
      };
    }

    if (vapid && !mockSender) {
      webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);
    }

    const safeUrl = sanitizeInternalUrl(url);
    const payload = JSON.stringify({
      title: String(title || "Notifikasi Kolaborasi"),
      body: String(body || "Ada pembaruan kolaborasi baru di MyTask."),
      url: safeUrl,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: String(tag || "mytask-collab"),
    });

    let sentCount = 0;

    await Promise.allSettled(
      rows.map(async (sub) => {
        const pushSubscription = {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh,
            auth: sub.auth,
          },
        };

        try {
          if (mockSender) {
            await mockSender(pushSubscription, payload, { userId, url: safeUrl, tag });
          } else {
            await webpush.sendNotification(pushSubscription, payload);
          }
          sentCount += 1;
        } catch (pushErr) {
          if (pushErr?.statusCode === 404 || pushErr?.statusCode === 410) {
            await query(`DELETE FROM public.push_subscriptions WHERE id = $1;`, [sub.id]).catch(
              () => {}
            );
          }
        }
      })
    );

    return {
      sentCount,
      hasSubscriptions: true,
      vapidConfigured: Boolean(vapid || mockSender),
    };
  } catch (error) {
    console.warn("[COLLAB-PUSH] Gagal mengirim push notification:", error?.message || error);
    return {
      sentCount: 0,
      hasSubscriptions: false,
      vapidConfigured: Boolean(getVapidConfig()),
      skipped: "error",
    };
  }
}
