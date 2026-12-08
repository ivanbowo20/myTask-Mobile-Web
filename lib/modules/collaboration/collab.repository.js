/**
 * Collaboration Data Access Layer (Repository)
 * lib/modules/collaboration/collab.repository.js
 *
 * Seluruh query memakai parameterized SQL ($1, $2) dan transaksi atomik
 * untuk memastikan zero SQLi, zero IDOR, serta konsistensi status kolaborasi.
 */

import { query, withTransaction } from "../../db.js";
import {
  decryptShareToken,
  serializeCollaborator,
  serializeCollabNotification,
} from "./collab.schemas.js";

/**
 * Memeriksa akses pengguna terhadap suatu tugas (owner vs active editor vs outsider).
 */
export async function getTaskAccess(taskId, userId, client = null) {
  const exec = client ? client.query.bind(client) : query;
  const result = await exec(
    `SELECT t.id,
            t.user_id,
            t.judul,
            t.collab_channel_key,
            t.updated_at,
            EXISTS (
              SELECT 1
                FROM public.task_collaborators tc
               WHERE tc.task_id = t.id
                 AND tc.user_id = $2
            ) AS is_collaborator
       FROM public.tasks t
      WHERE t.id = $1
        AND t.deleted_at IS NULL
      LIMIT 1;`,
    [taskId, userId]
  );

  const row = result.rows[0];
  if (!row) {
    return { exists: false, isOwner: false, isCollaborator: false, role: null, task: null };
  }

  const isOwner = row.user_id === userId;
  const isCollaborator = Boolean(row.is_collaborator);
  return {
    exists: true,
    isOwner,
    isCollaborator,
    role: isOwner ? "owner" : isCollaborator ? "editor" : null,
    task: {
      id: Number(row.id),
      userId: row.user_id,
      judul: row.judul,
      collabChannelKey: row.collab_channel_key || null,
      updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
    },
  };
}

/**
 * Merotasi UUID collab_channel_key sehingga mantan anggota/link yang dicabut
 * langsung terputus dari channel Realtime Broadcast.
 */
export async function rotateTaskChannelKey(taskId, client = null) {
  const exec = client ? client.query.bind(client) : query;
  const res = await exec(
    `UPDATE public.tasks
        SET collab_channel_key = gen_random_uuid()
      WHERE id = $1
        AND deleted_at IS NULL
      RETURNING collab_channel_key;`,
    [taskId]
  );
  return res.rows[0]?.collab_channel_key || null;
}

/**
 * Mencari info user berdasarkan ID (termasuk status emailVerified dari Better Auth).
 */
export async function findUserById(userId) {
  const res = await query(
    `SELECT id, name, email, image, "emailVerified" AS email_verified
       FROM public."user"
      WHERE id = $1
      LIMIT 1;`,
    [userId]
  );
  return res.rows[0] || null;
}

/**
 * Mencari info user berdasarkan email (case-insensitive).
 */
export async function findUserByEmail(email) {
  const res = await query(
    `SELECT id, name, email, image, "emailVerified" AS email_verified
       FROM public."user"
      WHERE LOWER(email) = LOWER($1)
      LIMIT 1;`,
    [email]
  );
  return res.rows[0] || null;
}

/**
 * Mengambil status lengkap kolaborasi suatu tugas (Owner, Anggota Aktif, Pending Email Invites,
 * Pending Request-to-Join, dan Share Link aktif jika pemanggil adalah Owner).
 */
