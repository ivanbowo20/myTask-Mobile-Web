'use client';

import { createClient } from "@/lib/supabase/client";

function isSupabasePublicConfigured() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return false;
  if (/^YOUR_/i.test(url.trim()) || /^YOUR_/i.test(key.trim())) return false;
  return url.trim().startsWith("https://") || url.trim().startsWith("http://");
}

/**
 * Menghasilkan topik channel inbox deterministik tanpa mengekspos userId mentah.
 */
export function getInboxChannelTopic(userId) {
  if (!userId) return null;
  const str = String(userId);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `collab:inbox:${(h1 >>> 0).toString(16)}${(h2 >>> 0).toString(16)}`;
}

let sharedRealtimeClient = null;
function getRealtimeClient() {
  if (typeof window === "undefined" || !isSupabasePublicConfigured()) {
    return null;
  }
  if (!sharedRealtimeClient) {
    sharedRealtimeClient = createClient();
  }
  return sharedRealtimeClient;
}

/**
 * Mengirim sinyal broadcast instan (tanpa payload sensitif) ke channel tugas.
 */
export async function broadcastTaskSync({
  collabChannelKey,
  taskId,
  actorId,
  actorName = "Rekan",
  kind = "updated",
}) {
  if (!collabChannelKey) return false;
  const supabase = getRealtimeClient();
  if (!supabase) return false;

  const topic = `collab:task:${collabChannelKey}`;
  try {
    const existing = supabase
      .getChannels()
      .find((ch) => ch.topic === `realtime:${topic}` || ch.topic === topic);

    if (existing && existing.state === "joined") {
      await existing.send({
        type: "broadcast",
        event: "task_sync",
        payload: { taskId, actorId, actorName, kind, ts: Date.now() },
      });
      return true;
    }

    const tempChannel = supabase.channel(topic, {
      config: { broadcast: { self: false, ack: false } },
    });

    await new Promise((resolve) => {
      const timeout = setTimeout(() => {
        supabase.removeChannel(tempChannel).catch(() => {});
        resolve(false);
      }, 2500);

      tempChannel.subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          clearTimeout(timeout);
          try {
            await tempChannel.send({
              type: "broadcast",
              event: "task_sync",
              payload: { taskId, actorId, actorName, kind, ts: Date.now() },
            });
          } finally {
            setTimeout(() => {
              supabase.removeChannel(tempChannel).catch(() => {});
            }, 350);
          }
          resolve(true);
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          clearTimeout(timeout);
          supabase.removeChannel(tempChannel).catch(() => {});
          resolve(false);
        }
      });
    });

    return true;
  } catch {
    return false;
  }
}

/**
 * Mengirim sinyal ringan ke inbox user target agar notif Terima/Tolak langsung muncul.
 */
export async function broadcastInboxPing(targetUserId) {
  const topic = getInboxChannelTopic(targetUserId);
  if (!topic) return false;
  const supabase = getRealtimeClient();
  if (!supabase) return false;

  try {
    const tempChannel = supabase.channel(topic, {
      config: { broadcast: { self: false, ack: false } },
    });

    await new Promise((resolve) => {
      const timeout = setTimeout(() => {
        supabase.removeChannel(tempChannel).catch(() => {});
        resolve(false);
      }, 2500);

      tempChannel.subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          clearTimeout(timeout);
          try {
            await tempChannel.send({
              type: "broadcast",
              event: "inbox_ping",
              payload: { ts: Date.now() },
            });
          } finally {
            setTimeout(() => {
              supabase.removeChannel(tempChannel).catch(() => {});
            }, 350);
          }
          resolve(true);
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          clearTimeout(timeout);
          supabase.removeChannel(tempChannel).catch(() => {});
          resolve(false);
        }
      });
    });

    return true;
  } catch {
    return false;
  }
}

/**
 * Mengelola langganan channel Broadcast untuk tugas kolaborasi & inbox notifikasi.
 */
export function subscribeCollaborationChannels({
  userId,
  channelKeys = [],
  onTaskSignal,
  onInboxSignal,
  onStatusChange,
}) {
  const supabase = getRealtimeClient();
  if (!supabase || !userId) {
    onStatusChange?.("polling");
    return () => {};
  }

  const activeChannels = [];
  const uniqueKeys = Array.from(new Set(channelKeys.filter(Boolean)));

  for (const key of uniqueKeys) {
    const topic = `collab:task:${key}`;
    const ch = supabase
      .channel(topic, {
        config: { broadcast: { self: false, ack: false } },
      })
      .on("broadcast", { event: "task_sync" }, (msg) => {
        const payload = msg?.payload;
        if (!payload || payload.actorId === userId) return;
        onTaskSignal?.(payload);
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          onStatusChange?.("connected");
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          onStatusChange?.("polling");
        }
      });
    activeChannels.push(ch);
  }

  const inboxTopic = getInboxChannelTopic(userId);
  if (inboxTopic) {
    const inboxCh = supabase
      .channel(inboxTopic, {
        config: { broadcast: { self: false, ack: false } },
      })
      .on("broadcast", { event: "inbox_ping" }, (msg) => {
        onInboxSignal?.(msg?.payload || {});
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED" && uniqueKeys.length === 0) {
          onStatusChange?.("connected");
        }
      });
    activeChannels.push(inboxCh);
  }

  return () => {
    for (const ch of activeChannels) {
      supabase.removeChannel(ch).catch(() => {});
    }
  };
}
