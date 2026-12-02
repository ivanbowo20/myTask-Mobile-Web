/**
 * Pure 2-Level Subtask Normalization, Merging & Completion Helpers
 * lib/sync/subtasks.js
 *
 * Single Source of Truth untuk:
 * - Batas aman Supabase Free Tier: maks. 50 Lv.1, maks. 50 Lv.2 per cabang, maks. 200 total item aktif per tugas
 * - Normalisasi & pruning tombstone agar deleted item tidak menggerus kuota aktif
 * - Merge berbasis UUID stabil (anti-zombie resurrection, 2-level aware)
 * - Cascade penyelesaian 2-arah (Lv.2 <-> Lv.1 <-> Tugas Utama)
 * - Parser paste multi-baris untuk input cepat
 */

export const MAX_SUBTASKS_COUNT = 50;
export const MAX_CHILD_SUBTASKS_COUNT = 50;
export const MAX_TOTAL_SUBTASKS_ITEMS = 200;
export const MAX_SUBTASK_JUDUL_LENGTH = 150;
export const MAX_SUBTASK_ID_LENGTH = 64;
export const MAX_RAW_SUBTASKS_ITEMS = 300;
export const MAX_SUBTASK_TOMBSTONES = 50;
export const MAX_CHILD_TOMBSTONES = 50;

const SAFE_SUBTASK_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const FORBIDDEN_SUBTASK_IDS = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "toString",
  "valueOf",
  "hasOwnProperty",
]);

/**
 * Membersihkan teks input dari null-byte (\u0000), karakter kontrol ASCII berbahaya,
 * dan karakter Unicode Bidi override agar aman untuk PostgreSQL JSONB/Text dan UI.
 *
 * @param {unknown} value
 * @param {number} maxLen
 * @param {{ preserveNewlines?: boolean }} [options]
 * @returns {string}
 */
export function sanitizePlainText(value, maxLen, options = {}) {
  if (typeof value !== "string") return "";
  const { preserveNewlines = false } = options;

  let cleaned = value
    .replace(/\u0000/g, "")
    .replace(/[\u202A-\u202E\u2066-\u2069\u200E\u200F\u061C]/g, "");

  if (preserveNewlines) {
    cleaned = cleaned
      .replace(/\r\n?/g, "\n")
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "");
  } else {
    cleaned = cleaned.replace(/[\x00-\x1F\x7F]/g, " ");
  }

  cleaned = cleaned.trim();
  return typeof maxLen === "number" && maxLen > 0 ? cleaned.slice(0, maxLen) : cleaned;
}

/**
 * Memvalidasi dan menormalisasi ID sub-tugas agar tidak melebihi batas panjang,
 * tidak mengandung karakter berbahaya, atau bertabrakan dengan reserved keys JS.
 *
 * @param {unknown} rawId
 * @returns {{ id: string, isValidExisting: boolean }}
 */
export function sanitizeSubtaskId(rawId) {
  if (typeof rawId === "string" || typeof rawId === "number") {
    const trimmed = String(rawId).trim();
    if (
      trimmed.length > 0 &&
      trimmed.length <= MAX_SUBTASK_ID_LENGTH &&
      SAFE_SUBTASK_ID_RE.test(trimmed) &&
      !FORBIDDEN_SUBTASK_IDS.has(trimmed)
    ) {
      return { id: trimmed, isValidExisting: true };
    }
  }
  return { id: generateSubtaskId(), isValidExisting: false };
}

/**
 * Menghasilkan ID UUID v4 yang stabil untuk sub-tugas baru.
 *
 * @returns {string}
 */
export function generateSubtaskId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/**
 * Mengambil array anak mentah dari objek sub-tugas Lv.1.
 *
 * @param {object} item
 * @returns {Array}
 */
function getRawChildren(item) {
  if (!item || typeof item !== "object") return [];
  if (Array.isArray(item.subtasks)) return item.subtasks;
  if (Array.isArray(item.children)) return item.children;
  return [];
}

/**
 * Mengecek apakah payload sub-tugas secara eksplisit menyertakan field anak.
 *
 * @param {object} item
 * @returns {boolean}
 */