export async function getTaskCollaborationDetails(taskId, isOwner) {
  const [ownerRes, collabRes, pendingEmailRes, joinReqRes, linkRes] = await Promise.all([
    query(
      `SELECT u.id AS user_id, u.name, u.email, u.image, u."emailVerified" AS email_verified, 'owner' AS role, t.dibuat_pada AS joined_at
         FROM public.tasks t
         JOIN public."user" u ON u.id = t.user_id
        WHERE t.id = $1 AND t.deleted_at IS NULL
        LIMIT 1;`,
      [taskId]
    ),
    query(
      `SELECT tc.user_id, u.name, u.email, u.image, u."emailVerified" AS email_verified, tc.role, tc.joined_at
         FROM public.task_collaborators tc
         JOIN public."user" u ON u.id = tc.user_id
        WHERE tc.task_id = $1
        ORDER BY tc.joined_at ASC;`,
      [taskId]
    ),
    isOwner
      ? query(
          `SELECT id, invite_email, status, created_at, expires_at
             FROM public.task_invites
            WHERE task_id = $1
              AND invite_type = 'email_invite'
              AND status = 'pending'
              AND expires_at > NOW()
            ORDER BY created_at DESC;`,
          [taskId]
        )
      : Promise.resolve({ rows: [] }),
    isOwner
      ? query(
          `SELECT ti.id, ti.task_id, t.judul AS task_title, ti.invite_type, ti.status, ti.created_at, ti.expires_at,
                  u.name AS actor_name, u.email AS actor_email, u.image AS actor_image, u."emailVerified" AS actor_verified
             FROM public.task_invites ti
             JOIN public.tasks t ON t.id = ti.task_id
             JOIN public."user" u ON u.id = ti.requester_user_id
            WHERE ti.task_id = $1
              AND ti.invite_type = 'join_request'
              AND ti.status = 'pending'
              AND ti.expires_at > NOW()
            ORDER BY ti.created_at DESC;`,
          [taskId]
        )
      : Promise.resolve({ rows: [] }),
    isOwner
      ? query(
          `SELECT id, share_token_encrypted, expires_at, created_at
             FROM public.task_invites
            WHERE task_id = $1
              AND invite_type = 'share_link'
              AND status = 'pending'
              AND expires_at > NOW()
            ORDER BY created_at DESC
            LIMIT 1;`,
          [taskId]
        )
      : Promise.resolve({ rows: [] }),
  ]);

  const activeLinkRow = linkRes.rows[0] || null;
  const decryptedToken = activeLinkRow?.share_token_encrypted
    ? decryptShareToken(activeLinkRow.share_token_encrypted)
    : null;

  return {
    owner: serializeCollaborator(ownerRes.rows[0]),
    collaborators: collabRes.rows.map(serializeCollaborator),
    pendingEmailInvites: pendingEmailRes.rows.map((r) => ({
      id: Number(r.id),
      email: r.invite_email,
      status: r.status,
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : null,
      expiresAt: r.expires_at ? new Date(r.expires_at).toISOString() : null,
    })),
    pendingJoinRequests: joinReqRes.rows.map(serializeCollabNotification),
    activeShareLink:
      activeLinkRow && decryptedToken
        ? {
            id: Number(activeLinkRow.id),
            token: decryptedToken,
            expiresAt: new Date(activeLinkRow.expires_at).toISOString(),
            createdAt: new Date(activeLinkRow.created_at).toISOString(),
          }
        : null,
  };
}

/**
 * Menghitung jumlah kolaborator aktif dan pending invite pada satu tugas.
 */
export async function countTaskCollaborationUsage(taskId) {
  const [collabRes, inviteRes] = await Promise.all([
    query(`SELECT COUNT(*)::int AS count FROM public.task_collaborators WHERE task_id = $1;`, [taskId]),
    query(
      `SELECT COUNT(*)::int AS count
         FROM public.task_invites
        WHERE task_id = $1
          AND invite_type IN ('email_invite', 'join_request')
          AND status = 'pending'
          AND expires_at > NOW();`,
      [taskId]
    ),
  ]);
  return {
    collaboratorCount: collabRes.rows[0]?.count || 0,
    pendingCount: inviteRes.rows[0]?.count || 0,
  };
}

/**
 * Membuat / memperbarui undangan email pending (idempotent per task + email).
 */
