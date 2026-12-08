'use client';

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { Bell, ArrowRight, Check, X } from "lucide-react";
import { UsersThree } from "@phosphor-icons/react";
import NotifItem from "./NotifItem";
import { getKategoriById } from "@/lib/utils";

export default function NotifDropdown({
  overdueTasks = [],
  todayTasks = [],
  upcomingTasks = [],
  categories = [],
  onMarkDone,
  collabNotifications = { incomingInvites: [], incomingJoinRequests: [] },
  onRespondCollabInvite,
  onRespondJoinRequest,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [busyCollabKey, setBusyCollabKey] = useState(null);
  const dropdownRef = useRef(null);

  const incomingInvites = collabNotifications?.incomingInvites || [];
  const incomingJoinRequests = collabNotifications?.incomingJoinRequests || [];
  const collabCount = incomingInvites.length + incomingJoinRequests.length;
  const totalNotif = overdueTasks.length + todayTasks.length + collabCount;

  async function handleInviteAction(id, decision) {
    if (!onRespondCollabInvite) return;
    setBusyCollabKey(`inv_${id}`);
    try {
      await onRespondCollabInvite(id, decision);
    } finally {
      setBusyCollabKey(null);
    }
  }

  async function handleJoinAction(id, decision) {
    if (!onRespondJoinRequest) return;
    setBusyCollabKey(`req_${id}`);
    try {
      await onRespondJoinRequest(id, decision);
    } finally {
      setBusyCollabKey(null);
    }
  }

  // Close when clicking outside or pressing Escape
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.stopPropagation();
        event.stopImmediatePropagation?.();
        setIsOpen(false);
        const triggerBtn = dropdownRef.current?.querySelector('button');
        triggerBtn?.focus();
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Pemberitahuan notifikasi"
        aria-expanded={isOpen}
        className="relative min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-[#FAFAFA] hover:bg-[#1A1A1A] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAFAFA]"
      >
        <Bell className="w-5 h-5" />
        {totalNotif > 0 && (
          <span className="absolute top-2 right-2 flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold rounded-full bg-[#E88B8B] text-[#0A0A0A] animate-pulse">
            {totalNotif > 99 ? "99+" : totalNotif}
          </span>
        )}
      </button>

      {/* Dropdown Panel */}
      {isOpen && (
        <div className="fixed inset-x-4 top-[calc(4.5rem+env(safe-area-inset-top,0px))] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96 rounded-2xl glass-dropdown z-50 overflow-hidden flex flex-col max-h-[480px] animate-in fade-in slide-in-from-top-1 duration-150">
          {/* Header */}
          <div className="p-4 border-b border-white/[0.08] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="font-heading text-sm font-bold text-[#FAFAFA]">
                Pusat Notifikasi
              </h3>
              {totalNotif > 0 && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#E88B8B]/20 text-[#E88B8B] font-semibold border border-[#E88B8B]/30">
                  {totalNotif} Perhatian
                </span>
              )}
            </div>
          </div>

          {/* List Content */}
          <div className="overflow-y-auto p-3 space-y-4 flex-1">
            {/* Persetujuan Kolaborasi (Terima / Tolak) */}
            {collabCount > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold text-[var(--theme-accent,#D97706)] uppercase tracking-wider flex items-center gap-1.5">
                  <UsersThree weight="fill" className="w-3.5 h-3.5" />
                  Kolaborasi Menunggu ({collabCount})
                </p>
                <div className="space-y-2">
                  {incomingInvites.map((inv) => (
                    <div
                      key={`dd-inv-${inv.id}`}
                      className="p-2.5 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] space-y-2"
                    >
                      <p className="text-xs font-semibold text-[var(--text-primary)] leading-snug">
                        {inv.actorName} mengundang Anda ke &ldquo;{inv.taskTitle}&rdquo;
                      </p>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyCollabKey === `inv_${inv.id}`}
                          onClick={() => handleInviteAction(inv.id, "accept")}
                          className="min-h-[34px] flex-1 px-2.5 rounded-lg bg-[var(--theme-accent)] text-[var(--theme-fab-text,#0A0A0A)] text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          Terima
                        </button>
                        <button
                          type="button"
                          disabled={busyCollabKey === `inv_${inv.id}`}
                          onClick={() => handleInviteAction(inv.id, "decline")}
                          className="min-h-[34px] flex-1 px-2.5 rounded-lg bg-[var(--glass-bg)] border border-[var(--glass-border)] text-[var(--text-secondary)] text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                          Tolak
                        </button>
                      </div>
                    </div>
                  ))}
                  {incomingJoinRequests.map((req) => (
                    <div
                      key={`dd-req-${req.id}`}
                      className="p-2.5 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] space-y-2"
                    >
                      <p className="text-xs font-semibold text-[var(--text-primary)] leading-snug">
                        {req.actorName} minta gabung ke &ldquo;{req.taskTitle}&rdquo;
                      </p>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyCollabKey === `req_${req.id}`}
                          onClick={() => handleJoinAction(req.id, "accept")}
                          className="min-h-[34px] flex-1 px-2.5 rounded-lg bg-[var(--theme-accent)] text-[var(--theme-fab-text,#0A0A0A)] text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          Terima
                        </button>
                        <button
                          type="button"
                          disabled={busyCollabKey === `req_${req.id}`}
                          onClick={() => handleJoinAction(req.id, "decline")}
                          className="min-h-[34px] flex-1 px-2.5 rounded-lg bg-[var(--glass-bg)] border border-[var(--glass-border)] text-[var(--text-secondary)] text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                          Tolak
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Terlewat */}
            {overdueTasks.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold text-[#E88B8B] uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E88B8B]" />
                  Tenggat Terlewat ({overdueTasks.length})
                </p>
                <div className="space-y-1.5">
                  {overdueTasks.map((task) => (
                    <NotifItem
                      key={task.id}
                      task={task}
                      type="terlewat"
                      kategori={getKategoriById(categories, task.kategoriId)}
                      onMarkDone={onMarkDone}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Hari Ini */}
            {todayTasks.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold text-[var(--theme-accent,#D97706)] uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--theme-accent,#D97706)]" />
                  Jatuh Tempo Hari Ini ({todayTasks.length})
                </p>
                <div className="space-y-1.5">
                  {todayTasks.map((task) => (
                    <NotifItem
                      key={task.id}
                      task={task}
                      type="hari-ini"
                      kategori={getKategoriById(categories, task.kategoriId)}
                      onMarkDone={onMarkDone}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Mendatang */}
            {upcomingTasks.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold text-[#A1A1AA] uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#A1A1AA]" />
                  Mendatang
                </p>
                <div className="space-y-1.5">
                  {upcomingTasks.slice(0, 3).map((task) => (
                    <NotifItem
                      key={task.id}
                      task={task}
                      type="akan-datang"
                      kategori={getKategoriById(categories, task.kategoriId)}
                      onMarkDone={onMarkDone}
                    />
                  ))}
                </div>
              </div>
            )}

            {totalNotif === 0 && upcomingTasks.length === 0 && (
              <div className="py-8 text-center space-y-1">
                <p className="text-xs text-[#FAFAFA] font-medium">Semua tugas beres!</p>
                <p className="text-[11px] text-[#71717A]">
                  Tidak ada tenggat waktu mendesak saat ini.
                </p>
              </div>
            )}
          </div>

          {/* Footer Link */}
          <div className="p-3 border-t border-white/[0.08] bg-white/[0.02]">
            <Link
              href="/notifikasi"
              prefetch={true}
              onClick={() => setIsOpen(false)}
              className="flex items-center justify-center gap-1.5 w-full py-2 text-xs font-semibold text-[#FAFAFA] hover:text-[#E4E4E7] transition-colors"
            >
              Lihat Semua Notifikasi
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
