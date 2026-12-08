/**
 * Task Data Access Layer (Repository)
 * lib/modules/tasks/task.repository.js
 */

import { query, withTransaction } from "@/lib/db";
import { reconcileTaskCompletion } from "@/lib/sync/subtasks";
import { mapRowToTask } from "./task.schemas";

const TASK_COLLAB_SELECT = `
  SELECT t.*,
         owner_u.name AS owner_name,
         owner_u.email AS owner_email,
         owner_u.image AS owner_image,
         owner_cat.nama AS owner_cat_nama,
         owner_cat.warna AS owner_cat_warna,
         owner_cat.icon AS owner_cat_icon,
         COALESCE(
           (
             SELECT json_agg(
               json_build_object(
                 'id', cu.id,
                 'name', cu.name,
                 'email', cu.email,
                 'image', cu.image,
                 'role', tc.role,
                 'joinedAt', tc.joined_at
               )
               ORDER BY tc.joined_at ASC
             )
             FROM public.task_collaborators tc
             JOIN public."user" cu ON cu.id = tc.user_id
             WHERE tc.task_id = t.id
           ),
           '[]'::json
         ) AS collaborators_json
    FROM public.tasks t
    LEFT JOIN public."user" owner_u ON owner_u.id = t.user_id
    LEFT JOIN public.categories owner_cat
      ON owner_cat.id = t.kategori_id
     AND owner_cat.deleted_at IS NULL
`;

/**
 * Mengambil daftar tugas milik user beserta tugas yang dibagikan kepadanya (zero N+1 query).
 */
export async function findTasksByUserId(userId, { limit = 300, offset = null } = {}) {
  let querySql = `${TASK_COLLAB_SELECT}
    WHERE (
      t.user_id = $1
      OR EXISTS (
        SELECT 1
          FROM public.task_collaborators tc_filter
         WHERE tc_filter.task_id = t.id
           AND tc_filter.user_id = $1
      )
    )
      AND t.deleted_at IS NULL
    ORDER BY t.dibuat_pada DESC`;

  const queryParams = [userId];

  queryParams.push(limit);
  querySql += ` LIMIT $${queryParams.length}`;

  if (offset !== null && offset !== undefined) {
    queryParams.push(offset);
    querySql += ` OFFSET $${queryParams.length}`;
  }

  const result = await query(querySql, queryParams);
  return result.rows.map((row) => mapRowToTask(row, userId));
}

/**
 * Mengambil satu tugas lengkap dengan metadata kolaborasi jika user adalah owner atau kolaborator.
 */
export async function findTaskByIdForUser(taskId, userId, client = null) {
  const exec = client ? client.query.bind(client) : query;
  const result = await exec(
    `${TASK_COLLAB_SELECT}
     WHERE t.id = $1
       AND t.deleted_at IS NULL
       AND (
         t.user_id = $2
         OR EXISTS (
           SELECT 1
             FROM public.task_collaborators tc_filter
            WHERE tc_filter.task_id = t.id
              AND tc_filter.user_id = $2
         )
       )
     LIMIT 1;`,
    [taskId, userId]
  );

  if (result.rows.length === 0) return null;
  return mapRowToTask(result.rows[0], userId);
}

/**
 * Menghitung total jumlah tugas milik user sendiri (untuk limit kuota 1.000 tugas)
 */
export async function countTasksByUserId(userId) {
  const result = await query(
    `SELECT COUNT(*)::int as count FROM public.tasks WHERE user_id = $1 AND deleted_at IS NULL;`,
    [userId]
  );
  return result.rows[0]?.count || 0;
}

/**
 * Memeriksa kepemilikan kategori untuk proteksi IDOR
 */
export async function checkCategoryOwnership(categoryId, userId) {
  if (categoryId === null || categoryId === undefined) return true;
  const result = await query(
    `SELECT id FROM public.categories WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL;`,
    [categoryId, userId]
  );
  return result.rows.length > 0;
}

/**
 * Membuat tugas baru di database
 */
