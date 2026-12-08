import test from "node:test";
import assert from "node:assert/strict";
import {
  generateInviteToken,
  hashInviteToken,
  encryptShareToken,
  decryptShareToken,
  sanitizeCallbackUrl,
  assertSameOrigin,
} from "../../lib/modules/collaboration/collab.schemas.js";
import * as collabService from "../../lib/modules/collaboration/collab.service.js";
import { query, withTransaction } from "../../lib/db.js";
import { mapRowToTask } from "../../lib/modules/tasks/task.schemas.js";
import { reconcileTaskCompletion } from "../../lib/sync/subtasks.js";
import { isChunkLoadFailure, detectInAppBrowser } from "../../lib/pwa-recovery.js";

function setupMockUsersAndTask() {
  // Force mock DB mode for deterministic unit test isolation
  process.env.DATABASE_URL = "";

  globalThis.__mockAuthDb = {
    user: [
      { id: "u-owner", name: "Ivan", email: "ivan@gmail.com", image: null, emailVerified: true },
      { id: "u-budi", name: "Budi", email: "budi@gmail.com", image: null, emailVerified: true },
      { id: "u-unverified", name: "Fake", email: "fake@email.com", image: null, emailVerified: false },
      { id: "u-carol", name: "Carol", email: "carol@gmail.com", image: null, emailVerified: true },
    ],
    session: [],
    account: [],
    verification: [],
  };

  globalThis.__mockPgStore = {
    tasks: [],
    categories: [],
    notebooks: [],
    notebook_categories: [],
    push_subscriptions: [],
    notifications: [],
    task_collaborators: [],
    task_invites: [],
    nextId: {
      tasks: 1,
      categories: 1,
      notebooks: 1,
      notebook_categories: 1,
      push_subscriptions: 1,
      notifications: 1,
      task_collaborators: 1,
      task_invites: 1,
    },
  };
}

test("token hashing & AES-256-GCM encryption menjaga kerahasiaan link undangan", () => {
  const raw = generateInviteToken();
  const hash1 = hashInviteToken(raw);
  const hash2 = hashInviteToken(raw);
  assert.equal(hash1, hash2);
  assert.notEqual(hash1, raw);
  assert.equal(hash1.length, 64);

  const sealed = encryptShareToken(raw);
  assert.notEqual(sealed, raw);
  assert.equal(decryptShareToken(sealed), raw);
  assert.equal(decryptShareToken(`${sealed}tampered`), null);
});

test("sanitizeCallbackUrl mencegah Open Redirect dan menerima path internal valid", () => {
  assert.equal(sanitizeCallbackUrl("/invite/abc_123"), "/invite/abc_123");
  assert.equal(sanitizeCallbackUrl("/tugas/kolaborasi?highlight=5"), "/tugas/kolaborasi?highlight=5");
  assert.equal(sanitizeCallbackUrl("//evil.com"), "/dashboard");
  assert.equal(sanitizeCallbackUrl("https://evil.com/phish"), "/dashboard");
  assert.equal(sanitizeCallbackUrl("/\\evil.com"), "/dashboard");
  assert.equal(sanitizeCallbackUrl("/invite/a\r\nb"), "/dashboard");
});

test("assertSameOrigin memblokir cross-site CSRF dan mengizinkan origin cocok", () => {
  const mkReq = (headersObj) => ({
    headers: {
      get: (k) => headersObj[k.toLowerCase()] ?? null,
    },
  });

  assert.equal(
    assertSameOrigin(mkReq({ host: "mytask.vercel.app", "sec-fetch-site": "cross-site" })),
    false
  );
  assert.equal(
    assertSameOrigin(mkReq({ host: "mytask.vercel.app", origin: "https://attacker.com" })),
    false
  );
  assert.equal(
    assertSameOrigin(mkReq({ host: "mytask.vercel.app", origin: "https://mytask.vercel.app" })),
    true
  );
});

