import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_SUBTASKS_COUNT,
  MAX_CHILD_SUBTASKS_COUNT,
  MAX_TOTAL_SUBTASKS_ITEMS,
  normalizeSubtasks,
  mergeSubtasks,
  getActiveSubtasks,
  countActiveSubtasksTree,
  parseSubtaskLines,
  reconcileTaskCompletion,
} from "../../lib/sync/subtasks.js";

test("client menambah sub-tugas baru tanpa menghapus milik server", () => {
  const server = [{ id: "3f8b89e4-4d8b-4ef9-8da7-1a0e10b147e8", judul: "Baca bab 1", selesai: true, deleted: false }];
  const client = [{ id: "e0c7a5f6-8a71-4648-9c5c-7d9a8e0f6b12", judul: "Baca bab 2", selesai: false, deleted: false }];
  const merged = mergeSubtasks(server, client);
  assert.deepEqual(merged.map((s) => s.id), [
    "3f8b89e4-4d8b-4ef9-8da7-1a0e10b147e8",
    "e0c7a5f6-8a71-4648-9c5c-7d9a8e0f6b12",
  ]);
});

test("tombstone sub-tugas tidak hilang setelah merge berikutnya", () => {
  const server = [
    { id: "3f8b89e4-4d8b-4ef9-8da7-1a0e10b147e8", judul: "A", selesai: false, deleted: false },
    { id: "e0c7a5f6-8a71-4648-9c5c-7d9a8e0f6b12", judul: "B", selesai: false, deleted: true },
  ];
  const client = [{ id: "3f8b89e4-4d8b-4ef9-8da7-1a0e10b147e8", judul: "A", selesai: true, deleted: false }];
  const merged = mergeSubtasks(server, client);
  assert.equal(merged.find((s) => s.id === "e0c7a5f6-8a71-4648-9c5c-7d9a8e0f6b12").deleted, true);
  assert.equal(merged.find((s) => s.id === "3f8b89e4-4d8b-4ef9-8da7-1a0e10b147e8").selesai, true);
});

test("anti-zombie resurrection: client offline dengan deleted:false tidak menghidupkan tombstone server", () => {
  const server = [
    { id: "3f8b89e4-4d8b-4ef9-8da7-1a0e10b147e8", judul: "Item Terhapus", selesai: false, deleted: true },
  ];
  // Client yang baru online mengirimkan state lokal lama (deleted: false)
  const client = [
    { id: "3f8b89e4-4d8b-4ef9-8da7-1a0e10b147e8", judul: "Item Terhapus", selesai: false, deleted: false },
  ];
  const merged = mergeSubtasks(server, client);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].deleted, true, "Tombstone harus tetap aktif (deleted: true) dan tidak bangkit kembali");
});

test("id sub-tugas baru otomatis di-generate dengan UUID yang valid", () => {
  const client = [{ judul: "Tanpa id", selesai: false }];
  const merged = mergeSubtasks([], client);
  assert.equal(merged.length, 1);
  assert.match(merged[0].id, /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
});

test("id non-UUID legacy dipertahankan stabil dan tidak terduplikasi", () => {
  const server = [{ id: "sub_1731600000000_1", judul: "Tugas Lama", selesai: false }];
  const client = [{ id: "sub_1731600000000_1", judul: "Tugas Lama", selesai: true }];
  const merged = mergeSubtasks(server, client);
  assert.equal(merged.length, 1, "Sub-tugas legacy tidak boleh terduplikasi menjadi 2 item");
  assert.equal(merged[0].id, "sub_1731600000000_1");
  assert.equal(merged[0].selesai, true);
});

test("client toggle selesai tanpa mengirim ulang judul mempertahankan judul asli", () => {
  const server = [{ id: "3f8b89e4-4d8b-4ef9-8da7-1a0e10b147e8", judul: "Beli kebutuhan dapur", selesai: false }];
  const client = [{ id: "3f8b89e4-4d8b-4ef9-8da7-1a0e10b147e8", selesai: true }];
  const merged = mergeSubtasks(server, client);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].judul, "Beli kebutuhan dapur");
  assert.equal(merged[0].selesai, true);
});

