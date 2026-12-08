/**
 * Collaboration Business Logic & Security Orchestration (Service)
 * lib/modules/collaboration/collab.service.js
 */

import { sendCollabInviteEmail } from "../../email.js";
import { sendCollabPushNotification } from "../../notifications/collab-push.js";
import * as collabRepo from "./collab.repository.js";
import {
  INVITE_TTL_MS,
  MAX_COLLABORATORS_PER_TASK,
  MAX_PENDING_INVITES_PER_TASK,
  encryptShareToken,
  generateInviteToken,
  hashInviteToken,
  isValidEmailFormat,
  isValidRawInviteToken,
  normalizeEmail,
} from "./collab.schemas.js";

function computeExpiryIso() {
  return new Date(Date.now() + INVITE_TTL_MS).toISOString();
}

/**
 * Mengambil detail kolaborator dan link/request untuk sebuah tugas.
 */
export async function getTaskCollaboration(taskId, userId) {
  const parsedTaskId = Number(taskId);
  if (!Number.isInteger(parsedTaskId) || parsedTaskId <= 0) {
    return { error: "Task ID tidak valid.", status: 400 };
  }

  const access = await collabRepo.getTaskAccess(parsedTaskId, userId);
  if (!access.exists || (!access.isOwner && !access.isCollaborator)) {
    return { error: "Tugas tidak ditemukan atau Anda tidak memiliki akses.", status: 404 };
  }

  const details = await collabRepo.getTaskCollaborationDetails(parsedTaskId, access.isOwner);
  return {
    taskId: parsedTaskId,
    role: access.role,
    isOwner: access.isOwner,
    collabChannelKey: access.task.collabChannelKey,
    ...details,
  };
}

/**
 * Mengundang teman via email (selalu berstatus pending agar penerima wajib Terima/Tolak).
 * Respons dibuat netral guna mencegah email enumeration.
 */
export async function inviteCollaboratorByEmail(taskId, actorUser, rawEmail) {
  const parsedTaskId = Number(taskId);
  if (!Number.isInteger(parsedTaskId) || parsedTaskId <= 0) {
    return { error: "Task ID tidak valid.", status: 400 };
  }

  const targetEmail = normalizeEmail(rawEmail);
  if (!isValidEmailFormat(targetEmail)) {
    return { error: "Format alamat email teman tidak valid.", status: 400 };
  }

  if (actorUser?.email && normalizeEmail(actorUser.email) === targetEmail) {
    return { error: "Anda tidak dapat mengundang email akun Anda sendiri.", status: 400 };
  }

  const access = await collabRepo.getTaskAccess(parsedTaskId, actorUser.id);
  if (!access.exists) {
    return { error: "Tugas tidak ditemukan.", status: 404 };
  }
  if (!access.isOwner) {
    return { error: "Hanya pemilik tugas yang dapat mengundang anggota baru.", status: 403 };
  }

  const usage = await collabRepo.countTaskCollaborationUsage(parsedTaskId);
  if (usage.collaboratorCount >= MAX_COLLABORATORS_PER_TASK) {
    return {
      error: `Batas maksimal ${MAX_COLLABORATORS_PER_TASK} kolaborator per tugas telah tercapai.`,
      status: 400,
    };
  }
  if (usage.pendingCount >= MAX_PENDING_INVITES_PER_TASK) {
    return {
      error: `Terlalu banyak undangan tertunda (maks. ${MAX_PENDING_INVITES_PER_TASK}).`,
      status: 400,
    };
  }

  // Jika target sudah terdaftar dan sudah menjadi kolaborator aktif, tetap beri pesan jelas atau netral
  const existingTarget = await collabRepo.findUserByEmail(targetEmail);
  if (existingTarget) {
    const targetAccess = await collabRepo.getTaskAccess(parsedTaskId, existingTarget.id);
    if (targetAccess.isCollaborator) {
      return { error: "Pengguna dengan email tersebut sudah tergabung di tugas ini.", status: 409 };
    }
  }

  const expiresAt = computeExpiryIso();
  await collabRepo.upsertEmailInvite({
    taskId: parsedTaskId,
    ownerId: actorUser.id,
    inviteEmail: targetEmail,
    expiresAt,
  });

  let shouldSendEmail = true;

  if (existingTarget) {
    const inviteTitle = `Undangan Kolaborasi: ${access.task.judul}`;
    const inviteBody = `${actorUser.name || "Pemilik tugas"} mengundang Anda untuk berkolaborasi.`;

    await collabRepo.insertInAppNotification({
      userId: existingTarget.id,
      taskId: parsedTaskId,
      tipe: "collab_invite",
      judul: inviteTitle,
      pesan: inviteBody,
    });

    const pushResult = await sendCollabPushNotification({
      userId: existingTarget.id,
      title: inviteTitle,
      body: inviteBody,
      url: "/tugas/kolaborasi",
      tag: `collab-invite-${parsedTaskId}`,
    });

    // Prioritaskan PWA Push jika target sudah aktif di perangkatnya; kirim email hanya jika
    // belum ada subscription aktif atau seluruh endpoint push kedaluwarsa (hindari spam Gmail).
    const hasActivePushDelivery =
      pushResult.hasSubscriptions && (!pushResult.vapidConfigured || pushResult.sentCount > 0);
    shouldSendEmail = !hasActivePushDelivery;
  }

  if (shouldSendEmail) {
    const emailPayload = {
      to: targetEmail,
      inviterName: actorUser.name || "Rekan MyTask",
      taskTitle: access.task.judul,
    };
    const emailSender =
      typeof globalThis.__mockCollabEmailSender === "function"
        ? globalThis.__mockCollabEmailSender
        : sendCollabInviteEmail;
    emailSender(emailPayload).catch(() => {});
  }

  const details = await collabRepo.getTaskCollaborationDetails(parsedTaskId, true);
  return {
    ok: true,
    message: "Undangan kolaborasi telah dikirim. Menunggu konfirmasi penerima.",
    targetInboxUserId: existingTarget?.id || null,
    ...details,
  };
}

