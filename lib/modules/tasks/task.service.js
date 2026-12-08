/**
 * Task Domain Orchestration & Business Logic (Service)
 * lib/modules/tasks/task.service.js
 */

import { sendImportantTaskCreatedEmail } from "@/lib/email";
import { handleDispatch } from "@/app/api/notifications/dispatch/route";
import * as taskRepo from "./task.repository";
import {
  validateCreateTaskInput,
  validateUpdateTaskInput,
  getReminderOffsetMs,
} from "./task.schemas";

/**
 * Mengambil daftar tugas milik user dengan validasi paginasi
 */
export async function getTasks(userId, { limitParam, offsetParam } = {}) {
  let limit = 300;
  let offset = null;

  if (limitParam !== null && limitParam !== undefined) {
    limit = Math.min(Math.max(1, parseInt(limitParam, 10) || 50), 300);
    if (offsetParam !== null && offsetParam !== undefined) {
      offset = Math.max(0, parseInt(offsetParam, 10) || 0);
    }
  }

  const tasks = await taskRepo.findTasksByUserId(userId, { limit, offset });
  return { tasks };
}

/**
 * Membuat tugas baru dengan validasi kuota 1.000 tugas, kepemilikan kategori,
 * pengiriman email tugas penting async, dan instant dispatch notifikasi.
 */
export async function createTask(userId, userEmail, body) {
  const validation = validateCreateTaskInput(body);
  if (validation.error) {
    return { error: validation.error, status: validation.status };
  }

  const {
    cleanJudul,
    cleanDeskripsi,
    parsedDeadline,
    cleanReminder,
    cleanKategoriId,
    prioritas,
    selesai,
    cleanSubtasks,
  } = validation.value;

  // Eksekusi paralel: pemeriksaan kuota tugas dan proteksi IDOR kategori
  const [count, isCategoryValid] = await Promise.all([
    taskRepo.countTasksByUserId(userId),
    cleanKategoriId !== null
      ? taskRepo.checkCategoryOwnership(cleanKategoriId, userId)
      : Promise.resolve(true),
  ]);

  // Batasi kuota maksimal 1.000 tugas per akun
  if (count >= 1000) {
    return {
      error: "Batas maksimal 1.000 tugas per akun telah tercapai.",
      status: 400,
    };
  }

  // Validasi hasil kepemilikan kategori
  if (!isCategoryValid) {
    return {
      error: "Kategori tidak ditemukan atau Anda tidak memiliki akses",
      status: 400,
    };
  }

  const task = await taskRepo.createTaskInDb({
    userId,
    kategoriId: cleanKategoriId,
    judul: cleanJudul,
    deskripsi: cleanDeskripsi,
    deadline: parsedDeadline.value,
    reminder: cleanReminder,
    prioritas,
    selesai,
    subtasks: cleanSubtasks,
  });

  // Kirim notifikasi email untuk tugas penting secara asynchronous (non-blocking)
  if (prioritas && userEmail) {
    sendImportantTaskCreatedEmail({
      to: userEmail,
      taskTitle: cleanJudul,
      deadline: parsedDeadline.value,
      deskripsi: cleanDeskripsi,
    }).catch((err) => {
      console.error("[MAIL] Gagal mengirim email tugas penting:", err);
    });
  }

  // Instant Dispatch jika deadline <= threshold reminder saat tugas dibuat ATAU deadline <= sekarang
  if (parsedDeadline.value && !selesai) {
    const deadlineTime = new Date(parsedDeadline.value).getTime();
    const reminderOffset = getReminderOffsetMs(cleanReminder);
    if (deadlineTime - reminderOffset <= Date.now() || deadlineTime <= Date.now()) {
      handleDispatch(null, { scopedUserId: userId, allowReengagement: false }).catch((err) => {
        console.error("[TASK_POST] Instant dispatch error:", err);
      });
    }
  }

  return { task, status: 201 };
}

/**
 * Memperbarui data tugas dengan validasi deadline masa lalu,
 * proteksi IDOR kategori (mempertahankan kategori owner untuk kolaborator),
 * pencatatan pengubah terakhir, dan instant dispatch notifikasi.
 */
