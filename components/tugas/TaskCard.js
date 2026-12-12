"use client";

import { useState, memo } from "react";
import {
  Calendar,
  Check,
  ChevronDown,
  Pencil,
  Star,
  Trash2,
} from "lucide-react";
import { UsersThree, SignOut } from "@phosphor-icons/react";
import { formatTanggal, hitungSisaWaktu, hitungStatusDeadline, cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { triggerConfettiBurst, triggerStarBurst } from "@/lib/dopamine-fx";
import { useDesktopMotion } from "@/lib/use-desktop-motion";
import { DesktopCardHover } from "@/components/ui/DesktopCardMotion";
import { useTasks } from "@/lib/task-context";
import { getActiveSubtasks } from "@/lib/sync/subtasks";

const SUBTASK_PREVIEW_LIMIT = 8;

function SubtaskTreeList({
  subtasks,
  totalSubtasks,
  completedSubtasks,
  taskId,
  onToggleSubtask,
  isMobile = false,
}) {
  const [showAllParents, setShowAllParents] = useState(false);
  const [expandedParentIds, setExpandedParentIds] = useState(() => new Set());
  const [expandedChildAllIds, setExpandedChildAllIds] = useState(() => new Set());

  const visibleParents =
    showAllParents || subtasks.length <= SUBTASK_PREVIEW_LIMIT
      ? subtasks
      : subtasks.slice(0, SUBTASK_PREVIEW_LIMIT);
  const hiddenParentCount = subtasks.length - visibleParents.length;

  function toggleParentExpand(parentId) {
    setExpandedParentIds((prev) => {
      const next = new Set(prev);
      if (next.has(parentId)) {
        next.delete(parentId);
      } else {
        next.add(parentId);
      }
      return next;
    });
  }

  function toggleChildAll(parentId) {
    setExpandedChildAllIds((prev) => {
      const next = new Set(prev);
      if (next.has(parentId)) {
        next.delete(parentId);
      } else {
        next.add(parentId);
      }
      return next;
    });
  }

  return (
    <div className={cn("space-y-1.5", isMobile ? "pt-0.5" : "pt-1")}>
      {visibleParents.map((st, sIdx) => {
        const activeChildren = getActiveSubtasks(st.subtasks);
        const hasChildren = activeChildren.length > 0;
        const completedChildren = hasChildren
          ? activeChildren.filter((c) => c.selesai).length
          : 0;
        const isParentExpanded = expandedParentIds.has(st.id);
        const showAllChildren = expandedChildAllIds.has(st.id);
        const visibleChildren =
          showAllChildren || activeChildren.length <= SUBTASK_PREVIEW_LIMIT
            ? activeChildren
            : activeChildren.slice(0, SUBTASK_PREVIEW_LIMIT);
        const hiddenChildrenCount = activeChildren.length - visibleChildren.length;

        return (
          <div key={st.id || sIdx} className="space-y-1">
            {/* Lv.1 Row */}
            <div
              className={cn(
                "flex items-center gap-2 border transition-colors",
                isMobile
                  ? "min-h-[44px] px-3 py-1.5 rounded-xl bg-[var(--glass-bg)] border-[var(--glass-border)]"
                  : "px-2.5 py-1.5 rounded-lg bg-white/[0.02] hover:bg-white/[0.04] border-white/[0.04]"
              )}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!st.selesai && completedSubtasks + 1 === totalSubtasks) {
                    triggerConfettiBurst(e.currentTarget);
                  }
                  onToggleSubtask?.(taskId, st.id);
                }}
                aria-label={st.selesai ? "Tandai sub-tugas belum selesai" : "Tandai sub-tugas selesai"}
                className={cn(
                  "inline-flex items-center justify-center shrink-0 cursor-pointer focus:outline-none active:scale-[0.86] transition-transform",
                  isMobile ? "min-h-[36px] min-w-[36px] -ml-1" : "w-6 h-6 -ml-1"
                )}
              >
                <span
                  className={cn(
                    "rounded-full border flex items-center justify-center transition-colors",
                    isMobile ? "w-5 h-5 border-2" : "w-4 h-4",
                    st.selesai
                      ? "bg-[#8FB88F] border-[#8FB88F] text-[#0A0A0A]"
                      : "border-[var(--glass-border)] bg-transparent"
                  )}
                >
                  {st.selesai && (
                    <Check
                      className={cn(
                        "stroke-[3]",
                        isMobile ? "w-3.5 h-3.5" : "w-2.5 h-2.5"
                      )}
                    />
                  )}
                </span>
              </button>

              {hasChildren ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleParentExpand(st.id);
                  }}
                  aria-expanded={isParentExpanded}
                  className="flex-1 min-w-0 flex items-center justify-between gap-2 text-left cursor-pointer focus:outline-none py-0.5"
                >
                  <span
                    className={cn(
                      "text-xs leading-snug break-words flex-1 select-none transition-colors",
                      st.selesai
                        ? "line-through text-[var(--text-muted)]"
                        : isMobile
                        ? "text-[var(--text-primary)] font-medium"
                        : "text-[var(--text-primary)]"
                    )}
                  >
                    {st.judul}
                  </span>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/[0.06] text-[10px] font-medium text-[var(--text-secondary)] shrink-0 tabular-nums">
                    <span>{completedChildren}/{activeChildren.length}</span>
                    <ChevronDown
                      className={cn(
                        "w-3 h-3 transition-transform duration-150",
                        isParentExpanded && "rotate-180"
                      )}
                    />
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!st.selesai && completedSubtasks + 1 === totalSubtasks) {
                      triggerConfettiBurst(e.currentTarget);
                    }
                    onToggleSubtask?.(taskId, st.id);
                  }}
                  className="flex-1 min-w-0 text-left cursor-pointer focus:outline-none py-0.5"
                >
                  <span
                    className={cn(
                      "text-xs leading-snug break-words block select-none transition-colors",
                      st.selesai
                        ? "line-through text-[var(--text-muted)]"
                        : isMobile
                        ? "text-[var(--text-primary)] font-medium"
                        : "text-[var(--text-primary)]"
                    )}
                  >
                    {st.judul}
                  </span>
                </button>
              )}
            </div>

            {/* Lv.2 Lazy-Mounted Children Panel (Only mounts when expanded) */}
            {hasChildren && isParentExpanded && (
              <div className="border-l-2 border-[var(--theme-accent,#D97706)]/35 pl-2.5 ml-3 space-y-1 py-0.5">
                {visibleChildren.map((ch, cIdx) => (
                  <button
                    key={ch.id || cIdx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSubtask?.(taskId, st.id, ch.id);
                    }}
                    className={cn(
                      "w-full flex items-center gap-2 rounded-lg text-left transition-colors cursor-pointer active:scale-[0.98]",
                      isMobile
                        ? "min-h-[42px] px-2.5 py-1.5 bg-[var(--glass-bg)]/70 border border-[var(--glass-border)]"
                        : "px-2 py-1 bg-white/[0.015] hover:bg-white/[0.04]"
                    )}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 transition-colors"
                      style={{
                        borderColor: ch.selesai ? "#8FB88F" : "var(--glass-border)",
                        backgroundColor: ch.selesai ? "#8FB88F" : "transparent",
                      }}
                    >
                      {ch.selesai && <Check className="w-2.5 h-2.5 text-[#0A0A0A] stroke-[3]" />}
                    </span>
                    <span
                      className={cn(
                        "text-[11px] leading-snug break-words flex-1 select-none",
                        ch.selesai
                          ? "line-through text-[var(--text-muted)]"
                          : "text-[var(--text-secondary)]"
                      )}
                    >
                      {ch.judul}
                    </span>
                  </button>
                ))}

                {activeChildren.length > SUBTASK_PREVIEW_LIMIT && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleChildAll(st.id);
                    }}
                    className={cn(
                      "w-full text-[11px] font-medium text-[var(--theme-accent,#D97706)] hover:underline text-left px-2 cursor-pointer",
                      isMobile ? "min-h-[38px]" : "py-1"
                    )}
                  >
                    {showAllChildren
                      ? "Ringkas langkah kecil"
                      : `Lihat ${hiddenChildrenCount} langkah kecil lainnya (${activeChildren.length} total)`}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}

      {subtasks.length > SUBTASK_PREVIEW_LIMIT && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setShowAllParents((prev) => !prev);
          }}
          className={cn(
            "w-full rounded-lg border border-dashed border-[var(--glass-border)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.04] transition-colors cursor-pointer",
            isMobile ? "min-h-[44px] px-3" : "py-1.5 px-2.5"
          )}
        >
          {showAllParents
            ? "Ringkas daftar sub-tugas"
            : `Tampilkan ${hiddenParentCount} sub-tugas lainnya (${subtasks.length} total)`}
        </button>
      )}
    </div>
  );
}

