'use client';

import { useState, useEffect } from "react";
import Modal from "@/components/ui/Modal";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import DeadlineAlert from "./DeadlineAlert";
import ReminderPicker from "./ReminderPicker";
import DateTimePicker from "@/components/ui/DateTimePicker";
import CustomSelect from "@/components/ui/CustomSelect";
import AnimatedCheckbox from "@/components/ui/AnimatedCheckbox";
import Magnet from "@/components/ui/Magnet";
import SubtaskEditorSection from "./SubtaskEditorSection";
import { Plus, Loader2 } from "lucide-react";
import { UsersThree } from "@phosphor-icons/react";
import { useTasks } from "@/lib/task-context";
import { getActiveSubtasks, reconcileTaskCompletion } from "@/lib/sync/subtasks";

export default function EditTaskModal({
  isOpen,
  onClose,
  task,
  categories,
  onUpdateTask,
  onOpenAddCategory,
}) {
  const { openShareTask } = useTasks();
  const isCollaboratorRole = task?.accessRole === "editor";
  const [judul, setJudul] = useState("");
  const [deskripsi, setDeskripsi] = useState("");
  const [deadline, setDeadline] = useState("");
  const [reminder, setReminder] = useState("1h");
  const [kategoriId, setKategoriId] = useState("");
  const [prioritas, setPrioritas] = useState(false);
  const [errorJudul, setErrorJudul] = useState("");
  const [subtasks, setSubtasks] = useState([]);

  // Helper to format ISO to datetime-local input (YYYY-MM-DDTHH:mm)
  function toLocalInputDate(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const hours = String(d.getHours()).padStart(2, "0");
    const minutes = String(d.getMinutes()).padStart(2, "0");
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  }

  // Populate data when task opens
  useEffect(() => {
    if (task) {
      setJudul(task.judul || "");
      setDeskripsi(task.deskripsi || "");
      setDeadline(toLocalInputDate(task.deadline));
      setReminder(task.reminder || "1h");
      setKategoriId(task.kategoriId ? String(task.kategoriId) : "");
      setPrioritas(Boolean(task.prioritas));
      setSubtasks(Array.isArray(task.subtasks) ? task.subtasks : []);
      setErrorJudul("");
    }
  }, [task]);

  // Perbaikan Bug #2: Hanya validasi jika due_date BERUBAH!
  const originalDateStr = toLocalInputDate(task?.deadline);
  const isDeadlineChanged = deadline !== originalDateStr;
  const isDeadlinePast = Boolean(
    isDeadlineChanged &&
    deadline &&
    !isNaN(new Date(deadline).getTime()) &&
    new Date(deadline).getTime() <= Date.now()
  );

  function handleSubmit(e) {
    e.preventDefault();

    if (!judul.trim()) {
      setErrorJudul("Judul tugas wajib diisi");
      return;
    }
    if (isDeadlinePast) {
      return;
    }

    // Hitung status selesai tugas utama & induk Lv.1 secara rekursif 2-level
    const activeSubtasks = getActiveSubtasks(subtasks);
    const reconciled = reconcileTaskCompletion(subtasks, {
      taskSelesai: Boolean(task?.selesai),
    });
    const isTaskSelesai =
      activeSubtasks.length > 0 ? reconciled.taskSelesai : Boolean(task?.selesai);

    const payload = {
      ...task,
      judul: judul.trim(),
      deskripsi: deskripsi.trim(),
      deadline: deadline ? new Date(deadline).toISOString() : null,
      reminder,
      kategoriId: kategoriId ? Number(kategoriId) : null,
      prioritas,
      subtasks: reconciled.subtasks,
      selesai: isTaskSelesai,
      selesaiPada: isTaskSelesai ? (task?.selesaiPada || new Date().toISOString()) : null,
    };

    // 1. Tutup modal seketika (0ms)
    onClose();

    // 2. Kirim update ke background (TaskContext sudah update state secara optimistik)
    onUpdateTask(payload).catch((err) => {
      console.error("Gagal sinkronisasi update tugas di background:", err);
    });
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Ubah Rincian Tugas"
      description="Perbarui informasi tugas, jadwal deadline, atau kategori."
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1 flex flex-col min-h-full">
        {/* Judul Tugas */}
        <Input
          id="edit-task-title"
          label="Judul Tugas"
          placeholder="Judul tugas..."
          value={judul}
          onChange={(e) => {
            setJudul(e.target.value);
            if (errorJudul) setErrorJudul("");
          }}
          error={errorJudul}
          autoFocus
        />

        {/* Deskripsi */}
        <div className="space-y-1.5">
          <label
            htmlFor="edit-task-desc"
            className="block text-xs font-semibold uppercase tracking-wider text-zinc-300"
          >
            Deskripsi (Opsional)
          </label>
          <textarea
            id="edit-task-desc"
            rows={3}
            placeholder="Tambahkan catatan atau detail instruksi tugas..."
            value={deskripsi}
            onChange={(e) => setDeskripsi(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.02] border border-white/[0.08] hover:border-white/[0.16] focus:border-[#FAFAFA] focus:outline-none focus:ring-1 focus:ring-white/20 text-base sm:text-sm text-[#FAFAFA] placeholder:text-zinc-400 transition-all duration-200 resize-y backdrop-blur-sm"
          />
        </div>

        {/* Sub-Tugas / Checklist (2-Level Accordion) */}
        <SubtaskEditorSection
          subtasks={subtasks}
          onChange={setSubtasks}
          showCheckboxes={true}
        />

        {/* Tenggat Waktu & Pengingat */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="edit-task-deadline"
              className="block text-xs font-semibold uppercase tracking-wider text-zinc-300"
            >
              Tenggat Waktu
            </label>
            <DateTimePicker
              id="edit-task-deadline"
              value={deadline}
              onChange={setDeadline}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="edit-task-reminder"
              className="block text-xs font-semibold uppercase tracking-wider text-zinc-300"
            >
              Pengingat Waktu
            </label>
            <ReminderPicker
              id="edit-task-reminder"
              value={reminder}
              onChange={setReminder}
            />
          </div>
        </div>

        {/* Perbaikan Bug #2: Warning only if user attempts to change deadline to past */}
        {isDeadlinePast && (
          <DeadlineAlert message="Perubahan tenggat waktu tidak boleh berada di masa lalu. Harap tentukan waktu mendatang." />
        )}

        {/* Kategori: Owner dapat mengubah; Kolaborator melihat info read-only */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="edit-task-category"
              className="block text-xs font-semibold uppercase tracking-wider text-zinc-300"
            >
              Kategori
            </label>
            {!isCollaboratorRole && (
              <Magnet padding={40} magnetStrength={3} maxOffset={6}>
                <button
                  type="button"
                  onClick={onOpenAddCategory}
                  className="text-xs text-[#FAFAFA] hover:text-white hover:underline inline-flex items-center gap-1 cursor-pointer font-medium transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Kategori Baru
                </button>
              </Magnet>
            )}
          </div>
          {isCollaboratorRole ? (
            <div className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white/[0.02] border border-white/[0.08] flex items-center justify-between gap-2 text-sm text-zinc-300">
              <span>{task?.sharedCategory?.nama || "Tanpa Kategori"}</span>
              <span className="text-[11px] text-zinc-400">
                Milik {task?.ownerInfo?.name || "pembuat tugas"}
              </span>
            </div>
          ) : (
            <CustomSelect
              id="edit-task-category"
              value={kategoriId}
              onChange={setKategoriId}
              categories={categories}
              onOpenAddCategory={onOpenAddCategory}
            />
          )}
        </div>

        {/* Pintasan Kolaborasi */}
        {task && (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                openShareTask?.(task);
              }}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.1] text-xs font-semibold text-zinc-200 inline-flex items-center justify-between transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <UsersThree weight="duotone" className="w-4 h-4 text-[var(--theme-accent,#D97706)]" />
                <span>Kelola Kolaborator &amp; Link Undangan</span>
              </span>
              <span className="text-[11px] text-zinc-400">
                {task.isShared
                  ? `${(task.collaborators?.length || 0) + 1} anggota`
                  : "Bagikan"}
              </span>
            </button>
          </div>
        )}

        {/* Prioritas Checkbox */}
        <div className="pt-1">
          <AnimatedCheckbox
            id="edit-task-priority"
            checked={prioritas}
            onChange={setPrioritas}
            label="Tandai sebagai tugas penting (prioritas)"
          />
        </div>

        {/* Sticky Footer Actions (Stays anchored at bottom of screen / adapts above keyboard) */}
        <div className="sticky bottom-0 z-10 bg-[var(--theme-nav-bg,#0C0A09)]/95 lg:bg-transparent backdrop-blur-md lg:backdrop-blur-none p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] lg:p-0 lg:pt-4 border-t border-white/10 lg:border-white/[0.08] flex items-center justify-end gap-3 mt-auto -mx-4 lg:-mx-0">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            className="w-1/3 lg:w-auto font-medium"
          >
            Batal
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={Boolean(isDeadlinePast)}
            className="flex-1 lg:w-auto min-w-[150px] font-semibold"
          >
            Simpan Perubahan
          </Button>
        </div>
      </form>
    </Modal>
  );
}