export async function updateTask(userId, body, actorName = null) {
  const validation = validateUpdateTaskInput(body);
  if (validation.error) {
    return { error: validation.error, status: validation.status };
  }

  const {
    parsedId,
    cleanJudul,
    cleanDeskripsi,
    parsedDeadline,
    cleanReminder,
    cleanKategoriId,
    prioritas,
    selesai,
    cleanSubtasks,
    parsedSelesaiPada,
  } = validation.value;

  const accessMeta = await taskRepo.findTaskAccessMeta(parsedId, userId);
  if (!accessMeta) {
    return { error: "Tugas tidak ditemukan atau Anda tidak memiliki akses", status: 404 };
  }

  // Validasi perubahan tenggat waktu: tolak jika deadline BERUBAH dan berada di masa lalu
  if (parsedDeadline.value && parsedDeadline.value !== accessMeta.deadline) {
    const deadlineTimestamp = new Date(parsedDeadline.value).getTime();
    const minimumAllowedTime = Date.now() - 120000;
    if (deadlineTimestamp < minimumAllowedTime) {
      return {
        error: "Perubahan tenggat waktu tidak boleh berada di masa lalu",
        status: 400,
      };
    }
  }

  // Validasi kategoriId & Proteksi IDOR: kolaborator mempertahankan kategori pemilik
  let resolvedKategoriId = accessMeta.kategoriId;
  if (accessMeta.isOwner) {
    if (cleanKategoriId !== null) {
      const isCatValid = await taskRepo.checkCategoryOwnership(cleanKategoriId, userId);
      if (!isCatValid) {
        return {
          error: "Kategori tidak ditemukan atau Anda tidak memiliki akses",
          status: 400,
        };
      }
    }
    resolvedKategoriId = cleanKategoriId;
  }

  const task = await taskRepo.updateTaskInDb({
    id: parsedId,
    userId,
    actorName,
    judul: cleanJudul,
    deskripsi: cleanDeskripsi,
    deadline: parsedDeadline.value,
    reminder: cleanReminder,
    kategoriId: resolvedKategoriId,
    prioritas,
    selesai,
    selesaiPada: parsedSelesaiPada,
    subtasks: cleanSubtasks,
  });

  if (!task) {
    return { error: "Tugas tidak ditemukan", status: 404 };
  }

  // Instant Dispatch jika deadline <= threshold reminder saat tugas di-update ATAU deadline <= sekarang
  if (parsedDeadline.value && !selesai) {
    const deadlineTime = new Date(parsedDeadline.value).getTime();
    const reminderOffset = getReminderOffsetMs(cleanReminder);
    if (deadlineTime - reminderOffset <= Date.now() || deadlineTime <= Date.now()) {
      handleDispatch(null, { scopedUserId: accessMeta.ownerId, allowReengagement: false }).catch((err) => {
        console.error("[TASK_PUT] Instant dispatch error:", err);
      });
    }
  }

  return { task };
}

/**
 * Mutasi atomik toggle satu sub-tugas (Lv.1 / Lv.2) dengan row lock FOR UPDATE.
 */
export async function toggleTaskSubtaskAtomic(userId, actorName, body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Payload sub-tugas tidak valid", status: 400 };
  }

  const parsedTaskId = Number(body.taskId);
  if (!Number.isInteger(parsedTaskId) || parsedTaskId <= 0) {
    return { error: "Task ID valid diperlukan", status: 400 };
  }

  const subtaskId = typeof body.subtaskId === "string" || typeof body.subtaskId === "number"
    ? String(body.subtaskId).trim()
    : "";
  if (!subtaskId || subtaskId.length > 128) {
    return { error: "Subtask ID valid diperlukan", status: 400 };
  }

  const childSubtaskId =
    body.childSubtaskId !== null && body.childSubtaskId !== undefined
      ? String(body.childSubtaskId).trim()
      : null;

  return taskRepo.mutateSubtaskAtomicInDb({
    taskId: parsedTaskId,
    userId,
    actorName,
    subtaskId,
    childSubtaskId,
  });
}

/**
 * Menghapus tugas (tunggal berdasarkan ID khusus Owner, atau massal tugas selesai milik user)
 */
export async function deleteTask(userId, { id, scope } = {}) {
  // Bulk delete seluruh tugas selesai milik user
  if (scope === "completed") {
    const deletedCount = await taskRepo.deleteCompletedTasksByUserId(userId);
    return {
      success: true,
      count: deletedCount,
      message: `${deletedCount} tugas selesai berhasil dihapus.`,
    };
  }

  const parsedId = Number(id);
  if (!id || !Number.isFinite(parsedId)) {
    return { error: "Task ID valid diperlukan", status: 400 };
  }

  const deletedCount = await taskRepo.deleteTaskByIdAndUser(parsedId, userId);
  if (deletedCount === 0) {
    return {
      error: "Tugas tidak ditemukan atau hanya pemilik tugas yang dapat menghapusnya.",
      status: 403,
    };
  }
  return { success: true };
}