test("client menghapus sub-tugas tanpa mengirim ulang judul mempertahankan judul di tombstone", () => {
  const server = [{ id: "3f8b89e4-4d8b-4ef9-8da7-1a0e10b147e8", judul: "Arsip penting", selesai: false }];
  const client = [{ id: "3f8b89e4-4d8b-4ef9-8da7-1a0e10b147e8", deleted: true }];
  const merged = mergeSubtasks(server, client);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].judul, "Arsip penting");
  assert.equal(merged[0].deleted, true);
});

test("normalizeSubtasks membuang sub-tugas baru kosong tanpa id", () => {
  const normalized = normalizeSubtasks([
    null,
    undefined,
    { judul: "" },
    { judul: "   " },
    { judul: "Valid Task", selesai: 1 },
    { id: "e0c7a5f6-8a71-4648-9c5c-7d9a8e0f6b12", judul: "Deleted Task", deleted: true },
  ]);

  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].judul, "Valid Task");
  assert.equal(normalized[0].selesai, true);
  assert.equal(normalized[1].deleted, true);
});

test("normalizeSubtasks membatasi maksimal 50 sub-tugas aktif dan memotong judul > 150 karakter", () => {
  const lots = Array.from({ length: 65 }, (_, i) => ({
    id: `item-${i}`,
    judul: `Subtask ${i} ` + "x".repeat(200),
  }));
  const normalized = normalizeSubtasks(lots);
  assert.equal(normalized.length, MAX_SUBTASKS_COUNT);
  assert.ok(normalized[0].judul.length <= 150);
});

test("normalizeSubtasks memisahkan tombstone agar deleted:true tidak memotong item aktif hingga 50", () => {
  const tombstones = Array.from({ length: 15 }, (_, i) => ({
    id: `del-${i}`,
    judul: `Deleted ${i}`,
    deleted: true,
  }));
  const active = Array.from({ length: 50 }, (_, i) => ({
    id: `act-${i}`,
    judul: `Active ${i}`,
    deleted: false,
  }));

  const normalized = normalizeSubtasks([...tombstones, ...active]);
  const activeOut = getActiveSubtasks(normalized);
  assert.equal(activeOut.length, 50);
  assert.equal(normalized.length, 65);
});

test("normalizeSubtasks & mergeSubtasks mendukung 2-level nested subtasks dengan batas total 200", () => {
  const server = [
    {
      id: "parent-1",
      judul: "Bab 1",
      selesai: false,
      subtasks: [
        { id: "child-1", judul: "Sub 1.1", selesai: true, deleted: false },
        { id: "child-2", judul: "Sub 1.2", selesai: false, deleted: true },
      ],
    },
  ];
  const client = [
    {
      id: "parent-1",
      judul: "Bab 1",
      selesai: false,
      subtasks: [
        { id: "child-2", judul: "Sub 1.2", selesai: true, deleted: false }, // anti-zombie Lv.2
        { id: "child-3", judul: "Sub 1.3", selesai: false, deleted: false },
      ],
    },
  ];

  const merged = mergeSubtasks(server, client);
  assert.equal(merged.length, 1);
  const children = merged[0].subtasks;
  assert.equal(children.find((c) => c.id === "child-1").selesai, true);
  assert.equal(children.find((c) => c.id === "child-2").deleted, true, "Tombstone Lv.2 tidak boleh bangkit kembali");
  assert.ok(children.some((c) => c.id === "child-3"), "Anak Lv.2 baru harus ditambahkan");

  // Pastikan batas total 200 tetap ditegakkan
  const huge = Array.from({ length: 6 }, (_, pIdx) => ({
    id: `p-${pIdx}`,
    judul: `P ${pIdx}`,
    subtasks: Array.from({ length: MAX_CHILD_SUBTASKS_COUNT }, (_, cIdx) => ({
      id: `c-${pIdx}-${cIdx}`,
      judul: `C ${cIdx}`,
    })),
  }));
  const capped = normalizeSubtasks(huge);
  const counts = countActiveSubtasksTree(capped);
  assert.equal(counts.totalCount, MAX_TOTAL_SUBTASKS_ITEMS);
});