function hasExplicitChildrenField(item) {
  return Boolean(
    item &&
      typeof item === "object" &&
      (Array.isArray(item.subtasks) || Array.isArray(item.children))
  );
}

/**
 * Menyaring hanya sub-tugas yang masih aktif (bukan tombstone deleted: true).
 *
 * @param {Array} list
 * @returns {Array}
 */
export function getActiveSubtasks(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((st) => st && typeof st === "object" && !st.deleted);
}

/**
 * Menghitung jumlah sub-tugas aktif pada pohon 2-level (Lv.1 + Lv.2).
 *
 * @param {Array} rawSubtasks
 * @returns {{ parentCount: number, childCount: number, totalCount: number, maxChildrenInAnyParent: number }}
 */
export function countActiveSubtasksTree(rawSubtasks) {
  if (!Array.isArray(rawSubtasks)) {
    return { parentCount: 0, childCount: 0, totalCount: 0, maxChildrenInAnyParent: 0 };
  }

  let parentCount = 0;
  let childCount = 0;
  let maxChildrenInAnyParent = 0;

  for (const item of rawSubtasks) {
    if (!item || typeof item !== "object" || item.deleted) continue;
    const judul = sanitizePlainText(item.judul, MAX_SUBTASK_JUDUL_LENGTH);
    const hasId =
      (typeof item.id === "string" || typeof item.id === "number") &&
      String(item.id).trim().length > 0;
    if (!hasId && !judul) continue;

    parentCount++;
    const rawChildren = getRawChildren(item);
    let activeInBranch = 0;
    for (const child of rawChildren) {
      if (!child || typeof child !== "object" || child.deleted) continue;
      const cJudul = sanitizePlainText(child.judul, MAX_SUBTASK_JUDUL_LENGTH);
      const cHasId =
        (typeof child.id === "string" || typeof child.id === "number") &&
        String(child.id).trim().length > 0;
      if (!cHasId && !cJudul) continue;
      activeInBranch++;
    }
    childCount += activeInBranch;
    if (activeInBranch > maxChildrenInAnyParent) {
      maxChildrenInAnyParent = activeInBranch;
    }
  }

  return {
    parentCount,
    childCount,
    totalCount: parentCount + childCount,
    maxChildrenInAnyParent,
  };
}

/**
 * Memvalidasi batas kapasitas 2-level sebelum penyimpanan API.
 * Mengembalikan pesan error eksplisit (HTTP 400) bila melebihi batas.
 *
 * @param {Array} rawSubtasks
 * @returns {{ valid: boolean, error?: string, counts?: object }}
 */
export function validateSubtasksTreeLimits(rawSubtasks) {
  if (rawSubtasks === null || rawSubtasks === undefined) {
    return { valid: true };
  }
  if (!Array.isArray(rawSubtasks)) {
    return { valid: false, error: "Format sub-tugas harus berupa array." };
  }
  if (rawSubtasks.length > MAX_RAW_SUBTASKS_ITEMS) {
    return {
      valid: false,
      error: `Jumlah total entri sub-tugas melebihi batas maksimum (${MAX_RAW_SUBTASKS_ITEMS}).`,
    };
  }

  for (const item of rawSubtasks) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    if (getRawChildren(item).length > MAX_RAW_SUBTASKS_ITEMS) {
      return {
        valid: false,
        error: `Jumlah entri sub-tugas kecil melebihi batas maksimum (${MAX_RAW_SUBTASKS_ITEMS}).`,
      };
    }
  }

  const counts = countActiveSubtasksTree(rawSubtasks);

  if (counts.parentCount > MAX_SUBTASKS_COUNT) {
    return {
      valid: false,
      error: `Maksimal ${MAX_SUBTASKS_COUNT} sub-tugas utama per tugas.`,
      counts,
    };
  }

  if (counts.maxChildrenInAnyParent > MAX_CHILD_SUBTASKS_COUNT) {
    return {
      valid: false,
      error: `Maksimal ${MAX_CHILD_SUBTASKS_COUNT} sub-tugas kecil per sub-tugas.`,
      counts,
    };
  }

  if (counts.totalCount > MAX_TOTAL_SUBTASKS_ITEMS) {
    return {
      valid: false,
      error: `Total gabungan sub-tugas maksimal ${MAX_TOTAL_SUBTASKS_ITEMS} langkah per tugas.`,
      counts,
    };
  }

  return { valid: true, counts };
}