export async function createTaskInDb({
  userId,
  kategoriId,
  judul,
  deskripsi,
  deadline,
  reminder,
  prioritas,
  selesai,
  subtasks = [],
}) {
  const result = await query(
    `INSERT INTO public.tasks (user_id, kategori_id, judul, deskripsi, deadline, reminder, prioritas, selesai, subtasks, dibuat_pada)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
     RETURNING id;`,
    [
      userId,
      kategoriId,
      judul,
      deskripsi,
      deadline,
      reminder,
      Boolean(prioritas),
      Boolean(selesai),
      JSON.stringify(subtasks || []),
    ]
  );

  const createdId = result.rows[0]?.id;
  return findTaskByIdForUser(createdId, userId);
}

/**
 * Mengambil deadline, kategori_id, dan peran akses untuk validasi pembaruan tugas
 */
export async function findTaskAccessMeta(taskId, userId) {
  const result = await query(
    `SELECT t.id,
            t.user_id,
            t.kategori_id,
            t.deadline,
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
  if (result.rows.length === 0) return null;
  const row = result.rows[0];
  const isOwner = row.user_id === userId;
  const isCollaborator = Boolean(row.is_collaborator);
  if (!isOwner && !isCollaborator) return null;

  return {
    id: Number(row.id),
    ownerId: row.user_id,
    kategoriId: row.kategori_id ? Number(row.kategori_id) : null,
    isOwner,
    isCollaborator,
    deadline: row.deadline ? new Date(row.deadline).toISOString() : null,
  };
}

/**
 * Mempertahankan nama fungsi lama sebagai alias aman untuk kompatibilitas caller
 */
export async function findTaskDeadlineByIdAndUser(taskId, userId) {
  return findTaskAccessMeta(taskId, userId);
}

/**
 * Memperbarui data tugas di database (mendukung Owner & Collaborator editor)
 */
export async function updateTaskInDb({
  id,
  userId,
  actorName = null,
  judul,
  deskripsi,
  deadline,
  reminder,
  kategoriId,
  prioritas,
  selesai,
  selesaiPada,
  subtasks = [],
}) {
  const result = await query(
    `UPDATE public.tasks t
     SET judul = $1,
         deskripsi = $2,
         deadline = $3,
         reminder = $4,
         kategori_id = $5,
         prioritas = $6,
         selesai = $7,
         selesai_pada = $8,
         subtasks = $9,
         last_edited_by = $10,
         last_edited_by_name = $11,
         reminder_sent = CASE 
           WHEN (deadline IS DISTINCT FROM $3) OR (reminder IS DISTINCT FROM $4) THEN false 
           ELSE reminder_sent 
         END,
         deadline_sent = CASE 
           WHEN (deadline IS DISTINCT FROM $3) THEN false 
           ELSE deadline_sent 
         END
     WHERE t.id = $12
       AND t.deleted_at IS NULL
       AND (
         t.user_id = $13
         OR EXISTS (
           SELECT 1
             FROM public.task_collaborators tc
            WHERE tc.task_id = t.id
              AND tc.user_id = $13
         )
       )
     RETURNING t.id;`,
    [
      judul,
      deskripsi,
      deadline,
      reminder,
      kategoriId,
      Boolean(prioritas),
      Boolean(selesai),
      selesaiPada,
      JSON.stringify(subtasks || []),
      userId,
      actorName,
      id,
      userId,
    ]
  );

  if (result.rows.length === 0) return null;
  return findTaskByIdForUser(id, userId);
}

/**
 * Mutasi atomik toggle 1 sub-tugas (Lv.1 atau Lv.2) dengan row lock FOR UPDATE
 * sehingga dua kolaborator yang mencentang sub-tugas berbeda secara bersamaan
 * tidak pernah saling menimpa perubahan.
 */
export async function mutateSubtaskAtomicInDb({
  taskId,
  userId,
  actorName = null,
  subtaskId,
  childSubtaskId = null,
}) {
  return withTransaction(async (client) => {
    const lockRes = await client.query(
      `SELECT t.*,
              EXISTS (
                SELECT 1
                  FROM public.task_collaborators tc
                 WHERE tc.task_id = t.id
                   AND tc.user_id = $2
              ) AS is_collaborator
         FROM public.tasks t
        WHERE t.id = $1
          AND t.deleted_at IS NULL
        FOR UPDATE OF t;`,
      [taskId, userId]
    );

    const row = lockRes.rows[0];
    if (!row) {
      return { error: "Tugas tidak ditemukan.", status: 404 };
    }

    const isOwner = row.user_id === userId;
    const isCollaborator = Boolean(row.is_collaborator);
    if (!isOwner && !isCollaborator) {
      return { error: "Anda tidak memiliki akses ke tugas ini.", status: 403 };
    }

    const mapped = mapRowToTask(row, userId);
    const currentSubtasks = Array.isArray(mapped.subtasks) ? mapped.subtasks : [];
    const targetParent = currentSubtasks.find((st) => String(st.id) === String(subtaskId) && !st.deleted);
    if (!targetParent) {
      return { error: "Sub-tugas tidak ditemukan atau sudah dihapus oleh rekan.", status: 404 };
    }

    let reconciled;
    if (childSubtaskId !== null && childSubtaskId !== undefined && String(childSubtaskId).trim() !== "") {
      const children = Array.isArray(targetParent.subtasks) ? targetParent.subtasks : [];
      const hasTargetChild = children.some(
        (ch) => String(ch.id) === String(childSubtaskId) && !ch.deleted
      );
      if (!hasTargetChild) {
        return { error: "Sub-tugas kecil tidak ditemukan atau sudah dihapus oleh rekan.", status: 404 };
      }

      const nextRaw = currentSubtasks.map((st) => {
        if (String(st.id) !== String(subtaskId)) return st;
        return {
          ...st,
          subtasks: (Array.isArray(st.subtasks) ? st.subtasks : []).map((ch) =>
            String(ch.id) === String(childSubtaskId) ? { ...ch, selesai: !ch.selesai } : ch
          ),
        };
      });

      reconciled = reconcileTaskCompletion(nextRaw, {
        taskSelesai: Boolean(mapped.selesai),
      });
    } else {
      reconciled = reconcileTaskCompletion(currentSubtasks, {
        taskSelesai: Boolean(mapped.selesai),
        manualToggleParentId: subtaskId,
      });
    }

    const activeParents = reconciled.subtasks.filter((st) => st && !st.deleted);
    const nextTaskSelesai =
      activeParents.length > 0 ? reconciled.taskSelesai : Boolean(mapped.selesai);
    const nextSelesaiPada = nextTaskSelesai
      ? mapped.selesaiPada || new Date().toISOString()
      : null;

    await client.query(
      `UPDATE public.tasks
          SET subtasks = $1,
              selesai = $2,
              selesai_pada = $3,
              last_edited_by = $4,
              last_edited_by_name = $5
        WHERE id = $6;`,
      [
        JSON.stringify(reconciled.subtasks || []),
        Boolean(nextTaskSelesai),
        nextSelesaiPada,
        userId,
        actorName,
        taskId,
      ]
    );

    const updatedTask = await findTaskByIdForUser(taskId, userId, client);
    return { task: updatedTask };
  });
}

/**
 * Menghapus satu tugas berdasarkan ID dan User ID (khusus Owner, soft delete)
 */
export async function deleteTaskByIdAndUser(taskId, userId) {
  const result = await query(
    `UPDATE public.tasks
     SET deleted_at = timezone('utc', now())
     WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL
     RETURNING id;`,
    [taskId, userId]
  );
  return result.rowCount || 0;
}

/**
 * Menghapus massal seluruh tugas yang sudah selesai milik user sendiri (soft delete)
 */
export async function deleteCompletedTasksByUserId(userId) {
  const result = await query(
    `UPDATE public.tasks
     SET deleted_at = timezone('utc', now())
     WHERE user_id = $1 AND selesai = true AND deleted_at IS NULL
     RETURNING id;`,
    [userId]
  );
  return result.rowCount || 0;
}
