import { query } from "./db.js";
import { mapRowToTask } from "./modules/tasks/task.schemas.js";

export { mapRowToTask };

/**
 * Normalizes database category row into a clean, serializable object.
 */
export function mapRowToCategory(row) {
  return {
    id: Number(row.id),
    userId: row.user_id,
    nama: row.nama,
    warna: row.warna,
    icon: row.icon,
    clientUuid: row.client_uuid || null,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
    deletedAt: row.deleted_at ? new Date(row.deleted_at).toISOString() : null,
  };
}

/**
 * Fetches initial tasks (owned + shared collaborative tasks) and categories server-side from PostgreSQL.
 * Parameterized by userId to enforce strict multi-tenant & collaborator isolation (IDOR protection).
 */
export async function getInitialDashboardData(userId) {
  if (!userId) {
    return { tasks: [], categories: [], error: false };
  }

  try {
    const [tasksRes, catRes] = await Promise.all([
      query(
        `SELECT t.*,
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
          ORDER BY t.dibuat_pada DESC
          LIMIT 300;`,
        [userId]
      ),
      query(
        `SELECT * FROM public.categories WHERE user_id = $1 AND deleted_at IS NULL ORDER BY id ASC LIMIT 100;`,
        [userId]
      ),
    ]);

    const tasks = (tasksRes?.rows || []).map((row) => mapRowToTask(row, userId));
    const categories = (catRes?.rows || []).map(mapRowToCategory);

    return { tasks, categories, error: false };
  } catch (err) {
    console.error("Gagal memuat data server-side SSR di getInitialDashboardData:", err);
    return { tasks: [], categories: [], error: true };
  }
}