/**
 * Memecah teks multi-baris yang ditempel menjadi daftar sub-tugas baru
 * sambil menghormati sisa kuota cabang dan kuota total 200 per tugas.
 *
 * @param {string} rawText
 * @param {number} [currentBranchCount=0]
 * @param {number} [currentTotalCount=0]
 * @param {number} [branchLimit=MAX_SUBTASKS_COUNT]
 * @returns {{ items: Array<{ id: string, judul: string, selesai: boolean }>, truncatedCount: number }}
 */
export function parseSubtaskLines(
  rawText,
  currentBranchCount = 0,
  currentTotalCount = 0,
  branchLimit = MAX_SUBTASKS_COUNT
) {
  if (typeof rawText !== "string") {
    return { items: [], truncatedCount: 0 };
  }

  const cleanedLines = rawText
    .split(/\r?\n/)
    .map((line) =>
      sanitizePlainText(
        line
          .trim()
          .replace(/^(?:[-*•]\s*(?:\[[ xX]?\]\s*)?|\[\s*[xX]?\s*\]\s*)/, ""),
        MAX_SUBTASK_JUDUL_LENGTH
      )
    )
    .filter((line) => line.length > 0);

  if (cleanedLines.length === 0) {
    return { items: [], truncatedCount: 0 };
  }

  const remainingBranch = Math.max(0, branchLimit - currentBranchCount);
  const remainingTotal = Math.max(0, MAX_TOTAL_SUBTASKS_ITEMS - currentTotalCount);
  const allowedCount = Math.min(remainingBranch, remainingTotal);

  const items = cleanedLines.slice(0, allowedCount).map((line) => ({
    id: generateSubtaskId(),
    judul: line.slice(0, MAX_SUBTASK_JUDUL_LENGTH),
    selesai: false,
  }));

  return {
    items,
    truncatedCount: Math.max(0, cleanedLines.length - items.length),
  };
}

/**
 * Menormalisasi daftar anak (Level 2 — tidak boleh memiliki Level 3).
 * Memisahkan item aktif dan tombstone agar tombstone tidak memotong kuota aktif.
 *
 * @param {Array} rawChildren
 * @param {{ remaining: number }} totalBudget
 * @returns {Array<{ id: string, judul: string, selesai: boolean, deleted: boolean }>}
 */
function normalizeChildLevel(rawChildren, totalBudget) {
  if (!Array.isArray(rawChildren) || rawChildren.length === 0) {
    return [];
  }

  const seenChildIds = new Set();
  const parsed = rawChildren
    .slice(0, MAX_RAW_SUBTASKS_ITEMS)
    .map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return null;
      const { id: sanitizedId, isValidExisting } = sanitizeSubtaskId(item.id);
      const id = seenChildIds.has(sanitizedId) ? generateSubtaskId() : sanitizedId;
      seenChildIds.add(id);

      const judul = sanitizePlainText(item.judul, MAX_SUBTASK_JUDUL_LENGTH);
      const selesai = Boolean(item.selesai);
      const deleted = Boolean(item.deleted);

      if (!isValidExisting && judul.length === 0 && !deleted) return null;
      return { id, judul, selesai, deleted };
    })
    .filter(Boolean);

  const active = [];
  const tombstones = [];

  for (const child of parsed) {
    if (child.deleted) {
      if (tombstones.length < MAX_CHILD_TOMBSTONES) {
        tombstones.push(child);
      }
      continue;
    }

    if (active.length < MAX_CHILD_SUBTASKS_COUNT && totalBudget.remaining > 0) {
      totalBudget.remaining--;
      active.push(child);
    }
  }

  return [...active, ...tombstones];
}