test("mergeSubtasks mempertahankan anak Lv.2 di server saat mutasi parsial Lv.1 tanpa field subtasks", () => {
  const server = [
    {
      id: "p-1",
      judul: "Induk",
      selesai: false,
      subtasks: [{ id: "c-1", judul: "Anak Penting", selesai: false }],
    },
  ];
  const client = [{ id: "p-1", selesai: true }];
  const merged = mergeSubtasks(server, client);
  assert.equal(merged[0].subtasks.length, 1);
  assert.equal(merged[0].subtasks[0].judul, "Anak Penting");
});

test("parseSubtaskLines membersihkan prefix checklist dan menghormati sisa kuota cabang & total", () => {
  const raw = "- [ ] Item satu\n* Item dua\n• Item tiga\n\nItem empat\nItem lima";
  const res = parseSubtaskLines(raw, 48, 198, MAX_SUBTASKS_COUNT);
  assert.equal(res.items.length, 2);
  assert.equal(res.truncatedCount, 3);
  assert.equal(res.items[0].judul, "Item satu");
  assert.equal(res.items[1].judul, "Item dua");
});

test("reconcileTaskCompletion meng-cascade 2 arah antara Lv.2, Lv.1, dan Tugas Utama", () => {
  const initial = [
    {
      id: "p-1",
      judul: "Induk 1",
      selesai: false,
      subtasks: [
        { id: "c-1", judul: "A1", selesai: true },
        { id: "c-2", judul: "A2", selesai: true },
      ],
    },
    {
      id: "p-2",
      judul: "Induk 2",
      selesai: false,
    },
  ];

  // Anak Lv.2 selesai semua -> p-1 otomatis true, tapi p-2 belum selesai -> task false
  const step1 = reconcileTaskCompletion(initial, { taskSelesai: false });
  assert.equal(step1.subtasks[0].selesai, true);
  assert.equal(step1.taskSelesai, false);

  // Toggle manual p-2 menjadi true -> semua Lv.1 selesai -> task true
  const step2 = reconcileTaskCompletion(step1.subtasks, {
    taskSelesai: step1.taskSelesai,
    manualToggleParentId: "p-2",
  });
  assert.equal(step2.subtasks[1].selesai, true);
  assert.equal(step2.taskSelesai, true);

  // Toggle manual p-1 menjadi false -> semua anak Lv.2 ikut false -> task false
  const step3 = reconcileTaskCompletion(step2.subtasks, {
    taskSelesai: step2.taskSelesai,
    manualToggleParentId: "p-1",
  });
  assert.equal(step3.subtasks[0].selesai, false);
  assert.equal(step3.subtasks[0].subtasks[0].selesai, false);
  assert.equal(step3.taskSelesai, false);
});

test("normalizeSubtasks dan mergeSubtasks menangani input null dan non-array secara aman", () => {
  assert.deepEqual(normalizeSubtasks(null), []);
  assert.deepEqual(normalizeSubtasks(undefined), []);
  assert.deepEqual(normalizeSubtasks("string"), []);
  assert.deepEqual(normalizeSubtasks({}), []);

  assert.deepEqual(mergeSubtasks(null, null), []);
  assert.deepEqual(mergeSubtasks([], null), []);
  assert.deepEqual(mergeSubtasks(null, []), []);
});

test("client memperbarui properti sub-tugas yang cocok id-nya", () => {
  const server = [{ id: "3f8b89e4-4d8b-4ef9-8da7-1a0e10b147e8", judul: "Draf Awal", selesai: false }];
  const client = [{ id: "3f8b89e4-4d8b-4ef9-8da7-1a0e10b147e8", judul: "Draf Revisi", selesai: true }];
  const merged = mergeSubtasks(server, client);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].judul, "Draf Revisi");
  assert.equal(merged[0].selesai, true);
});
