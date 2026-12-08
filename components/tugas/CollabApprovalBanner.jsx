'use client';

import { useState } from "react";
import { UsersThree, Check, X, ShieldCheck } from "@phosphor-icons/react";
import { useTasks } from "@/lib/task-context";
import { cn } from "@/lib/utils";

export default function CollabApprovalBanner({ className }) {
  const {
    collabNotifications,
    respondCollabInvite,
    respondJoinRequest,
  } = useTasks();

  const [busyKey, setBusyKey] = useState(null);

  const incomingInvites = collabNotifications?.incomingInvites || [];
  const incomingJoinRequests = collabNotifications?.incomingJoinRequests || [];
  const totalPending = incomingInvites.length + incomingJoinRequests.length;

  if (totalPending === 0) return null;

  async function handleInviteDecision(id, decision) {
    setBusyKey(`inv_${id}`);
    try {
      await respondCollabInvite(id, decision);
    } finally {
      setBusyKey(null);
    }
  }

  async function handleJoinDecision(id, decision) {
    setBusyKey(`req_${id}`);
    try {
      await respondJoinRequest(id, decision);
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <section
      aria-label="Notifikasi persetujuan kolaborasi"
      className={cn(
        "rounded-2xl glass-card border border-[var(--theme-accent,#D97706)]/35 p-4 sm:p-5 space-y-3",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[var(--theme-glow-subtle)] border border-[var(--glass-border)] flex items-center justify-center text-[var(--theme-accent)] shrink-0">
            <UsersThree weight="fill" className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
              Konfirmasi Kolaborasi ({totalPending})
            </h2>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Terima atau tolak undangan dan permintaan gabung sebelum akses dibuka.
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        {incomingInvites.map((inv) => (
          <div
            key={`inv-${inv.id}`}
            className="p-3 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-semibold text-[var(--text-primary)] break-words">
                Undangan dari {inv.actorName} untuk tugas &ldquo;{inv.taskTitle}&rdquo;
              </p>
              <p className="text-[11px] text-[var(--text-muted)] truncate">
                {inv.actorEmail}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={busyKey === `inv_${inv.id}`}
                onClick={() => handleInviteDecision(inv.id, "accept")}
                className="min-h-[44px] sm:min-h-[38px] flex-1 sm:flex-initial px-4 rounded-xl bg-[var(--theme-accent)] text-[var(--theme-fab-text,#0A0A0A)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.97]"
              >
                <Check weight="bold" className="w-3.5 h-3.5" />
                <span>Terima</span>
              </button>
              <button
                type="button"
                disabled={busyKey === `inv_${inv.id}`}
                onClick={() => handleInviteDecision(inv.id, "decline")}
                className="min-h-[44px] sm:min-h-[38px] flex-1 sm:flex-initial px-3.5 rounded-xl bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] border border-[var(--glass-border)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.97]"
              >
                <X className="w-3.5 h-3.5" />
                <span>Tolak</span>
              </button>
            </div>
          </div>
        ))}

        {incomingJoinRequests.map((req) => (
          <div
            key={`req-${req.id}`}
            className="p-3 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <p className="text-xs font-semibold text-[var(--text-primary)] break-words">
                  {req.actorName} meminta gabung ke &ldquo;{req.taskTitle}&rdquo;
                </p>
                {req.actorVerified && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
                    <ShieldCheck weight="fill" className="w-3 h-3" />
                    Terverifikasi
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[var(--text-muted)] truncate">
                {req.actorEmail} · Masuk via Link Undangan
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={busyKey === `req_${req.id}`}
                onClick={() => handleJoinDecision(req.id, "accept")}
                className="min-h-[44px] sm:min-h-[38px] flex-1 sm:flex-initial px-4 rounded-xl bg-[var(--theme-accent)] text-[var(--theme-fab-text,#0A0A0A)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.97]"
              >
                <Check weight="bold" className="w-3.5 h-3.5" />
                <span>Terima</span>
              </button>
              <button
                type="button"
                disabled={busyKey === `req_${req.id}`}
                onClick={() => handleJoinDecision(req.id, "decline")}
                className="min-h-[44px] sm:min-h-[38px] flex-1 sm:flex-initial px-3.5 rounded-xl bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] border border-[var(--glass-border)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.97]"
              >
                <X className="w-3.5 h-3.5" />
                <span>Tolak</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