/**
 * Memvalidasi dan membersihkan array sub-tugas 2-level (Lv.1 & Lv.2).
 * Tombstone dipisahkan agar tidak memotong kuota item aktif.
 *
 * @param {Array} raw
 * @returns {Array<{ id: string, judul: string, selesai: boolean, deleted: boolean, subtasks?: Array }>}
 */
export function normalizeSubtasks(raw) {
  if (!Array.isArray(raw)) return [];

  const seenParentIds = new Set();
  const parsed = raw
    .slice(0, MAX_RAW_SUBTASKS_ITEMS)
    .map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return null;

      const { id: sanitizedId, isValidExisting } = sanitizeSubtaskId(item.id);
      const id = seenParentIds.has(sanitizedId) ? generateSubtaskId() : sanitizedId;
      seenParentIds.add(id);

      const judul = sanitizePlainText(item.judul, MAX_SUBTASK_JUDUL_LENGTH);
      const selesai = Boolean(item.selesai);
      const deleted = Boolean(item.deleted);

      if (!isValidExisting && judul.length === 0 && !deleted) return null;

      return {
        id,
        judul,
        selesai,
        deleted,
        _rawChildren: getRawChildren(item),
      };
    })
    .filter(Boolean);

  const totalBudget = { remaining: MAX_TOTAL_SUBTASKS_ITEMS };
  const activeParents = [];
  const parentTombstones = [];

  for (const item of parsed) {
    if (item.deleted) {
      if (parentTombstones.length < MAX_SUBTASK_TOMBSTONES) {
        parentTombstones.push({
          id: item.id,
          judul: item.judul,
          selesai: item.selesai,
          deleted: true,
        });
      }
      continue;
    }

    if (activeParents.length >= MAX_SUBTASKS_COUNT || totalBudget.remaining <= 0) {
      continue;
    }

    totalBudget.remaining--;
    const normalizedChildren = normalizeChildLevel(item._rawChildren, totalBudget);

    const parentObj = {
      id: item.id,
      judul: item.judul,
      selesai: item.selesai,
      deleted: false,
    };

    if (normalizedChildren.length > 0) {
      parentObj.subtasks = normalizedChildren;
    }

    activeParents.push(parentObj);
  }

  return [...activeParents, ...parentTombstones];
}

/**
 * Menggabungkan dua array anak Lv.2 berbasis id stabil dengan tombstone monotonik.
 *
 * @param {Array} serverChildren
 * @param {Array} clientChildren
 * @returns {Array<{ id: string, judul: string, selesai: boolean, deleted: boolean }>}
 */
function mergeChildArrays(serverChildren, clientChildren) {
  const map = new Map();

  for (const item of normalizeChildLevel(serverChildren, { remaining: MAX_CHILD_SUBTASKS_COUNT })) {
    map.set(item.id, {
      id: item.id,
      judul: item.judul,
      selesai: item.selesai,
      deleted: item.deleted,
    });
  }

  for (const item of normalizeChildLevel(clientChildren, { remaining: MAX_CHILD_SUBTASKS_COUNT })) {
    const prev = map.get(item.id);
    if (prev) {
      map.set(item.id, {
        id: item.id,
        judul: item.judul && item.judul.length > 0 ? item.judul : prev.judul,
        selesai: item.selesai !== undefined ? Boolean(item.selesai) : prev.selesai,
        deleted: Boolean(prev.deleted || item.deleted),
      });
    } else if ((item.judul && item.judul.length > 0) || item.deleted) {
      map.set(item.id, {
        id: item.id,
        judul: item.judul,
        selesai: Boolean(item.selesai),
        deleted: Boolean(item.deleted),
      });
    }
  }

  return Array.from(map.values());
}

/**
 * Menggabungkan sub-tugas 2-level dari server dan client berbasis id stabil.
 * - Anti-zombie resurrection untuk Lv.1 maupun Lv.2.
 * - Partial mutation Lv.1 (tanpa mengirim ulang array anak) tetap mempertahankan anak di server.
 * - Menjaga batas total 200 item aktif dan memangkas kelebihan tombstone.
 *
 * @param {Array} serverArr
 * @param {Array} clientArr
 * @returns {Array<{ id: string, judul: string, selesai: boolean, deleted: boolean, subtasks?: Array }>}
 */