export async function upsertEmailInvite({ taskId, ownerId, inviteEmail, expiresAt }) {
  const existing = await query(
    `SELECT id
       FROM public.task_invites
      WHERE task_id = $1
        AND invite_type = 'email_invite'
        AND LOWER(invite_email) = LOWER($2)
        AND status = 'pending'
        AND expires_at > NOW()
      LIMIT 1;`,
    [taskId, inviteEmail]
  );

  if (existing.rows.length > 0) {
    const upd = await query(
      `UPDATE public.task_invites
          SET expires_at = $1, created_at = NOW()
        WHERE id = $2
        RETURNING *;`,
      [expiresAt, existing.rows[0].id]
    );
    return upd.rows[0];
  }

  const ins = await query(
    `INSERT INTO public.task_invites (task_id, created_by, invite_type, invite_email, status, expires_at)
     VALUES ($1, $2, 'email_invite', $3, 'pending', $4)
     RETURNING *;`,
    [taskId, ownerId, inviteEmail, expiresAt]
  );
  return ins.rows[0];
}

/**
 * Membuat shareable invite link baru (dan mencabut link lama + rotate channel jika diminta).
 */
export async function replaceShareLinkInvite({
  taskId,
  ownerId,
  tokenHash,
  shareTokenEncrypted,
  expiresAt,
  rotateChannel = false,
}) {
  return withTransaction(async (client) => {
    await client.query(
      `UPDATE public.task_invites
          SET status = 'revoked', responded_at = NOW()
        WHERE task_id = $1
          AND invite_type = 'share_link'
          AND status = 'pending';`,
      [taskId]
    );

    const ins = await client.query(
      `INSERT INTO public.task_invites (task_id, created_by, invite_type, token_hash, share_token_encrypted, status, expires_at)
       VALUES ($1, $2, 'share_link', $3, $4, 'pending', $5)
       RETURNING id, expires_at, created_at;`,
      [taskId, ownerId, tokenHash, shareTokenEncrypted, expiresAt]
    );

    if (rotateChannel) {
      await rotateTaskChannelKey(taskId, client);
    }

    return ins.rows[0];
  });
}

/**
 * Mencabut semua share link aktif & menolak join request pending dari link tsb.
 */
export async function revokeShareLinksForTask(taskId) {
  return withTransaction(async (client) => {
    const revokedRes = await client.query(
      `UPDATE public.task_invites
          SET status = 'revoked', responded_at = NOW()
        WHERE task_id = $1
          AND invite_type IN ('share_link', 'join_request')
          AND status = 'pending';`,
      [taskId]
    );

    await rotateTaskChannelKey(taskId, client);
    return revokedRes.rowCount || 0;
  });
}

/**
 * Mengambil preview aman link undangan berdasarkan SHA-256 token_hash.
 */
export async function findActiveShareLinkByHash(tokenHash) {
  const res = await query(
    `SELECT ti.id AS invite_id,
            ti.task_id,
            ti.expires_at,
            t.judul AS task_title,
            t.user_id AS owner_id,
            u.name AS owner_name,
            u.image AS owner_image
       FROM public.task_invites ti
       JOIN public.tasks t ON t.id = ti.task_id
       JOIN public."user" u ON u.id = t.user_id
      WHERE ti.token_hash = $1
        AND ti.invite_type = 'share_link'
        AND ti.status = 'pending'
        AND ti.expires_at > NOW()
        AND t.deleted_at IS NULL
      LIMIT 1;`,
    [tokenHash]
  );
  return res.rows[0] || null;
}

/**
 * Mengajukan atau membaca status Request-to-Join milik user untuk sebuah link tugas.
 */
export async function upsertJoinRequest({ taskId, ownerId, requesterUserId, parentInviteId, expiresAt }) {
  const existing = await query(
    `SELECT id, status, created_at, expires_at
       FROM public.task_invites
      WHERE task_id = $1
        AND invite_type = 'join_request'
        AND requester_user_id = $2
        AND status = 'pending'
        AND expires_at > NOW()
      LIMIT 1;`,
    [taskId, requesterUserId]
  );

  if (existing.rows.length > 0) {
    return { row: existing.rows[0], created: false };
  }

  const ins = await query(
    `INSERT INTO public.task_invites (task_id, created_by, invite_type, requester_user_id, parent_invite_id, status, expires_at)
     VALUES ($1, $2, 'join_request', $3, $4, 'pending', $5)
     RETURNING id, status, created_at, expires_at;`,
    [taskId, ownerId, requesterUserId, parentInviteId, expiresAt]
  );
  return { row: ins.rows[0], created: true };
}