/**
 * Menghapus kolaborator (oleh Owner) atau keluar dari tugas (oleh Kolaborator sendiri),
 * disertai rotasi collab_channel_key.
 */
export async function removeOrLeaveCollaborator(taskId, actorUserId, targetUserId) {
  const parsedTaskId = Number(taskId);
  if (!Number.isInteger(parsedTaskId) || parsedTaskId <= 0) {
    return { error: "Task ID tidak valid.", status: 400 };
  }

  const access = await collabRepo.getTaskAccess(parsedTaskId, actorUserId);
  if (!access.exists) {
    return { error: "Tugas tidak ditemukan.", status: 404 };
  }

  const resolvedTargetId = targetUserId ? String(targetUserId).trim() : actorUserId;
  if (resolvedTargetId === access.task.userId) {
    return { error: "Pemilik utama tugas tidak dapat dikeluarkan.", status: 400 };
  }

  if (!access.isOwner && resolvedTargetId !== actorUserId) {
    return { error: "Anda tidak memiliki izin mengeluarkan anggota lain.", status: 403 };
  }

  const res = await collabRepo.removeCollaboratorAndRotate({
    taskId: parsedTaskId,
    targetUserId: resolvedTargetId,
  });

  if (!res.removed) {
    return { error: "Anggota kolaborasi tidak ditemukan pada tugas ini.", status: 404 };
  }

  return {
    ok: true,
    removedUserId: resolvedTargetId,
    newCollabChannelKey: res.collabChannelKey,
    oldCollabChannelKey: access.task.collabChannelKey,
  };
}

/**
 * Mengambil atau membuat ulang Shareable Link (berlaku 7 hari, multi-use, SHA-256 hashed).
 */
export async function getOrCreateShareLink(taskId, actorUserId, { forceReset = false } = {}) {
  const parsedTaskId = Number(taskId);
  if (!Number.isInteger(parsedTaskId) || parsedTaskId <= 0) {
    return { error: "Task ID tidak valid.", status: 400 };
  }

  const access = await collabRepo.getTaskAccess(parsedTaskId, actorUserId);
  if (!access.exists) {
    return { error: "Tugas tidak ditemukan.", status: 404 };
  }
  if (!access.isOwner) {
    return { error: "Hanya pemilik tugas yang dapat membuat atau mereset link undangan.", status: 403 };
  }

  if (!forceReset) {
    const existing = await collabRepo.getTaskCollaborationDetails(parsedTaskId, true);
    if (existing.activeShareLink?.token) {
      return {
        ok: true,
        shareLink: existing.activeShareLink,
      };
    }
  }

  const rawToken = generateInviteToken();
  const tokenHash = hashInviteToken(rawToken);
  const shareTokenEncrypted = encryptShareToken(rawToken);
  const expiresAt = computeExpiryIso();

  const row = await collabRepo.replaceShareLinkInvite({
    taskId: parsedTaskId,
    ownerId: actorUserId,
    tokenHash,
    shareTokenEncrypted,
    expiresAt,
    rotateChannel: forceReset,
  });

  return {
    ok: true,
    shareLink: {
      id: Number(row.id),
      token: rawToken,
      expiresAt: new Date(row.expires_at).toISOString(),
      createdAt: new Date(row.created_at).toISOString(),
    },
  };
}