export function mergeSubtasks(serverArr, clientArr) {
  const map = new Map();

  for (const item of normalizeSubtasks(serverArr)) {
    const entry = {
      id: item.id,
      judul: item.judul,
      selesai: item.selesai,
      deleted: item.deleted,
    };
    if (Array.isArray(item.subtasks) && item.subtasks.length > 0) {
      entry.subtasks = item.subtasks;
    }
    map.set(item.id, entry);
  }

  const rawClientList = Array.isArray(clientArr) ? clientArr : [];
  const clientChildrenMap = new Map();
  for (const rawItem of rawClientList) {
    if (rawItem && typeof rawItem === "object" && rawItem.id != null && hasExplicitChildrenField(rawItem)) {
      clientChildrenMap.set(String(rawItem.id).trim(), getRawChildren(rawItem));
    }
  }

  for (const item of normalizeSubtasks(clientArr)) {
    const prev = map.get(item.id);
    if (prev) {
      const mergedDeleted = Boolean(prev.deleted || item.deleted);
      const nextEntry = {
        id: item.id,
        judul: item.judul && item.judul.length > 0 ? item.judul : prev.judul,
        selesai: item.selesai !== undefined ? Boolean(item.selesai) : prev.selesai,
        deleted: mergedDeleted,
      };

      if (!mergedDeleted) {
        const hasClientChildren =
          clientChildrenMap.has(item.id) || (Array.isArray(item.subtasks) && item.subtasks.length > 0);
        const mergedChildren = hasClientChildren
          ? mergeChildArrays(prev.subtasks || [], clientChildrenMap.get(item.id) || item.subtasks || [])
          : prev.subtasks || [];

        if (mergedChildren.length > 0) {
          nextEntry.subtasks = mergedChildren;
        }
      }

      map.set(item.id, nextEntry);
    } else if ((item.judul && item.judul.length > 0) || item.deleted) {
      const nextEntry = {
        id: item.id,
        judul: item.judul,
        selesai: Boolean(item.selesai),
        deleted: Boolean(item.deleted),
      };
      if (!nextEntry.deleted && Array.isArray(item.subtasks) && item.subtasks.length > 0) {
        nextEntry.subtasks = item.subtasks;
      }
      map.set(item.id, nextEntry);
    }
  }

  return normalizeSubtasks(Array.from(map.values()));
}

/**
 * Rekonsiliasi status selesai 2-arah untuk Tugas -> Sub-Tugas Lv.1 -> Sub-Tugas Kecil Lv.2.
 *
 * Aturan:
 * 1. Jika manualToggleTaskSelesai (boolean) dikirim: seluruh Lv.1 & Lv.2 aktif mengikuti nilai tersebut.
 * 2. Jika manualToggleParentId dikirim: Lv.1 tersebut di-set/toggle dan meng-cascade ke seluruh anak Lv.2 aktifnya.
 * 3. Setiap Lv.1 yang memiliki anak Lv.2 aktif otomatis mengikuti (every child selesai).
 * 4. Jika semua Lv.1 aktif selesai -> tugas utama selesai; jika ada yang belum selesai -> tugas utama belum selesai
 *    (kecuali manualCheckAll = true saat centang tugas utama dari API).
 *
 * @param {Array} rawSubtasks
 * @param {object} [options]
 * @returns {{ subtasks: Array, taskSelesai: boolean }}
 */