/**
 * Mengambil seluruh notifikasi persetujuan kolaborasi untuk user aktif:
 * 1) Undangan email masuk untuk user ini (`email_invite`)
 * 2) Permintaan gabung masuk ke tugas milik user ini (`join_request`)
 */
export async function listPendingCollabNotifications(userId, userEmail) {
  const [incomingEmailRes, incomingJoinRes] = await Promise.all([
    userEmail
      ? query(
          `SELECT ti.id, ti.task_id, t.judul AS task_title, ti.invite_type, ti.status, ti.created_at, ti.expires_at,
                  u.name AS actor_name, u.email AS actor_email, u.image AS actor_image, u."emailVerified" AS actor_verified
             FROM public.task_invites ti
             JOIN public.tasks t ON t.id = ti.task_id
             JOIN public."user" u ON u.id = t.user_id
            WHERE ti.invite_type = 'email_invite'
              AND LOWER(ti.invite_email) = LOWER($1)
              AND ti.status = 'pending'
              AND ti.expires_at > NOW()
              AND t.deleted_at IS NULL
            ORDER BY ti.created_at DESC;`,
          [userEmail]
        )
      : Promise.resolve({ rows: [] }),
    query(
      `SELECT ti.id, ti.task_id, t.judul AS task_title, ti.invite_type, ti.status, ti.created_at, ti.expires_at,
              u.name AS actor_name, u.email AS actor_email, u.image AS actor_image, u."emailVerified" AS actor_verified
         FROM public.task_invites ti
         JOIN public.tasks t ON t.id = ti.task_id
         JOIN public."user" u ON u.id = ti.requester_user_id
        WHERE ti.invite_type = 'join_request'
          AND t.user_id = $1
          AND ti.status = 'pending'
          AND ti.expires_at > NOW()
          AND t.deleted_at IS NULL
        ORDER BY ti.created_at DESC;`,
      [userId]
    ),
  ]);

  return {
    incomingInvites: incomingEmailRes.rows.map(serializeCollabNotification),
    incomingJoinRequests: incomingJoinRes.rows.map(serializeCollabNotification),
  };
}

/**
 * Merespons undangan email masuk (Terima / Tolak) secara atomik.
 */
export async function resolveEmailInviteTransaction({ inviteId, userId, userEmail, decision }) {
  return withTransaction(async (client) => {
    const res = await client.query(
      `SELECT ti.*, t.user_id AS owner_id, t.collab_channel_key
         FROM public.task_invites ti
         JOIN public.tasks t ON t.id = ti.task_id
        WHERE ti.id = $1
          AND ti.invite_type = 'email_invite'
          AND t.deleted_at IS NULL
        FOR UPDATE OF ti;`,
      [inviteId]
    );
    const invite = res.rows[0];
    if (!invite) {
      return { error: "Undangan tidak ditemukan.", status: 404 };
    }
    if (!userEmail || String(invite.invite_email || "").toLowerCase() !== userEmail.toLowerCase()) {
      return { error: "Anda tidak memiliki akses terhadap undangan ini.", status: 403 };
    }
    if (invite.status !== "pending") {
      return { error: "Undangan ini sudah diproses sebelumnya.", status: 409 };
    }
    if (new Date(invite.expires_at).getTime() <= Date.now()) {
      return { error: "Undangan ini telah kedaluwarsa.", status: 410 };
    }

    const nextStatus = decision === "accept" ? "accepted" : "declined";
    await client.query(
      `UPDATE public.task_invites
          SET status = $1, responded_at = NOW()
        WHERE id = $2;`,
      [nextStatus, invite.id]
    );

    if (decision === "accept" && invite.owner_id !== userId) {
      await client.query(
        `INSERT INTO public.task_collaborators (task_id, user_id, role, added_by)
         VALUES ($1, $2, 'editor', $3)
         ON CONFLICT (task_id, user_id) DO NOTHING;`,
        [invite.task_id, userId, invite.owner_id]
      );
    }

    return {
      ok: true,
      taskId: Number(invite.task_id),
      ownerId: invite.owner_id,
      collabChannelKey: invite.collab_channel_key,
      decision: nextStatus,
    };
  });
}

