'use client';

import { useState, useMemo, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Search, Share2 } from "lucide-react";
import { UsersThree, Broadcast } from "@phosphor-icons/react";
import TaskCard from "@/components/tugas/TaskCard";
import TaskScopeSwitcher from "@/components/tugas/TaskScopeSwitcher";
import CollabApprovalBanner from "@/components/tugas/CollabApprovalBanner";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import EmptyState from "@/components/ui/EmptyState";
import Button from "@/components/ui/Button";
import MotionContainer from "@/components/ui/MotionContainer";
import { DesktopStaggerGroup } from "@/components/ui/DesktopCardMotion";
import NumberTicker from "@/components/ui/NumberTicker";
import DashboardSkeleton from "@/components/ui/DashboardSkeleton";
import { useTasks } from "@/lib/task-context";
import { useMotionTier } from "@/lib/use-desktop-motion";
import { getKategoriById, cn } from "@/lib/utils";

function CollaborationContent() {
  const searchParams = useSearchParams();
  const highlightId = Number(searchParams.get("highlight") || 0);

  const {
    tasks,
    categories,
    collabSyncStatus,
    toggleComplete,
    toggleImportant,
    openEditTask,
    openShareTask,
    deleteTask,
    openAddTask,
  } = useTasks();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // all | pending | completed
  const [taskToDelete, setTaskToDelete] = useState(null);
  const [showSharePicker, setShowSharePicker] = useState(false);
  const { shouldAnimate } = useMotionTier();

  const sharedTasks = useMemo(() => tasks.filter((t) => Boolean(t.isShared)), [tasks]);
  const shareableOwnTasks = useMemo(
    () => tasks.filter((t) => !t.isShared && t.accessRole !== "editor" && !t.selesai).slice(0, 8),
    [tasks]
  );

  const filteredTasks = useMemo(() => {
    return sharedTasks.filter((task) => {
      if (statusFilter === "pending" && task.selesai) return false;
      if (statusFilter === "completed" && !task.selesai) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchTitle = task.judul?.toLowerCase().includes(q);
        const matchDesc = task.deskripsi?.toLowerCase().includes(q);
        const matchOwner = task.ownerInfo?.name?.toLowerCase().includes(q);
        if (!matchTitle && !matchDesc && !matchOwner) return false;
      }
      return true;
    });
  }, [sharedTasks, statusFilter, search]);

  useEffect(() => {
    if (!highlightId || typeof document === "undefined") return;
    const el = document.getElementById(`collab-task-${highlightId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [highlightId, filteredTasks.length]);

  const isRealtimeConnected = collabSyncStatus === "connected";

  return (
    <div className="space-y-6">
      {/* Header */}
      <MotionContainer delay={0} className="rounded-2xl">
        <div className="glass-card p-4 sm:p-6 rounded-2xl relative overflow-hidden flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 z-10 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="w-8 h-8 rounded-lg bg-[var(--glass-bg)] border border-[var(--glass-border)] flex items-center justify-center text-[var(--theme-accent)] shadow-sm shrink-0">
                <UsersThree weight="fill" className="w-4 h-4" />
              </div>
              <h1 className="font-heading text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">
                Kolaborasi Tugas
              </h1>
              <span className="text-xs font-semibold text-[var(--text-secondary)] tabular-nums">
                · <NumberTicker value={sharedTasks.length} delay={0.08} /> aktif
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full border",
                  isRealtimeConnected
                    ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-400"
                    : "bg-[var(--glass-bg)] border-[var(--glass-border)] text-[var(--text-secondary)]"
                )}
              >
                <Broadcast weight="fill" className="w-3 h-3" />
                <span>{isRealtimeConnected ? "Live Sync Aktif" : "Sinkronisasi Adaptif"}</span>
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
              Kerjakan tugas kelompok bersama teman secara real-time lengkap dengan persetujuan undangan dua arah.
            </p>
          </div>

          <TaskScopeSwitcher className="z-10" />
        </div>
      </MotionContainer>

      {/* Persetujuan Undangan Masuk & Request-to-Join */}
      <CollabApprovalBanner />

      {/* Filter & Bagikan Tugas Baru */}
      <MotionContainer delay={1} className="rounded-2xl">
        <div className="p-4 rounded-2xl bg-[var(--glass-bg)] border border-[var(--glass-border)] flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)] pointer-events-none" />
            <input
              type="text"
              placeholder="Cari tugas kolaborasi atau nama pemilik..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] focus:border-[var(--theme-accent)] focus:outline-none text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] flex-1 sm:flex-initial">
              {[
                { id: "all", label: "Semua" },
                { id: "pending", label: "Aktif" },
                { id: "completed", label: "Selesai" },
              ].map((tab) => {
                const isActive = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={cn(
                      "relative min-h-[38px] flex-1 sm:flex-initial px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer select-none active:scale-[0.97]",
                      isActive
                        ? "text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    )}
                  >
                    {isActive && (
                      shouldAnimate ? (
                        <motion.div
                          layoutId="collab-status-filter-pill"
                          className="absolute inset-0 rounded-lg bg-[var(--glass-border)] shadow-sm pointer-events-none"
                          transition={{ type: "spring", stiffness: 380, damping: 30 }}
                        />
                      ) : (
                        <div className="absolute inset-0 rounded-lg bg-[var(--glass-border)] shadow-sm pointer-events-none" />
                      )
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {shareableOwnTasks.length > 0 && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowSharePicker((prev) => !prev)}
                className="min-h-[44px] text-xs font-semibold shrink-0"
              >
                <Share2 className="w-3.5 h-3.5 mr-1.5" />
                Bagikan Tugas
              </Button>
            )}
          </div>
        </div>

        {/* Quick Picker untuk membagikan tugas pribadi yang sudah ada */}
        {showSharePicker && shareableOwnTasks.length > 0 && (
          <div className="mt-3 p-4 rounded-2xl glass-card border border-[var(--glass-border)] space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Pilih tugas pribadi Anda untuk dibagikan ke teman:
              </p>
              <button
                type="button"
                onClick={() => setShowSharePicker(false)}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Tutup
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {shareableOwnTasks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setShowSharePicker(false);
                    openShareTask(t);
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] border border-[var(--glass-border)] text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                    {t.judul}
                  </span>
                  <span className="text-[11px] font-semibold text-[var(--theme-accent)] shrink-0">
                    Bagikan
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </MotionContainer>

      {/* Task List or Actionable Empty State */}
      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={UsersThree}
          title={sharedTasks.length === 0 ? "Belum Ada Tugas Kolaborasi" : "Tidak Ada Hasil Cocok"}
          description={
            sharedTasks.length === 0
              ? "Bagikan salah satu tugas Anda (termasuk seluruh sub-tugasnya) atau minta link undangan dari teman kelompok."
              : "Coba ubah kata kunci pencarian atau filter status di atas."
          }
          actionLabel={
            shareableOwnTasks.length > 0 ? "Bagikan Tugas Pertama" : "Buat Tugas Baru"
          }
          onAction={() => {
            if (shareableOwnTasks.length > 0) {
              openShareTask(shareableOwnTasks[0]);
            } else {
              openAddTask();
            }
          }}
        />
      ) : (
        <DesktopStaggerGroup
          replayKey={`collab-${statusFilter}-${search}`}
          delay={0.12}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          {filteredTasks.map((task, idx) => {
            const isHighlighted = highlightId && Number(task.id) === highlightId;
            return (
              <div
                key={task.id}
                id={`collab-task-${task.id}`}
                data-card-reveal={shouldAnimate ? "" : undefined}
                className={cn(
                  "rounded-xl transition-all",
                  isHighlighted && "ring-2 ring-[var(--theme-accent,#D97706)]"
                )}
              >
                <TaskCard
                  index={idx}
                  task={task}
                  kategori={getKategoriById(categories, task.kategoriId)}
                  onToggleSelesai={toggleComplete}
                  onTogglePrioritas={toggleImportant}
                  onEdit={openEditTask}
                  onDelete={(t) => setTaskToDelete(t)}
                />
              </div>
            );
          })}
        </DesktopStaggerGroup>
      )}

      {/* Owner Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(taskToDelete)}
        onClose={() => setTaskToDelete(null)}
        onConfirm={() => {
          if (taskToDelete) {
            deleteTask(taskToDelete.id);
            setTaskToDelete(null);
          }
        }}
        title="Hapus Tugas Kolaborasi?"
        message={`Tugas "${taskToDelete?.judul || ""}" akan dihapus untuk seluruh anggota kolaborasi. Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel="Hapus untuk Semua"
      />
    </div>
  );
}

export default function CollaborationPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <CollaborationContent />
    </Suspense>
  );
}