export function reconcileTaskCompletion(rawSubtasks, options = {}) {
  const {
    taskSelesai = false,
    manualCheckAll = false,
    manualToggleTaskSelesai = null,
    manualToggleParentId = null,
    manualToggleParentSelesai = null,
  } = options;

  const list = Array.isArray(rawSubtasks) ? rawSubtasks : [];

  if (typeof manualToggleTaskSelesai === "boolean") {
    const target = manualToggleTaskSelesai;
    const next = list.map((st) => {
      if (!st || typeof st !== "object") return st;
      if (st.deleted) return st;
      const children = getRawChildren(st);
      const nextChildren = children.map((ch) =>
        ch && typeof ch === "object" && !ch.deleted ? { ...ch, selesai: target } : ch
      );
      const updated = { ...st, selesai: target };
      if (nextChildren.length > 0) {
        updated.subtasks = nextChildren;
      }
      return updated;
    });
    return { subtasks: next, taskSelesai: target };
  }

  let nextList = list.map((st) => {
    if (!st || typeof st !== "object" || st.deleted) return st;
    const children = getRawChildren(st);
    const isTargetParent =
      manualToggleParentId !== null && String(st.id) === String(manualToggleParentId);

    if (isTargetParent) {
      const targetParentDone =
        typeof manualToggleParentSelesai === "boolean"
          ? manualToggleParentSelesai
          : !Boolean(st.selesai);

      const nextChildren = children.map((ch) =>
        ch && typeof ch === "object" && !ch.deleted
          ? { ...ch, selesai: targetParentDone }
          : ch
      );
      const updated = { ...st, selesai: targetParentDone };
      if (nextChildren.length > 0) {
        updated.subtasks = nextChildren;
      }
      return updated;
    }

    const activeChildren = getActiveSubtasks(children);
    if (activeChildren.length > 0) {
      const allChildrenDone = activeChildren.every((ch) => Boolean(ch.selesai));
      return { ...st, selesai: allChildrenDone, subtasks: children };
    }

    return children.length > 0 ? { ...st, subtasks: children } : st;
  });

  const activeParents = getActiveSubtasks(nextList);
  let nextTaskSelesai = Boolean(taskSelesai);

  if (activeParents.length > 0) {
    const allParentsDone = activeParents.every((st) => Boolean(st.selesai));
    if (allParentsDone) {
      nextTaskSelesai = true;
    } else if (nextTaskSelesai && manualCheckAll) {
      nextList = nextList.map((st) => {
        if (!st || typeof st !== "object" || st.deleted) return st;
        const children = getRawChildren(st).map((ch) =>
          ch && typeof ch === "object" && !ch.deleted ? { ...ch, selesai: true } : ch
        );
        return children.length > 0
          ? { ...st, selesai: true, subtasks: children }
          : { ...st, selesai: true };
      });
      nextTaskSelesai = true;
    } else {
      nextTaskSelesai = false;
    }
  }

  return { subtasks: nextList, taskSelesai: nextTaskSelesai };
}

/**
 * Memetakan array sub-tugas tersimpan dari PostgreSQL/JSONB ke bentuk aplikasi 2-level.
 *
 * @param {Array} rawSubtasks
 * @param {string|number} [rowId="0"]
 * @returns {Array}
 */
export function mapStoredSubtasks(rawSubtasks, rowId = "0") {
  let list = [];
  if (Array.isArray(rawSubtasks)) {
    list = rawSubtasks;
  } else if (typeof rawSubtasks === "string") {
    try {
      const parsed = JSON.parse(rawSubtasks);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      list = [];
    }
  }

  return list
    .map((st, idx) => {
      if (!st || typeof st !== "object") return null;
      const parentId = st.id ? String(st.id) : `sub_${rowId || "0"}_${idx}`;
      const rawChildren = getRawChildren(st);
      const children = rawChildren
        .map((ch, cIdx) => {
          if (!ch || typeof ch !== "object") return null;
          const mappedChild = {
            id: ch.id ? String(ch.id) : `${parentId}_c_${cIdx}`,
            judul: typeof ch.judul === "string" ? ch.judul : "",
            selesai: Boolean(ch.selesai),
          };
          if (ch.deleted) mappedChild.deleted = true;
          return mappedChild;
        })
        .filter(Boolean);

      const mapped = {
        id: parentId,
        judul: typeof st.judul === "string" ? st.judul : "",
        selesai: Boolean(st.selesai),
      };
      if (st.deleted) mapped.deleted = true;
      if (children.length > 0) mapped.subtasks = children;
      return mapped;
    })
    .filter(Boolean);
}