/**
 * Mencabut semua share link & join request yang sedang menunggu untuk tugas ini.
 */
export async function revokeTaskShareLinks(taskId, actorUserId) {
  const parsedTaskId = Number(taskId);
  if (!Number.isInteger(parsedTaskId) || parsedTaskId <= 0) {
    return { error: "Task ID tidak valid.", status: 400 };
  }

  const access = await collabRepo.getTaskAccess(parsedTaskId, actorUserId);
  if (!access.exists) {
    return { error: "Tugas tidak ditemukan.", status: 404 };
  }
  if (!access.isOwner) {
    return { error: "Hanya pemilik tugas yang dapat mencabut link undangan.", status: 403 };
  }

  const revokedCount = await collabRepo.revokeShareLinksForTask(parsedTaskId);
  return { ok: true, revokedCount };
}

/**
 * Mengambil informasi aman preview link undangan (/invite/[token]).
 */
export async function previewInviteLink(rawToken, currentUserId) {
  if (!isValidRawInviteToken(rawToken)) {
    return { error: "Format link undangan tidak valid.", status: 400 };
  }

  const tokenHash = hashInviteToken(rawToken.trim());
  const invite = await collabRepo.findActiveShareLinkByHash(tokenHash);
  if (!invite) {
    return { error: "Link undangan tidak ditemukan, telah dicabut, atau sudah kedaluwarsa.", status: 404 };
  }

  const access = await collabRepo.getTaskAccess(invite.task_id, currentUserId);
  return {
    ok: true,
    taskId: Number(invite.task_id),
    taskTitle: invite.task_title,
    ownerName: invite.owner_name || "Pemilik Tugas",
    ownerImage: invite.owner_image || null,
    expiresAt: new Date(invite.expires_at).toISOString(),
    alreadyMember: Boolean(access.isOwner || access.isCollaborator),
    isOwner: Boolean(access.isOwner),
  };
}

/**
 * Mengajukan permintaan Request-to-Join oleh pengguna yang membuka link undangan.
 */
export async function submitJoinRequest(rawToken, requesterUser) {
  if (!isValidRawInviteToken(rawToken)) {
    return { error: "Format link undangan tidak valid.", status: 400 };
  }

  const tokenHash = hashInviteToken(rawToken.trim());
  const invite = await collabRepo.findActiveShareLinkByHash(tokenHash);
  if (!invite) {
    return { error: "Link undangan tidak ditemukan, telah dicabut, atau sudah kedaluwarsa.", status: 404 };
  }

  const access = await collabRepo.getTaskAccess(invite.task_id, requesterUser.id);
  if (access.isOwner || access.isCollaborator) {
    return {
      ok: true,
      status: "already_member",
      taskId: Number(invite.task_id),
      message: "Anda sudah tergabung di tugas ini.",
    };
  }

  const usage = await collabRepo.countTaskCollaborationUsage(invite.task_id);
  if (usage.collaboratorCount >= MAX_COLLABORATORS_PER_TASK) {
    return {
      error: `Kapasitas kolaborator untuk tugas ini sudah penuh (maks. ${MAX_COLLABORATORS_PER_TASK}).`,
      status: 400,
    };
  }

  const { row, created } = await collabRepo.upsertJoinRequest({
    taskId: invite.task_id,
    ownerId: invite.owner_id,
    requesterUserId: requesterUser.id,
    parentInviteId: invite.invite_id,
    expiresAt: computeExpiryIso(),
  });

  if (created) {
    const joinTitle = `Permintaan Gabung: ${invite.task_title}`;
    const joinBody = `${requesterUser.name || requesterUser.email} meminta izin bergabung ke tugas ini.`;

    await collabRepo.insertInAppNotification({
      userId: invite.owner_id,
      taskId: invite.task_id,
      tipe: "collab_join_request",
      judul: joinTitle,
      pesan: joinBody,
    });

    sendCollabPushNotification({
      userId: invite.owner_id,
      title: joinTitle,
      body: joinBody,
      url: "/tugas/kolaborasi",
      tag: `collab-join-${row.id}`,
    }).catch(() => {});
  }

  return {
    ok: true,
    status: "pending_approval",
    requestId: Number(row.id),
    taskId: Number(invite.task_id),
    ownerId: invite.owner_id,
    message: created
      ? "Permintaan bergabung terkirim. Menunggu persetujuan pemilik tugas."
      : "Permintaan bergabung Anda sudah dikirim dan sedang menunggu persetujuan pemilik tugas.",
  };
}