test("alur email invite: wajib konfirmasi Terima/Tolak dan menolak akun unverified", async () => {
  setupMockUsersAndTask();

  const taskRes = await query(
    `INSERT INTO public.tasks (user_id, kategori_id, judul, deskripsi, deadline, reminder, prioritas, selesai, subtasks, dibuat_pada)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW()) RETURNING id;`,
    ["u-owner", null, "Makalah Kelompok", "", null, null, false, false, JSON.stringify([])]
  );
  const taskId = taskRes.rows[0].id;

  // Undang unverified email
  const invFake = await collabService.inviteCollaboratorByEmail(
    taskId,
    { id: "u-owner", name: "Ivan", email: "ivan@gmail.com" },
    "fake@email.com"
  );
  assert.equal(invFake.ok, true);

  const fakeInbox = await collabService.getCollabNotificationsForUser("u-unverified", "fake@email.com");
  assert.equal(fakeInbox.incomingInvites.length, 1);

  // Akun belum verified ditolak saat mencoba klaim invite email
  const fakeClaim = await collabService.respondToEmailInvite(
    fakeInbox.incomingInvites[0].id,
    { id: "u-unverified" },
    "accept"
  );
  assert.equal(fakeClaim.status, 403);

  // Undang akun Google terverifikasi (Budi)
  const invBudi = await collabService.inviteCollaboratorByEmail(
    taskId,
    { id: "u-owner", name: "Ivan", email: "ivan@gmail.com" },
    "budi@gmail.com"
  );
  assert.equal(invBudi.ok, true);

  const budiInbox = await collabService.getCollabNotificationsForUser("u-budi", "budi@gmail.com");
  assert.equal(budiInbox.incomingInvites.length, 1);

  const acceptRes = await collabService.respondToEmailInvite(
    budiInbox.incomingInvites[0].id,
    { id: "u-budi" },
    "accept"
  );
  assert.equal(acceptRes.ok, true);
  assert.equal(acceptRes.decision, "accepted");

  const collabState = await collabService.getTaskCollaboration(taskId, "u-budi");
  assert.equal(collabState.role, "editor");
  assert.equal(collabState.collaborators.length, 1);
  assert.equal(collabState.collaborators[0].email, "budi@gmail.com");
});

test("alur shareable link Request-to-Join, IDOR, dan rotasi channel key saat member dikeluarkan", async () => {
  setupMockUsersAndTask();

  const taskRes = await query(
    `INSERT INTO public.tasks (user_id, kategori_id, judul, deskripsi, deadline, reminder, prioritas, selesai, subtasks, dibuat_pada)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW()) RETURNING id;`,
    ["u-owner", null, "Presentasi Akhir", "", null, null, false, false, JSON.stringify([])]
  );
  const taskId = taskRes.rows[0].id;

  // Non-owner dilarang membuat link undangan
  const forbiddenLink = await collabService.getOrCreateShareLink(taskId, "u-carol");
  assert.equal(forbiddenLink.status, 403);

  const linkRes = await collabService.getOrCreateShareLink(taskId, "u-owner");
  assert.equal(linkRes.ok, true);
  const rawToken = linkRes.shareLink.token;

  const preview = await collabService.previewInviteLink(rawToken, "u-carol");
  assert.equal(preview.ok, true);
  assert.equal(preview.taskTitle, "Presentasi Akhir");

  // Carol ajukan Request-to-Join -> muncul di inbox Owner
  const reqRes = await collabService.submitJoinRequest(rawToken, {
    id: "u-carol",
    name: "Carol",
    email: "carol@gmail.com",
  });
  assert.equal(reqRes.status, "pending_approval");

  const ownerInbox = await collabService.getCollabNotificationsForUser("u-owner", "ivan@gmail.com");
  assert.equal(ownerInbox.incomingJoinRequests.length, 1);

  // Carol belum jadi anggota sebelum Owner Terima
  const outsiderCheck = await collabService.getTaskCollaboration(taskId, "u-carol");
  assert.equal(outsiderCheck.status, 404);

  // Owner menyetujui Carol
  const approveRes = await collabService.respondToJoinRequest(
    ownerInbox.incomingJoinRequests[0].id,
    { id: "u-owner", name: "Ivan" },
    "accept"
  );
  assert.equal(approveRes.ok, true);

  const carolAccess = await collabService.getTaskCollaboration(taskId, "u-carol");
  assert.equal(carolAccess.role, "editor");
  const initialChannelKey = carolAccess.collabChannelKey;

  // Carol dikeluarkan oleh Owner -> collab_channel_key harus berotasi
  const kickRes = await collabService.removeOrLeaveCollaborator(taskId, "u-owner", "u-carol");
  assert.equal(kickRes.ok, true);
  assert.notEqual(kickRes.newCollabChannelKey, initialChannelKey);

  const carolAfterKick = await collabService.getTaskCollaboration(taskId, "u-carol");
  assert.equal(carolAfterKick.status, 404);
});