function formatCollabTimeAgo(iso) {
  if (!iso) return "";
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return "baru saja";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} jam lalu`;
  return formatTanggal(iso);
}

const TaskCard = memo(function TaskCard({
  task,
  kategori,
  onToggleSelesai,
  onTogglePrioritas,
  onToggleSubtask,
  onEdit,
  onDelete,
  onShare,
  onLeave,
  index = 0,
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isSubtasksExpanded, setIsSubtasksExpanded] = useState(false);
  const isDesktop = useDesktopMotion();
  const tasksCtx = useTasks();
  const handleToggleSubtask = onToggleSubtask || tasksCtx?.toggleSubtask;
  const handleShareTask = onShare || tasksCtx?.openShareTask;
  const handleLeaveTask = onLeave || tasksCtx?.leaveSharedTask;

  const resolvedKategori = kategori || task.sharedCategory || null;
  const isCollaboratorRole = task.accessRole === "editor";
  const collaborators = Array.isArray(task.collaborators) ? task.collaborators : [];
  const memberAvatars = [
    ...(task.ownerInfo ? [task.ownerInfo] : []),
    ...collaborators,
  ].filter((m, idx, arr) => m?.id && arr.findIndex((x) => x.id === m.id) === idx);
  const lastEditedText =
    task.isShared && task.lastEditedByName
      ? `Diubah oleh ${task.lastEditedByName}${task.updatedAt ? ` · ${formatCollabTimeAgo(task.updatedAt)}` : ""}`
      : "";

  const subtasks = getActiveSubtasks(task.subtasks);
  const totalSubtasks = subtasks.length;
  const completedSubtasks = subtasks.filter((st) => st.selesai).length;
  const hasSubtasks = totalSubtasks > 0;
  const subtaskPercent = hasSubtasks ? Math.round((completedSubtasks / totalSubtasks) * 100) : 0;

  const status = hitungStatusDeadline(task);
  const sisaWaktu = hitungSisaWaktu(task.deadline);

  // Status-based container styling (theme specular glassmorphism with solid frosted base)
  let containerStyles = "border-[var(--glass-border,rgba(255,255,255,0.08))] bg-[var(--glass-bg,rgba(22,17,14,0.55))] hover:border-[var(--glass-border-hover,rgba(255,255,255,0.2))]";
  if (task.selesai) {
    containerStyles = "border-[#8FB88F]/30 bg-[var(--glass-bg,rgba(22,17,14,0.55))] hover:border-[#8FB88F]/40";
  } else if (status === "terlewat") {
    containerStyles = "border-[#E88B8B]/30 bg-[var(--glass-bg,rgba(22,17,14,0.55))] hover:border-[#E88B8B]/50";
  } else if (status === "hari-ini") {
    containerStyles = "border-[var(--theme-accent,#D97706)]/30 bg-[var(--glass-bg,rgba(22,17,14,0.55))] hover:border-[var(--theme-accent,#D97706)]/50";
  }

  return (
    <DesktopCardHover roundedClass="rounded-xl">
      <div
        className={cn(
          "group relative h-full rounded-xl glass-card transition-colors duration-200 overflow-hidden",
          containerStyles
        )}
      >
      {/* Subtle Ambient Accent Gradient (Desktop only, SielloMita Standard) */}
      {isDesktop && (
        <div
          className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-br from-[var(--theme-glow-subtle,transparent)] via-transparent to-transparent opacity-30"
          aria-hidden="true"
        />
      )}
      {/* ============================================================ */}
      {/* MOBILE COMPACT ACCORDION VIEW (< 640px)                      */}
      {/* ============================================================ */}
      <div className="flex sm:hidden flex-col p-2.5">
        {/* Header Baris Utama (Collapsed View) */}
        <div className="flex items-center justify-between gap-2.5">
          {/* 1. Checkbox Bulat Selesai (Tap Target >= 44px) */}
          <button
            type="button"
            onClick={() => onToggleSelesai(task.id)}
            aria-label={task.selesai ? "Tandai belum selesai" : "Tandai selesai"}
            className="min-h-[44px] min-w-[44px] -ml-1 inline-flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--text-primary)] rounded-full active:scale-[0.86] transition-transform duration-100"
          >
            <span
              className={cn(
                "w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors duration-200",
                task.selesai
                  ? "bg-[#8FB88F] border-[#8FB88F] text-[#0A0A0A]"
                  : "border-[var(--glass-border)] hover:border-[var(--text-primary)] bg-[var(--glass-bg)]"
              )}
            >
              {task.selesai && (
                <Check className="w-3.5 h-3.5 stroke-[3]" />
              )}
            </span>
          </button>

          {/* 2. Kolom Tengah: Judul Tugas & Sub-info inline */}
          <div
            onClick={() => setIsExpanded((prev) => !prev)}
            className="flex-1 min-w-0 pr-1 cursor-pointer select-none"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setIsExpanded((prev) => !prev);
              }
            }}
            aria-expanded={isExpanded}
            aria-label={`Lihat detail tugas ${task.judul}`}
          >
            <h3
              className={cn(
                "text-[13px] font-medium truncate transition-colors duration-200 leading-snug",
                task.selesai
                  ? "text-[var(--text-muted)] line-through decoration-[var(--text-muted)]"
                  : "text-[var(--text-primary)]"
              )}
              title={task.judul}
            >
              {task.judul}
              {Boolean(task.pending) && (
                <span
                  className="ml-1.5 inline-block w-2 h-2 rounded-full bg-amber-500/80 shrink-0 align-middle"
                  title="Perubahan lokal belum tersimpan ke server"
                  aria-label="Pending sinkronisasi"
                />
              )}
            </h3>

            <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] mt-0.5 truncate">
              {resolvedKategori ? (
                <span
                  className="inline-flex items-center gap-1 font-medium shrink-0"
                  style={{ color: resolvedKategori.warna }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: resolvedKategori.warna }}
                  />
                  <span className="truncate max-w-[85px]">{resolvedKategori.nama}</span>
                </span>
              ) : (
                <span className="text-[var(--text-muted)] shrink-0">Umum</span>
              )}

              {task.isShared && (
                <>
                  <span className="text-[var(--text-muted)] shrink-0">·</span>
                  <span className="inline-flex items-center gap-1 font-medium text-[10px] px-1.5 py-0.5 rounded-md bg-[var(--theme-glow-subtle)] text-[var(--theme-accent,#D97706)] shrink-0">
                    <UsersThree weight="fill" className="w-3 h-3" />
                    <span>{memberAvatars.length || 2}</span>
                  </span>
                </>
              )}

              <span className="text-[var(--text-muted)] shrink-0">·</span>

              {/* Deadline / Status inline */}
              {!task.selesai && status === "terlewat" ? (
                <span suppressHydrationWarning={true} className="text-[#E88B8B] font-semibold shrink-0">
                  Terlewat ({sisaWaktu})
                </span>
              ) : !task.selesai && status === "hari-ini" ? (
                <span suppressHydrationWarning={true} className="text-[var(--theme-accent,#D97706)] font-semibold shrink-0">
                  Hari Ini ({sisaWaktu})
                </span>
              ) : task.selesai ? (
                <span className="text-[#8FB88F] font-medium shrink-0 inline-flex items-center gap-1">
                  <span>Selesai</span>
                </span>
              ) : task.deadline ? (
                <span suppressHydrationWarning={true} className="text-[var(--text-secondary)] truncate">
                  {formatTanggal(task.deadline).split(",")[1] || formatTanggal(task.deadline)}
                </span>
              ) : (
                <span className="text-[var(--text-muted)] shrink-0">Tanpa deadline</span>
              )}

              {/* Subtasks mini badge on mobile */}
              {hasSubtasks && (
                <>
                  <span className="text-[var(--text-muted)] shrink-0">·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--theme-accent,#D97706)]/15 text-[var(--theme-accent,#D97706)] shrink-0">
                    <Check className="w-2.5 h-2.5" />
                    <span>{completedSubtasks}/{totalSubtasks}</span>
                  </span>
                </>
              )}
            </div>
          </div>

          {/* 3. Aksi Kanan: Star & Chevron Accordion (Tap Target >= 44px) */}
          <div className="flex items-center -mr-1 shrink-0">
            {/* Star Button */}
            <button
              type="button"
              onClick={() => onTogglePrioritas(task.id)}
              aria-label={task.prioritas ? "Hapus tanda penting" : "Tandai sebagai penting"}
              title={task.prioritas ? "Tugas penting" : "Tandai penting"}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[#F59E0B] transition-colors focus-visible:outline-none cursor-pointer active:scale-[0.84] transition-transform duration-100"
            >
              <Star
                className={cn(
                  "w-4 h-4 transition-colors duration-200",
                  task.prioritas && "text-[#F59E0B] fill-[#F59E0B]"
                )}
              />
            </button>

            {/* Chevron Accordion Button */}
            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              aria-expanded={isExpanded}
              aria-label={isExpanded ? "Tutup detail tugas" : "Lihat selengkapnya"}
              title={isExpanded ? "Tutup detail" : "Lihat selengkapnya"}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors focus-visible:outline-none cursor-pointer"
            >
              <ChevronDown
                className={cn(
                  "w-4 h-4 transition-transform duration-200",
                  isExpanded && "rotate-180"
                )}
              />
            </button>
          </div>
        </div>

        {/* Expanded Content Section (Zero-Framer Motion on mobile) */}
        {isExpanded && (
          <div className="overflow-hidden">
            <div className="pt-2.5 mt-2 border-t border-[var(--glass-border)] space-y-2.5 text-xs">
              {/* Judul Lengkap */}
              <div className="space-y-0.5">
                <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                  Judul Tugas:
                </span>
                <p className="text-xs font-semibold text-[var(--text-primary)] leading-snug break-words">
                  {task.judul}
                </p>
              </div>

              {/* Deskripsi Catatan (jika ada) */}
              {task.deskripsi && (
                <div className="space-y-0.5">
                  <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                    Catatan:
                  </span>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed break-words bg-[var(--glass-bg)] p-2 rounded-lg border border-[var(--glass-border)]">
                    {task.deskripsi}
                  </p>
                </div>
              )}

              {/* Info Tenggat Waktu Lengkap */}
              <div className="flex items-center gap-1.5 text-[var(--text-secondary)] text-xs pt-0.5">
                <Calendar className="w-3.5 h-3.5 text-[var(--theme-accent,#D97706)] shrink-0" />
                <span className="text-[11px]">
                  {task.deadline ? (
                    <>
                      <span className="text-[var(--text-muted)]">Tenggat: </span>
                      <span suppressHydrationWarning={true} className="font-medium text-[var(--text-primary)]">
                        {formatTanggal(task.deadline)}
                      </span>
                    </>
                  ) : (
                    <span className="text-[var(--text-muted)]">Tanpa batas waktu</span>
                  )}
                </span>
              </div>

              {/* Sub-Tugas Section Mobile */}
              {hasSubtasks && (
                <div className="space-y-2 pt-1 border-t border-[var(--glass-border)]">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-semibold inline-flex items-center gap-1.5">
                      <span>Sub-Tugas ({completedSubtasks}/{totalSubtasks})</span>
                    </span>
                    <span className="text-[11px] font-medium text-[var(--theme-accent,#D97706)]">
                      {subtaskPercent}%
                    </span>
                  </div>

                  {/* Mini Progress Bar Line (GPU scaleX) */}
                  <div className="w-full h-1 rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full w-full origin-left bg-[var(--theme-accent,#D97706)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] rounded-full will-change-transform"
                      style={{ transform: `scaleX(${subtaskPercent / 100})` }}
                    />
                  </div>

                  {/* List of 2-level subtasks (Progressive 8-item window + lazy Lv.2) */}
                  <SubtaskTreeList
                    subtasks={subtasks}
                    totalSubtasks={totalSubtasks}
                    completedSubtasks={completedSubtasks}
                    taskId={task.id}
                    onToggleSubtask={handleToggleSubtask}
                    isMobile={true}
                  />
                </div>
              )}

              {/* Info Kolaborasi & Pengubah Terakhir (Mobile) */}
              {task.isShared && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-[var(--text-secondary)]">
                  <span>
                    {isCollaboratorRole && task.ownerInfo?.name
                      ? `Pemilik: ${task.ownerInfo.name}`
                      : `Kolaborasi (${memberAvatars.length} anggota)`}
                  </span>
                  {lastEditedText && (
                    <span suppressHydrationWarning={true} className="text-[var(--text-muted)]">
                      {lastEditedText}
                    </span>
                  )}
                </div>
              )}

              {/* Tombol Aksi: Bagikan, Ubah & Hapus/Keluar (Tap Target >= 44px) */}
              <div className="grid grid-cols-3 gap-2 pt-1.5">
                <button
                  type="button"
                  onClick={() => handleShareTask?.(task)}
                  aria-label={`Kelola kolaborasi ${task.judul}`}
                  className="min-h-[44px] px-2.5 py-2 rounded-xl bg-[var(--theme-glow-subtle)] hover:bg-[var(--glass-bg-hover)] border border-[var(--glass-border)] text-[var(--theme-accent,#D97706)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.97] cursor-pointer"
                >
                  <UsersThree weight="duotone" className="w-3.5 h-3.5" />
                  <span>{task.isShared ? "Anggota" : "Bagikan"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onEdit(task)}
                  aria-label={`Ubah tugas ${task.judul}`}
                  className="min-h-[44px] px-2.5 py-2 rounded-xl bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] border border-[var(--glass-border)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.97] cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                  <span>Ubah</span>
                </button>

                {isCollaboratorRole ? (
                  <button
                    type="button"
                    onClick={() => handleLeaveTask?.(task.id)}
                    aria-label={`Keluar dari tugas ${task.judul}`}
                    className="min-h-[44px] px-2.5 py-2 rounded-xl bg-[#E88B8B]/10 hover:bg-[#E88B8B]/20 border border-[#E88B8B]/20 hover:border-[#E88B8B]/40 text-[#E88B8B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.97] cursor-pointer"
                  >
                    <SignOut className="w-3.5 h-3.5" />
                    <span>Keluar</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onDelete(task)}
                    aria-label={`Hapus tugas ${task.judul}`}
                    className="min-h-[44px] px-2.5 py-2 rounded-xl bg-[#E88B8B]/10 hover:bg-[#E88B8B]/20 border border-[#E88B8B]/20 hover:border-[#E88B8B]/40 text-[#E88B8B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.97] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ============================================================ */}
      {/* DESKTOP FULL VIEW (>= 640px)                                 */}
      {/* Tampilan SAMA PERSIS seperti semula (box glassmorphism)      */}
      {/* ============================================================ */}
      <div className="hidden sm:flex sm:flex-col justify-between gap-3 p-5">
        {/* Header Row: Checkbox, Judul (line-clamp-2), Star */}
        <div className="flex items-start gap-2.5">
          {/* 1. Checkbox Bulat Selesai */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.82 }}
            whileHover={{ scale: 1.08 }}
            transition={{ type: "spring", stiffness: 450, damping: 22 }}
            onClick={(e) => {
              if (!task.selesai) {
                triggerConfettiBurst(e.currentTarget);
              }
              onToggleSelesai(task.id);
            }}
            aria-label={task.selesai ? "Tandai belum selesai" : "Tandai selesai"}
            className="min-h-[44px] min-w-[44px] -ml-2.5 -mt-2.5 inline-flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--text-primary)] rounded-full"
          >
            <span
              className={cn(
                "w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors duration-200",
                task.selesai
                  ? "bg-[#8FB88F] border-[#8FB88F] text-[#0A0A0A]"
                  : "border-[var(--glass-border)] hover:border-[var(--text-primary)] bg-[var(--glass-bg)]"
              )}
            >
              {task.selesai && (
                <motion.div
                  initial={{ scale: 0, rotate: -45 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: "spring", stiffness: 500, damping: 25 }}
                >
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                </motion.div>
              )}
            </span>
          </motion.button>

          {/* 2. Judul Tugas (line-clamp-2) */}
          <div className="relative pt-0.5 min-w-0 flex-1">
            <h3
              className={cn(
                "text-sm font-semibold line-clamp-2 break-words leading-snug transition-colors duration-200",
                task.selesai
                  ? "text-[var(--text-muted)] line-through decoration-[var(--text-muted)]"
                  : "text-[var(--text-primary)]"
              )}
              title={task.judul}
            >
              {task.judul}
              {Boolean(task.pending) && (
                <span
                  className="ml-1.5 inline-block w-2 h-2 rounded-full bg-amber-500/80 shrink-0 align-middle"
                  title="Perubahan lokal belum tersimpan ke server"
                  aria-label="Pending sinkronisasi"
                />
              )}
            </h3>
          </div>

          {/* 3. Star Prioritas Button */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.84 }}
            whileHover={{ scale: 1.12 }}
            transition={{ type: "spring", stiffness: 400, damping: 20 }}
            onClick={(e) => {
              if (!task.prioritas) {
                triggerStarBurst(e.currentTarget);
              }
              onTogglePrioritas(task.id);
            }}
            aria-label={task.prioritas ? "Hapus tanda penting" : "Tandai sebagai penting"}
            title={task.prioritas ? "Tugas penting (klik untuk batalkan)" : "Tandai sebagai penting"}
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 inline-flex items-center justify-center shrink-0 rounded-lg text-[var(--text-muted)] hover:text-[#F59E0B] hover:bg-[var(--glass-bg-hover)] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] cursor-pointer"
          >
            <motion.div
              animate={task.prioritas ? { scale: [0.8, 1.25, 1], rotate: [0, 15, 0] } : { scale: 1, rotate: 0 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
            >
              <Star
                className={cn(
                  "w-4 h-4 transition-colors duration-200",
                  task.prioritas && "text-[#F59E0B] fill-[#F59E0B]"
                )}
              />
            </motion.div>
          </motion.button>
        </div>

        {/* Deskripsi Tugas (Indentasi sejajar judul) */}
        {task.deskripsi && (
          <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed pl-8 -mt-1">
            {task.deskripsi}
          </p>
        )}

        {/* Desktop Subtasks Section */}
        {hasSubtasks && (
          <div className="pl-8 pt-0.5 space-y-1.5">
            {/* Trigger Button: Mini Progress Badge with Accordion Toggle */}
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setIsSubtasksExpanded((prev) => !prev)}
                className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] border border-[var(--glass-border)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all cursor-pointer group"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--theme-accent,#D97706)]" />
                <span>
                  Sub-tugas: <strong className="text-[var(--text-primary)]">{completedSubtasks}/{totalSubtasks}</strong> ({subtaskPercent}%)
                </span>
                <ChevronDown
                  className={cn(
                    "w-3.5 h-3.5 transition-transform duration-200 text-[var(--text-muted)] group-hover:text-[var(--text-primary)]",
                    isSubtasksExpanded && "rotate-180"
                  )}
                />
              </button>

              {/* Mini Progress Bar Track (GPU scaleX) */}
              <div className="w-24 sm:w-32 h-1.5 rounded-full bg-white/[0.08] overflow-hidden shrink-0">
                <div
                  className="h-full w-full origin-left bg-[var(--theme-accent,#D97706)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] rounded-full will-change-transform"
                  style={{ transform: `scaleX(${subtaskPercent / 100})` }}
                />
              </div>
            </div>

            {/* Expandable Subtask Checklist (Zero heavy layout animation on long lists) */}
            {isSubtasksExpanded && (
              <SubtaskTreeList
                subtasks={subtasks}
                totalSubtasks={totalSubtasks}
                completedSubtasks={completedSubtasks}
                taskId={task.id}
                onToggleSubtask={handleToggleSubtask}
                isMobile={false}
              />
            )}
          </div>
        )}

        {/* Desktop Metadata Kolaborasi & Pengubah Terakhir */}
        {task.isShared && (
          <div className="pl-8 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex -space-x-1.5 shrink-0">
                {memberAvatars.slice(0, 3).map((m) => (
                  <span
                    key={m.id}
                    title={m.name}
                    className="w-5 h-5 rounded-full bg-[var(--theme-glow-subtle)] border border-[var(--theme-nav-bg,#121110)] flex items-center justify-center text-[9px] font-bold text-[var(--theme-accent,#D97706)] overflow-hidden"
                  >
                    {m.image ? (
                      <img src={m.image} alt={m.name} className="w-full h-full object-cover" />
                    ) : (
                      (m.name || "U").slice(0, 1).toUpperCase()
                    )}
                  </span>
                ))}
                {memberAvatars.length > 3 && (
                  <span className="w-5 h-5 rounded-full bg-[var(--glass-bg)] border border-[var(--glass-border)] flex items-center justify-center text-[9px] font-semibold text-[var(--text-secondary)]">
                    +{memberAvatars.length - 3}
                  </span>
                )}
              </div>
              <span className="text-[var(--text-secondary)] truncate">
                {isCollaboratorRole && task.ownerInfo?.name
                  ? `Milik ${task.ownerInfo.name}`
                  : `Kolaborasi (${memberAvatars.length})`}
              </span>
            </div>
            {lastEditedText && (
              <span suppressHydrationWarning={true} className="text-[var(--text-muted)] truncate">
                {lastEditedText}
              </span>
            )}
          </div>
        )}

        {/* Footer Metadata & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[var(--glass-border)] text-xs">
          {/* Left: Kategori & Status Pills */}
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {resolvedKategori ? (
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border border-[var(--glass-border)] whitespace-nowrap"
                style={{
                  backgroundColor: `${resolvedKategori.warna}20`,
                  color: resolvedKategori.warna,
                }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: resolvedKategori.warna }}
                />
                {resolvedKategori.nama}
              </span>
            ) : (
              <span className="text-[var(--text-muted)] text-[11px]">Tanpa Kategori</span>
            )}

            {/* Status Pills: Terlewat / Hari Ini / Selesai */}
            {!task.selesai && status === "terlewat" && (
              <span suppressHydrationWarning={true} className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E88B8B]/15 text-[#E88B8B] border border-[#E88B8B]/30 whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E88B8B] animate-pulse" />
                Terlewat ({sisaWaktu})
              </span>
            )}

            {!task.selesai && status === "hari-ini" && (
              <span suppressHydrationWarning={true} className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--theme-accent,#D97706)]/15 text-[var(--theme-accent,#D97706)] border border-[var(--theme-accent,#D97706)]/30 whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--theme-accent,#D97706)] animate-pulse" />
                Hari Ini ({sisaWaktu})
              </span>
            )}

            {task.selesai && (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#8FB88F]/15 text-[#8FB88F] border border-[#8FB88F]/30 whitespace-nowrap">
                <Check className="w-3 h-3" />
                Selesai
              </span>
            )}
          </div>

          {/* Right: Actions (Bagikan, Edit, Trash/Leave) & Tanggal */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => handleShareTask?.(task)}
              aria-label={`Kelola kolaborasi ${task.judul}`}
              title={task.isShared ? "Kelola anggota kolaborasi" : "Bagikan tugas ke teman"}
              className={cn(
                "min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent,#D97706)] cursor-pointer",
                task.isShared
                  ? "text-[var(--theme-accent,#D97706)] bg-[var(--theme-glow-subtle)] hover:bg-[var(--glass-bg-hover)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)]"
              )}
            >
              <UsersThree weight={task.isShared ? "fill" : "regular"} className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onEdit(task)}
              aria-label={`Ubah tugas ${task.judul}`}
              title="Ubah tugas"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--text-primary)] cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>

            {isCollaboratorRole ? (
              <button
                type="button"
                onClick={() => handleLeaveTask?.(task.id)}
                aria-label={`Keluar dari tugas ${task.judul}`}
                title="Keluar dari tugas kolaborasi"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[#E88B8B] hover:bg-[#E88B8B]/10 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E88B8B] cursor-pointer"
              >
                <SignOut className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onDelete(task)}
                aria-label={`Hapus tugas ${task.judul}`}
                title="Hapus tugas"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[#E88B8B] hover:bg-[#E88B8B]/10 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E88B8B] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}

            <div className="flex items-center gap-1.5 text-[var(--text-secondary)] text-[11px] pl-1">
              {task.deadline ? (
                <span
                  suppressHydrationWarning={true}
                  className={cn(
                    "inline-flex items-center gap-1",
                    status === "terlewat" && "text-[#E88B8B] font-medium",
                    status === "hari-ini" && "text-[var(--theme-accent,#D97706)] font-medium"
                  )}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  {formatTanggal(task.deadline)}
                </span>
              ) : (
                <span className="text-[var(--text-muted)]">Tanpa batas waktu</span>
              )}
            </div>
          </div>
        </div>
      </div>
      </div>
    </DesktopCardHover>
  );
});

export default TaskCard;
