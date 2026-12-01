import test from "node:test";
import assert from "node:assert/strict";
import {
  validateCreateTaskInput,
  validateUpdateTaskInput,
  MAX_SUBTASKS_COUNT,
  MAX_CHILD_SUBTASKS_COUNT,
  MAX_TOTAL_SUBTASKS_ITEMS,
} from "../../lib/modules/tasks/task.schemas.js";

test("validateCreateTaskInput menerima 50 sub-tugas aktif Lv.1", () => {
  const subtasks = Array.from({ length: MAX_SUBTASKS_COUNT }, (_, i) => ({
    id: `p-${i}`,
    judul: `Langkah ${i + 1}`,
    selesai: false,
  }));

  const res = validateCreateTaskInput({ judul: "Proyek Besar", subtasks });
  assert.equal(res.error, undefined);
  assert.equal(res.value.cleanSubtasks.length, MAX_SUBTASKS_COUNT);
});

test("validateCreateTaskInput menolak > 50 sub-tugas Lv.1 dengan status 400", () => {
  const subtasks = Array.from({ length: MAX_SUBTASKS_COUNT + 1 }, (_, i) => ({
    id: `p-${i}`,
    judul: `Langkah ${i + 1}`,
    selesai: false,
  }));

  const res = validateCreateTaskInput({ judul: "Proyek Kelebihan", subtasks });
  assert.equal(res.status, 400);
  assert.match(res.error, /50/);
});

test("validateCreateTaskInput menolak > 50 sub-tugas kecil Lv.2 dalam satu cabang dengan status 400", () => {
  const subtasks = [
    {
      id: "p-1",
      judul: "Induk",
      selesai: false,
      subtasks: Array.from({ length: MAX_CHILD_SUBTASKS_COUNT + 1 }, (_, i) => ({
        id: `c-${i}`,
        judul: `Kecil ${i + 1}`,
        selesai: false,
      })),
    },
  ];

  const res = validateCreateTaskInput({ judul: "Cabang Kelebihan", subtasks });
  assert.equal(res.status, 400);
  assert.match(res.error, /50/);
});

test("validateUpdateTaskInput menolak > 200 total gabungan sub-tugas dengan status 400", () => {
  // 5 induk x 40 anak = 205 item total (> 200)
  const subtasks = Array.from({ length: 5 }, (_, pIdx) => ({
    id: `p-${pIdx}`,
    judul: `Induk ${pIdx}`,
    selesai: false,
    subtasks: Array.from({ length: 40 }, (_, cIdx) => ({
      id: `c-${pIdx}-${cIdx}`,
      judul: `Anak ${cIdx}`,
      selesai: false,
    })),
  }));

  const res = validateUpdateTaskInput({
    id: 1,
    judul: "Melebihi Budget Total",
    subtasks,
  });
  assert.equal(res.status, 400);
  assert.match(res.error, new RegExp(String(MAX_TOTAL_SUBTASKS_ITEMS)));
});

test("validateUpdateTaskInput meng-cascade penyelesaian Lv.2 -> Lv.1 -> Tugas Utama", () => {
  const res = validateUpdateTaskInput({
    id: 10,
    judul: "Cascade Test",
    selesai: false,
    subtasks: [
      {
        id: "p-1",
        judul: "Induk 1",
        selesai: false,
        subtasks: [
          { id: "c-1", judul: "Anak 1", selesai: true },
          { id: "c-2", judul: "Anak 2", selesai: true },
        ],
      },
    ],
  });

  assert.equal(res.error, undefined);
  assert.equal(res.value.cleanSubtasks[0].selesai, true);
  assert.equal(res.value.selesai, true);
});