test("mutasi atomik 50 sub-tugas paralel tidak saling menimpa antar kolaborator", async () => {
  setupMockUsersAndTask();

  const subtasks50 = Array.from({ length: 50 }, (_, idx) => ({
    id: `st-${idx + 1}`,
    judul: `Sub-tugas ke-${idx + 1}`,
    selesai: false,
  }));

  const taskRes = await query(
    `INSERT INTO public.tasks (user_id, kategori_id, judul, deskripsi, deadline, reminder, prioritas, selesai, subtasks, dibuat_pada)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW()) RETURNING id;`,
    ["u-owner", null, "Tugas 50 Subtask", "", null, null, false, false, JSON.stringify(subtasks50)]
  );
  const taskId = taskRes.rows[0].id;

  await query(
    `INSERT INTO public.task_collaborators (task_id, user_id, role, added_by)
     VALUES ($1, $2, 'editor', $3) ON CONFLICT (task_id, user_id) DO NOTHING;`,
    [taskId, "u-budi", "u-owner"]
  );

  async function atomicToggle(actorId, actorName, subtaskId) {
    return withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT t.*,
                EXISTS (
                  SELECT 1 FROM public.task_collaborators tc
                  WHERE tc.task_id = t.id AND tc.user_id = $2
                ) AS is_collaborator
           FROM public.tasks t
          WHERE t.id = $1 AND t.deleted_at IS NULL
          FOR UPDATE OF t;`,
        [taskId, actorId]
      );
      const row = lockRes.rows[0];
      const mapped = mapRowToTask(row, actorId);
      const rec = reconcileTaskCompletion(mapped.subtasks, {
        taskSelesai: mapped.selesai,
        manualToggleParentId: subtaskId,
      });
      await client.query(
        `UPDATE public.tasks
            SET subtasks = $1,
                selesai = $2,
                selesai_pada = $3,
                last_edited_by = $4,
                last_edited_by_name = $5
          WHERE id = $6;`,
        [JSON.stringify(rec.subtasks), rec.taskSelesai, null, actorId, actorName, taskId]
      );
    });
  }

  await atomicToggle("u-owner", "Ivan", "st-12");
  await atomicToggle("u-budi", "Budi", "st-27");

  const listRes = await query(
    `SELECT t.* FROM public.tasks t WHERE t.id = $1 AND t.deleted_at IS NULL;`,
    [taskId]
  );
  const finalTask = mapRowToTask(listRes.rows[0], "u-budi");
  const st12 = finalTask.subtasks.find((s) => s.id === "st-12");
  const st27 = finalTask.subtasks.find((s) => s.id === "st-27");

  assert.equal(finalTask.subtasks.length, 50);
  assert.equal(st12?.selesai, true);
  assert.equal(st27?.selesai, true);
  assert.equal(finalTask.lastEditedByName, "Budi");
});

test("A2 PWA Push diprioritaskan dan email hanya fallback jika belum punya push subscription aktif", async () => {
  setupMockUsersAndTask();

  const taskRes = await query(
    `INSERT INTO public.tasks (user_id, kategori_id, judul, deskripsi, deadline, reminder, prioritas, selesai, subtasks, dibuat_pada)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW()) RETURNING id;`,
    ["u-owner", null, "Laporan Praktikum", "", null, null, false, false, JSON.stringify([])]
  );
  const taskId = taskRes.rows[0].id;

  // Budi punya subscription aktif; Carol tidak punya subscription sama sekali
  await query(
    `INSERT INTO public.push_subscriptions (user_id, endpoint, p256dh, auth)
     VALUES ($1, $2, $3, $4);`,
    ["u-budi", "https://push.example/budi-1", "p256-budi", "auth-budi"]
  );

  const pushed = [];
  const emailed = [];

  globalThis.__mockCollabPushSender = async (sub, rawPayload, meta) => {
    pushed.push({ endpoint: sub.endpoint, payload: JSON.parse(rawPayload), meta });
  };
  globalThis.__mockCollabEmailSender = async (opts) => {
    emailed.push(opts);
    return { sent: true };
  };

  try {
    // 1. Invite Budi -> PWA Push terkirim ke /tugas/kolaborasi, Email TIDAK dikirim
    await collabService.inviteCollaboratorByEmail(
      taskId,
      { id: "u-owner", name: "Ivan", email: "ivan@gmail.com" },
      "budi@gmail.com"
    );
    assert.equal(pushed.length, 1);
    assert.equal(pushed[0].payload.url, "/tugas/kolaborasi");
    assert.equal(emailed.length, 0);

    // 2. Invite Carol (terdaftar, 0 push subscription) -> Fallback ke Email
    await collabService.inviteCollaboratorByEmail(
      taskId,
      { id: "u-owner", name: "Ivan", email: "ivan@gmail.com" },
      "carol@gmail.com"
    );
    assert.equal(emailed.length, 1);
    assert.equal(emailed[0].to, "carol@gmail.com");

    // 3. Invite akun baru belum terdaftar -> Fallback ke Email
    await collabService.inviteCollaboratorByEmail(
      taskId,
      { id: "u-owner", name: "Ivan", email: "ivan@gmail.com" },
      "temanbaru@gmail.com"
    );
    assert.equal(emailed.length, 2);
    assert.equal(emailed[1].to, "temanbaru@gmail.com");

    // 4. Subscription Budi kedaluwarsa (410 Gone) -> Dihapus & fallback kirim email
    globalThis.__mockCollabPushSender = async () => {
      const err = new Error("Gone");
      err.statusCode = 410;
      throw err;
    };
    await collabService.inviteCollaboratorByEmail(
      taskId,
      { id: "u-owner", name: "Ivan", email: "ivan@gmail.com" },
      "budi@gmail.com"
    );
    assert.equal(emailed.length, 3);
    assert.equal(emailed[2].to, "budi@gmail.com");
    const subsLeft = await query(
      `SELECT id FROM public.push_subscriptions WHERE user_id = $1;`,
      ["u-budi"]
    );
    assert.equal(subsLeft.rows.length, 0);
  } finally {
    delete globalThis.__mockCollabPushSender;
    delete globalThis.__mockCollabEmailSender;
  }
});

test("isChunkLoadFailure dan detectInAppBrowser mendeteksi chunk 404 HTML & WebView TikTok/WhatsApp", () => {
  assert.equal(isChunkLoadFailure({ name: "ChunkLoadError", message: "Loading chunk 123 failed" }), true);
  assert.equal(
    isChunkLoadFailure({ message: "Unexpected token '<'" }, "https://app.vercel.app/_next/static/chunks/main.js"),
    true
  );
  assert.equal(
    isChunkLoadFailure({ message: "Unexpected token '<'" }, "https://app.vercel.app/api/other"),
    false
  );
  assert.equal(isChunkLoadFailure({ message: "Network request failed" }), false);

  assert.deepEqual(detectInAppBrowser("Mozilla/5.0 ... BytedanceWebview/1.0"), {
    isInApp: true,
    appName: "TikTok",
  });
  assert.deepEqual(detectInAppBrowser("WhatsApp/2.24 Android"), {
    isInApp: true,
    appName: "WhatsApp",
  });
  assert.deepEqual(detectInAppBrowser("Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36"), {
    isInApp: true,
    appName: "Browser Aplikasi",
  });
  assert.deepEqual(
    detectInAppBrowser("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36"),
    { isInApp: false, appName: "" }
  );
});