/**
 * Mengambil seluruh notifikasi persetujuan kolaborasi untuk user aktif.
 */
export async function getCollabNotificationsForUser(userId, userEmail) {
  return collabRepo.listPendingCollabNotifications(userId, userEmail);
}

/**
 * Penerima undangan email klik Terima / Tolak.
 * Wajib memvalidasi emailVerified === true agar akun palsu yang belum terverifikasi
 * tidak dapat mencuri undangan email milik akun Google korban.
 */
export async function respondToEmailInvite(inviteId, actorUser, decision) {
  const parsedId = Number(inviteId);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    return { error: "ID undangan tidak valid.", status: 400 };
  }
  if (decision !== "accept" && decision !== "decline") {
    return { error: "Keputusan harus berupa accept atau decline.", status: 400 };
  }

  const dbUser = await collabRepo.findUserById(actorUser.id);
  if (!dbUser) {
    return { error: "Sesi akun tidak ditemukan.", status: 401 };
  }

  if (decision === "accept" && !dbUser.email_verified) {
    return {
      error:
        "Akun email Anda belum terverifikasi. Gunakan Login Google atau minta pemilik tugas menyetujui lewat link undangan demi keamanan akun.",
      status: 403,
    };
  }

  const result = await collabRepo.resolveEmailInviteTransaction({
    inviteId: parsedId,
    userId: dbUser.id,
    userEmail: dbUser.email,
    decision,
  });

  if (result.error) return result;

  if (decision === "accept" && result.ownerId) {
    const acceptTitle = "Kolaborator Bergabung";
    const acceptBody = `${dbUser.name || dbUser.email} menerima undangan kolaborasi Anda.`;

    await collabRepo.insertInAppNotification({
      userId: result.ownerId,
      taskId: result.taskId,
      tipe: "collab_accepted",
      judul: acceptTitle,
      pesan: acceptBody,
    });

    sendCollabPushNotification({
      userId: result.ownerId,
      title: acceptTitle,
      body: acceptBody,
      url: `/tugas/kolaborasi?highlight=${result.taskId}`,
      tag: `collab-accepted-${result.taskId}`,
    }).catch(() => {});
  }

  return result;
}

/**
 * Pemilik tugas klik Terima / Tolak atas Request-to-Join dari link undangan.
 */
export async function respondToJoinRequest(inviteId, ownerUser, decision) {
  const parsedId = Number(inviteId);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    return { error: "ID permintaan tidak valid.", status: 400 };
  }
  if (decision !== "accept" && decision !== "decline") {
    return { error: "Keputusan harus berupa accept atau decline.", status: 400 };
  }

  const result = await collabRepo.resolveJoinRequestTransaction({
    inviteId: parsedId,
    ownerId: ownerUser.id,
    decision,
  });

  if (result.error) return result;

  if (result.requesterUserId) {
    const reqResTitle =
      decision === "accept" ? "Permintaan Gabung Disetujui" : "Permintaan Gabung Ditolak";
    const reqResBody =
      decision === "accept"
        ? `${ownerUser.name || "Pemilik tugas"} menyetujui Anda bergabung ke tugas.`
        : `${ownerUser.name || "Pemilik tugas"} menolak permintaan bergabung Anda.`;

    await collabRepo.insertInAppNotification({
      userId: result.requesterUserId,
      taskId: result.taskId,
      tipe: decision === "accept" ? "collab_approved" : "collab_declined",
      judul: reqResTitle,
      pesan: reqResBody,
    });

    sendCollabPushNotification({
      userId: result.requesterUserId,
      title: reqResTitle,
      body: reqResBody,
      url:
        decision === "accept"
          ? `/tugas/kolaborasi?highlight=${result.taskId}`
          : "/notifikasi",
      tag: `collab-req-res-${parsedId}`,
    }).catch(() => {});
  }

  return result;
}
