'use client';

import { useState } from "react";
import { Star } from "lucide-react";
import TaskCard from "@/components/tugas/TaskCard";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import EmptyState from "@/components/ui/EmptyState";
import MotionContainer from "@/components/ui/MotionContainer";
import { DesktopStaggerGroup } from "@/components/ui/DesktopCardMotion";
import NumberTicker from "@/components/ui/NumberTicker";
import { useTasks } from "@/lib/task-context";
import { getKategoriById } from "@/lib/utils";

export default function ImportantTasksPage() {
  const {
    tasks,
    categories,
    toggleComplete,
    toggleImportant,
    openEditTask,
    deleteTask,
    openAddTask,
  } = useTasks();

  const [taskToDelete, setTaskToDelete] = useState(null);

  // Filter tasks with prioritas === true (pending only)
  const importantTasks = tasks.filter((t) => t.prioritas && !t.selesai);
  const activeCount = importantTasks.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <MotionContainer delay={0} className="rounded-2xl">
        <div className="glass-card p-4 sm:p-6 rounded-2xl relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5 z-10">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/30 flex items-center justify-center text-[#F59E0B]">
                <Star className="w-4 h-4 fill-[#F59E0B]" />
              </div>
              <h1 className="font-heading text-xl sm:text-2xl font-bold text-[#FAFAFA] [html[data-theme='celestial-sky']_&]:text-[#0F172A] tracking-tight">
                Tugas Penting
              </h1>
              <span className="text-xs font-semibold text-[#F59E0B] tabular-nums">
                · <NumberTicker value={activeCount} delay={0.08} /> prioritas aktif
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#A1A1AA] [html[data-theme='celestial-sky']_&]:text-[#334155] [html[data-theme='celestial-sky']_&]:font-medium leading-relaxed">
              Fokus pada tugas-tugas bertanda bintang yang memiliki dampak terbesar.
            </p>
          </div>
        </div>
      </MotionContainer>

      {/* Task List or Empty State */}
      {importantTasks.length === 0 ? (
        <MotionContainer delay={1}>
          <EmptyState
            icon={Star}
            title="Belum ada tugas prioritas"
            description="Tandai tugas dengan ikon bintang untuk memunculkannya di halaman prioritas ini."
            actionLabel="Tambah Tugas Baru"
            onAction={openAddTask}
          />
        </MotionContainer>
      ) : (
        <DesktopStaggerGroup
          replayKey={`penting-${importantTasks.length}`}
          delay={0.1}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          {importantTasks.map((task, index) => (
            <TaskCard
              key={task.id}
              index={index}
              task={task}
              kategori={getKategoriById(categories, task.kategoriId)}
              onToggleSelesai={toggleComplete}
              onTogglePrioritas={toggleImportant}
              onEdit={openEditTask}
              onDelete={(t) => setTaskToDelete(t)}
            />
          ))}
        </DesktopStaggerGroup>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(taskToDelete)}
        onClose={() => setTaskToDelete(null)}
        onConfirm={() => {
          if (taskToDelete) {
            deleteTask(taskToDelete.id);
            setTaskToDelete(null);
          }
        }}
        title="Hapus Tugas"
        message={`Apakah Anda yakin ingin menghapus tugas "${taskToDelete?.judul}"? Tindakan ini tidak dapat dibatalkan.`}
      />
    </div>
  );
}
