'use client';

import { useState } from "react";
import { Plus, Trash2, Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "@/lib/use-toast";
import { OFFLINE_SYNC_ENABLED } from "@/lib/local/feature-flag";
import {
  MAX_SUBTASKS_COUNT,
  MAX_CHILD_SUBTASKS_COUNT,
  MAX_TOTAL_SUBTASKS_ITEMS,
  MAX_SUBTASK_JUDUL_LENGTH,
  generateSubtaskId,
  getActiveSubtasks,
  countActiveSubtasksTree,
  parseSubtaskLines,
  reconcileTaskCompletion,
} from "@/lib/sync/subtasks";

export default function SubtaskEditorSection({
  subtasks = [],
  onChange,
  showCheckboxes = false,
  onCloseMobileSection = null,
}) {
  const [newParentJudul, setNewParentJudul] = useState("");
  const [expandedParentIds, setExpandedParentIds] = useState(() => new Set());
  const [childDrafts, setChildDrafts] = useState({});

  const activeParents = getActiveSubtasks(subtasks);
  const counts = countActiveSubtasksTree(subtasks);

  const isParentLimitReached = counts.parentCount >= MAX_SUBTASKS_COUNT;
  const isTotalLimitReached = counts.totalCount >= MAX_TOTAL_SUBTASKS_ITEMS;
  const canAddParent = !isParentLimitReached && !isTotalLimitReached;

  const completedParentsCount = activeParents.filter((st) => st.selesai).length;

  function toggleExpandParent(parentId) {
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

  function handleAddParent() {
    const trimmed = newParentJudul.trim();
    if (!trimmed || !canAddParent) return;

    const newItem = {
      id: generateSubtaskId(),
      judul: trimmed.slice(0, MAX_SUBTASK_JUDUL_LENGTH),
      selesai: false,
    };

    onChange((prev) => {
      const next = [...prev, newItem];
      return showCheckboxes ? reconcileTaskCompletion(next).subtasks : next;
    });
    setNewParentJudul("");
  }

  function handlePasteParents(e) {
    const pastedText = e.clipboardData?.getData("text");
    if (!pastedText || (!pastedText.includes("\n") && !pastedText.includes("\r"))) {
      return;
    }

    e.preventDefault();
    const { items, truncatedCount } = parseSubtaskLines(
      pastedText,
      counts.parentCount,
      counts.totalCount,
      MAX_SUBTASKS_COUNT
    );

    if (items.length === 0) {
      toast.error(
        isTotalLimitReached
          ? `Batas total ${MAX_TOTAL_SUBTASKS_ITEMS} langkah per tugas telah tercapai.`
          : `Batas maksimal ${MAX_SUBTASKS_COUNT} sub-tugas utama telah tercapai.`
      );
      return;
    }

    onChange((prev) => {
      const next = [...prev, ...items];
      return showCheckboxes ? reconcileTaskCompletion(next).subtasks : next;
    });
    setNewParentJudul("");

    if (truncatedCount > 0) {
      toast.info(`${items.length} sub-tugas ditambahkan (${truncatedCount} baris dilewati karena batas kuota).`);
    } else if (items.length > 1) {
      toast.success(`${items.length} sub-tugas berhasil ditambahkan.`);
    }
  }

  function handleRemoveParent(parentId) {
    onChange((prev) => {
      const next = OFFLINE_SYNC_ENABLED
        ? prev.map((st) => (st.id === parentId ? { ...st, deleted: true } : st))
        : prev.filter((st) => st.id !== parentId);
      return showCheckboxes ? reconcileTaskCompletion(next).subtasks : next;
    });
  }

  function handleToggleParent(parentId) {
    onChange((prev) =>
      reconcileTaskCompletion(prev, { manualToggleParentId: parentId }).subtasks
    );
  }

  function handleAddChild(parentId) {
    const draft = (childDrafts[parentId] || "").trim();
    if (!draft || isTotalLimitReached) return;

    const targetParent = activeParents.find((st) => st.id === parentId);
    const activeChildren = getActiveSubtasks(targetParent?.subtasks);
    if (activeChildren.length >= MAX_CHILD_SUBTASKS_COUNT) return;

    const newChild = {
      id: generateSubtaskId(),
      judul: draft.slice(0, MAX_SUBTASK_JUDUL_LENGTH),
      selesai: false,
    };

    onChange((prev) => {
      const next = prev.map((st) => {
        if (st.id !== parentId) return st;
        const prevChildren = Array.isArray(st.subtasks) ? st.subtasks : [];
        return { ...st, subtasks: [...prevChildren, newChild] };
      });
      return showCheckboxes ? reconcileTaskCompletion(next).subtasks : next;
    });

    setChildDrafts((prev) => ({ ...prev, [parentId]: "" }));
  }

  function handlePasteChildren(e, parentId) {
    const pastedText = e.clipboardData?.getData("text");
    if (!pastedText || (!pastedText.includes("\n") && !pastedText.includes("\r"))) {
      return;
    }

    e.preventDefault();
    const targetParent = activeParents.find((st) => st.id === parentId);
    const activeChildren = getActiveSubtasks(targetParent?.subtasks);

    const { items, truncatedCount } = parseSubtaskLines(
      pastedText,
      activeChildren.length,
      counts.totalCount,
      MAX_CHILD_SUBTASKS_COUNT
    );

    if (items.length === 0) {
      toast.error(
        isTotalLimitReached
          ? `Batas total ${MAX_TOTAL_SUBTASKS_ITEMS} langkah per tugas telah tercapai.`
          : `Batas maksimal ${MAX_CHILD_SUBTASKS_COUNT} sub-tugas kecil di langkah ini telah tercapai.`
      );
      return;
    }

    onChange((prev) => {
      const next = prev.map((st) => {
        if (st.id !== parentId) return st;
        const prevChildren = Array.isArray(st.subtasks) ? st.subtasks : [];
        return { ...st, subtasks: [...prevChildren, ...items] };
      });
      return showCheckboxes ? reconcileTaskCompletion(next).subtasks : next;
    });

    setChildDrafts((prev) => ({ ...prev, [parentId]: "" }));

    if (truncatedCount > 0) {
      toast.info(`${items.length} langkah kecil ditambahkan (${truncatedCount} baris dilewati karena batas kuota).`);
    } else if (items.length > 1) {
      toast.success(`${items.length} langkah kecil berhasil ditambahkan.`);
    }
  }

  function handleRemoveChild(parentId, childId) {
    onChange((prev) => {
      const next = prev.map((st) => {
        if (st.id !== parentId) return st;
        const prevChildren = Array.isArray(st.subtasks) ? st.subtasks : [];
        const nextChildren = OFFLINE_SYNC_ENABLED
          ? prevChildren.map((ch) => (ch.id === childId ? { ...ch, deleted: true } : ch))
          : prevChildren.filter((ch) => ch.id !== childId);
        return { ...st, subtasks: nextChildren };
      });
      return showCheckboxes ? reconcileTaskCompletion(next).subtasks : next;
    });
  }

  function handleToggleChild(parentId, childId) {
    onChange((prev) => {
      const next = prev.map((st) => {
        if (st.id !== parentId) return st;
        const prevChildren = Array.isArray(st.subtasks) ? st.subtasks : [];
        return {
          ...st,
          subtasks: prevChildren.map((ch) =>
            ch.id === childId ? { ...ch, selesai: !ch.selesai } : ch
          ),
        };
      });
      return reconcileTaskCompletion(next).subtasks;
    });
  }

  return (
    <div className="space-y-2.5">
      {/* Header Label & Counters */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-semibold uppercase tracking-wider text-zinc-300 inline-flex items-center gap-1.5">
          <span>Sub-Tugas (Langkah Kecil)</span>
          {activeParents.length > 0 && (
            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-white/[0.08] text-[var(--theme-accent,#D97706)] tabular-nums">
              {showCheckboxes
                ? `${completedParentsCount}/${activeParents.length} selesai`
                : `${counts.parentCount}/${MAX_SUBTASKS_COUNT}`}
            </span>
          )}
        </label>

        <div className="flex items-center gap-2">
          <span
            className={cn(
              "text-[11px] tabular-nums",
              isTotalLimitReached ? "text-[#E88B8B] font-medium" : "text-zinc-400"
            )}
          >
            Total {counts.totalCount}/{MAX_TOTAL_SUBTASKS_ITEMS}
          </span>
          {onCloseMobileSection && (
            <button
              type="button"
              onClick={onCloseMobileSection}
              className="text-[11px] text-zinc-400 hover:text-white lg:hidden cursor-pointer"
            >
              Tutup
            </button>
          )}
        </div>
      </div>

      {/* Quick Input Bar Lv.1 (Single & Multi-Line Paste) */}
      <div className="flex items-center gap-2">
        <input
          type="text"
          placeholder={
            isTotalLimitReached
              ? `Batas total ${MAX_TOTAL_SUBTASKS_ITEMS} langkah tercapai`
              : isParentLimitReached
              ? `Maksimal ${MAX_SUBTASKS_COUNT} sub-tugas utama tercapai`
              : "Tambah sub-tugas... (Enter atau tempel banyak baris)"
          }
          value={newParentJudul}
          onChange={(e) => setNewParentJudul(e.target.value)}
          onPaste={handlePasteParents}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleAddParent();
            }
          }}
          disabled={!canAddParent}
          maxLength={MAX_SUBTASK_JUDUL_LENGTH}
          className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] hover:border-white/[0.16] focus:border-[#FAFAFA] focus:outline-none focus:ring-1 focus:ring-white/20 text-sm text-[#FAFAFA] placeholder:text-zinc-400 transition-all duration-200 disabled:opacity-50"
        />
        <button
          type="button"
          onClick={handleAddParent}
          disabled={!newParentJudul.trim() || !canAddParent}
          aria-label="Tambah sub-tugas"
          className="min-h-[44px] px-3.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] text-[#FAFAFA] border border-white/[0.1] text-xs font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0 active:scale-[0.97]"
        >
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">Tambah</span>
        </button>
      </div>

      {/* Limit Alert */}
      {(isParentLimitReached || isTotalLimitReached) && (
        <p className="text-[11px] text-[#E88B8B]">
          {isTotalLimitReached
            ? `Kuota total ${MAX_TOTAL_SUBTASKS_ITEMS} langkah per tugas penuh. Hapus sebagian untuk menambah lagi.`
            : `Batas ${MAX_SUBTASKS_COUNT} sub-tugas utama tercapai. Anda masih bisa menambah sub-tugas kecil di dalam item yang ada (maks. ${MAX_TOTAL_SUBTASKS_ITEMS} total).`}
        </p>
      )}

      {/* Subtasks Accordion List (Lv.1 -> Lv.2) */}
      {activeParents.length > 0 && (
        <div className="space-y-1.5 max-h-64 sm:max-h-72 overflow-y-auto pr-1">
          {activeParents.map((st, idx) => {
            const activeChildren = getActiveSubtasks(st.subtasks);
            const completedChildren = activeChildren.filter((c) => c.selesai).length;
            const isExpanded = expandedParentIds.has(st.id);
            const isBranchFull = activeChildren.length >= MAX_CHILD_SUBTASKS_COUNT || isTotalLimitReached;
            const childDraft = Object.prototype.hasOwnProperty.call(childDrafts, st.id)
              ? childDrafts[st.id]
              : "";

            return (
              <div key={st.id || idx} className="space-y-1.5">
                {/* Lv.1 Row */}
                <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.06] text-xs text-zinc-200">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    {showCheckboxes ? (
                      <button
                        type="button"
                        onClick={() => handleToggleParent(st.id)}
                        aria-label={st.selesai ? "Tandai sub-tugas belum selesai" : "Tandai sub-tugas selesai"}
                        className="min-h-[32px] min-w-[32px] -ml-1 inline-flex items-center justify-center shrink-0 cursor-pointer focus:outline-none"
                      >
                        <span
                          className="w-4 h-4 rounded-md border flex items-center justify-center transition-colors"
                          style={{
                            borderColor: st.selesai ? "#8FB88F" : "rgba(255,255,255,0.3)",
                            backgroundColor: st.selesai ? "#8FB88F" : "transparent",
                          }}
                        >
                          {st.selesai && <Check className="w-3 h-3 text-[#0A0A0A] stroke-[3]" />}
                        </span>
                      </button>
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--theme-accent,#D97706)] shrink-0" />
                    )}

                    <button
                      type="button"
                      onClick={() => toggleExpandParent(st.id)}
                      className="min-w-0 flex-1 text-left py-1 cursor-pointer focus:outline-none"
                      aria-expanded={isExpanded}
                    >
                      <span
                        className={cn(
                          "block truncate",
                          showCheckboxes && st.selesai
                            ? "line-through text-zinc-400"
                            : "text-[#FAFAFA]"
                        )}
                        title={st.judul}
                      >
                        {st.judul}
                      </span>
                    </button>
                  </div>

                  {/* Right Controls: Nested Lv.2 Toggle & Delete */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleExpandParent(st.id)}
                      aria-expanded={isExpanded}
                      aria-label={`Kelola sub-tugas kecil untuk ${st.judul}`}
                      className={cn(
                        "min-h-[34px] px-2 rounded-md text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer tabular-nums",
                        isExpanded
                          ? "bg-white/[0.12] text-[#FAFAFA]"
                          : activeChildren.length > 0
                          ? "bg-[var(--theme-accent,#D97706)]/15 text-[var(--theme-accent,#D97706)] hover:bg-[var(--theme-accent,#D97706)]/25"
                          : "text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.06]"
                      )}
                    >
                      <span>
                        {activeChildren.length > 0
                          ? showCheckboxes
                            ? `${completedChildren}/${activeChildren.length}`
                            : `${activeChildren.length}`
                          : "+ Kecil"}
                      </span>
                      <ChevronDown
                        className={cn(
                          "w-3 h-3 transition-transform duration-150",
                          isExpanded && "rotate-180"
                        )}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRemoveParent(st.id)}
                      aria-label={`Hapus sub-tugas ${st.judul}`}
                      className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center text-zinc-400 hover:text-[#E88B8B] p-1 rounded-md transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Lv.2 Accordion Panel (Lazy Mounted Only When Expanded) */}
                {isExpanded && (
                  <div className="border-l-2 border-[var(--theme-accent,#D97706)]/40 pl-3 ml-2.5 py-1 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-zinc-400">
                      <span>Sub-tugas kecil ({activeChildren.length}/{MAX_CHILD_SUBTASKS_COUNT})</span>
                    </div>

                    {/* Quick Input Bar Lv.2 */}
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        placeholder={
                          isTotalLimitReached
                            ? `Batas total ${MAX_TOTAL_SUBTASKS_ITEMS} tercapai`
                            : activeChildren.length >= MAX_CHILD_SUBTASKS_COUNT
                            ? `Maks. ${MAX_CHILD_SUBTASKS_COUNT} langkah kecil`
                            : "Tambah sub-tugas kecil... (Enter / tempel baris)"
                        }
                        value={childDraft}
                        onChange={(e) =>
                          setChildDrafts((prev) => ({ ...prev, [st.id]: e.target.value }))
                        }
                        onPaste={(e) => handlePasteChildren(e, st.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddChild(st.id);
                          }
                        }}
                        disabled={isBranchFull}
                        maxLength={MAX_SUBTASK_JUDUL_LENGTH}
                        className="flex-1 min-h-[38px] px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.08] focus:border-[#FAFAFA] focus:outline-none text-xs text-[#FAFAFA] placeholder:text-zinc-400 transition-colors disabled:opacity-50"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddChild(st.id)}
                        disabled={!childDraft.trim() || isBranchFull}
                        aria-label={`Tambah sub-tugas kecil untuk ${st.judul}`}
                        className="min-h-[38px] px-2.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] text-[#FAFAFA] border border-white/[0.08] text-xs font-medium inline-flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Lv.2 Item List */}
                    {activeChildren.length > 0 && (
                      <div className="space-y-1 max-h-44 overflow-y-auto pr-1">
                        {activeChildren.map((ch, cIdx) => (
                          <div
                            key={ch.id || cIdx}
                            className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-md bg-white/[0.02] hover:bg-white/[0.04] text-xs text-zinc-200"
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              {showCheckboxes ? (
                                <button
                                  type="button"
                                  onClick={() => handleToggleChild(st.id, ch.id)}
                                  aria-label={ch.selesai ? "Tandai langkah kecil belum selesai" : "Tandai langkah kecil selesai"}
                                  className="min-h-[30px] min-w-[30px] -ml-1 inline-flex items-center justify-center shrink-0 cursor-pointer focus:outline-none"
                                >
                                  <span
                                    className="w-3.5 h-3.5 rounded border flex items-center justify-center transition-colors"
                                    style={{
                                      borderColor: ch.selesai ? "#8FB88F" : "rgba(255,255,255,0.3)",
                                      backgroundColor: ch.selesai ? "#8FB88F" : "transparent",
                                    }}
                                  >
                                    {ch.selesai && <Check className="w-2.5 h-2.5 text-[#0A0A0A] stroke-[3]" />}
                                  </span>
                                </button>
                              ) : (
                                <span className="w-1 h-1 rounded-full bg-zinc-400 shrink-0" />
                              )}
                              <span
                                className={cn(
                                  "truncate text-[11px]",
                                  showCheckboxes && ch.selesai
                                    ? "line-through text-zinc-400"
                                    : "text-zinc-200"
                                )}
                                title={ch.judul}
                              >
                                {ch.judul}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveChild(st.id, ch.id)}
                              aria-label={`Hapus sub-tugas kecil ${ch.judul}`}
                              className="min-h-[30px] min-w-[30px] inline-flex items-center justify-center text-zinc-400 hover:text-[#E88B8B] p-1 rounded transition-colors cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