/**
 * Merespons permintaan Request-to-Join oleh Owner (Terima / Tolak) secara atomik.
 */
export async function resolveJoinRequestTransaction({ inviteId, ownerId, decision }) {
  return withTransaction(async (client) => {
    const res = await client.query(
      `SELECT ti.*, t.user_id AS owner_id, t.collab_channel_key
         FROM public.task_invites ti
         JOIN public.tasks t ON t.id = ti.task_id
        WHERE ti.id = $1
          AND ti.invite_type = 'join_request'
          AND t.deleted_at IS NULL
        FOR UPDATE OF ti;`,
      [inviteId]
    );
    const invite = res.rows[0];
    if (!invite) {
      return { error: "Permintaan gabung tidak ditemukan.", status: 404 };
    }
    if (invite.owner_id !== ownerId) {
      return { error: "Hanya pemilik tugas yang dapat menyetujui permintaan ini.", status: 403 };
    }
    if (invite.status !== "pending") {
      return { error: "Permintaan gabung sudah diproses sebelumnya.", status: 409 };
    }
    if (new Date(invite.expires_at).getTime() <= Date.now()) {
      return { error: "Permintaan gabung telah kedaluwarsa.", status: 410 };
    }

    const nextStatus = decision === "accept" ? "accepted" : "declined";
    await client.query(
      `UPDATE public.task_invites
          SET status = $1, responded_at = NOW()
        WHERE id = $2;`,
      [nextStatus, invite.id]
    );

    if (decision === "accept" && invite.requester_user_id && invite.requester_user_id !== ownerId) {
      await client.query(
        `INSERT INTO public.task_collaborators (task_id, user_id, role, added_by)
         VALUES ($1, $2, 'editor', $3)
         ON CONFLICT (task_id, user_id) DO NOTHING;`,
        [invite.task_id, invite.requester_user_id, ownerId]
      );
    }

    return {
      ok: true,
      taskId: Number(invite.task_id),
      requesterUserId: invite.requester_user_id,
      collabChannelKey: invite.collab_channel_key,
      decision: nextStatus,
    };
  });
}

/**
 * Mengeluarkan kolaborator atau kolaborator keluar sendiri, sekaligus merotasi channel key.
 */
export async function removeCollaboratorAndRotate({ taskId, targetUserId }) {
  return withTransaction(async (client) => {
    const delRes = await client.query(
      `DELETE FROM public.task_collaborators
        WHERE task_id = $1 AND user_id = $2
        RETURNING user_id;`,
      [taskId, targetUserId]
    );

    if (delRes.rowCount === 0) {
      return { removed: false, collabChannelKey: null };
    }

    const newKey = await rotateTaskChannelKey(taskId, client);
    return { removed: true, collabChannelKey: newKey };
  });
}

/**
 * Menyimpan notifikasi in-app ringan ke public.notifications (non-blocking).
 */
export async function insertInAppNotification({ userId, taskId, tipe, judul, pesan }) {
  try {
    await query(
      `INSERT INTO public.notifications (user_id, task_id, tipe, judul, pesan, dibuat_pada)
       VALUES ($1, $2, $3, $4, $5, NOW());`,
      [userId, taskId || null, tipe, judul, pesan || ""]
    );
  } catch (err) {
    console.warn("[COLLAB_NOTIF] Gagal mencatat notifikasi in-app:", err?.message || err);
  }
}
