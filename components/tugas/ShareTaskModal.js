'use client';

import { useState, useEffect, useCallback } from "react";
import {
  UsersThree,
  LinkSimple,
  Copy,
  Check,
  EnvelopeSimple,
  ArrowsClockwise,
  Prohibit,
  SignOut,
  UserMinus,
  CrownSimple,
  ShieldCheck,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { AnimatePresence, motion } from "framer-motion";
import Button from "@/components/ui/Button";
import { useTasks } from "@/lib/task-context";
import { toast } from "@/lib/use-toast";
import { cn, lockBodyScroll, unlockBodyScroll } from "@/lib/utils";
import { broadcastInboxPing, broadcastTaskSync } from "@/lib/realtime/collab-channel";

function getInitials(name, email) {
  const source = (name || email || "U").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default function ShareTaskModal({ isOpen, onClose, task }) {
  const {
    user,
    refreshTasksSilent,
    refreshCollabNotifications,
    respondJoinRequest,
    leaveSharedTask,
  } = useTasks();

  const [state, setState] = useState("idle"); // idle | loading | error
  const [errorMsg, setErrorMsg] = useState("");
  const [details, setDetails] = useState(null);
  const [emailInput, setEmailInput] = useState("");
  const [inviteSubmitting, setInviteSubmitting] = useState(false);
  const [linkBusy, setLinkBusy] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [mobileTab, setMobileTab] = useState("invite"); // invite | members | requests
  const [busyActionId, setBusyActionId] = useState(null);

  const taskId = task?.id;
  const isOwner = details ? Boolean(details.isOwner) : task?.accessRole !== "editor";

  const loadDetails = useCallback(async () => {
    if (!taskId) return;
    setState("loading");
    setErrorMsg("");
    try {
      const res = await fetch(`/api/tasks/collaborators?taskId=${taskId}`);
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(data?.error || "Gagal memuat data kolaborasi.");
        setState("error");
        return;
      }
      setDetails(data);
      setState("idle");
    } catch {
      setErrorMsg("Terjadi kendala jaringan saat memuat data kolaborasi.");
      setState("error");
    }
  }, [taskId]);

  useEffect(() => {
    if (isOpen && taskId) {
      setEmailInput("");
      setCopiedLink(false);
      setMobileTab("invite");
      loadDetails();
    }
  }, [isOpen, taskId, loadDetails]);

  useEffect(() => {
    if (!isOpen) return;
    lockBodyScroll();
    const handleKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("keydown", handleKey);
      unlockBodyScroll();
    };
  }, [isOpen, onClose]);

  const activeShareUrl =
    details?.activeShareLink?.token && typeof window !== "undefined"
      ? `${window.location.origin}/invite/${details.activeShareLink.token}`
      : "";

  async function handleInviteEmail(e) {
    e.preventDefault();
    const trimmed = emailInput.trim();
    if (!trimmed) return;

    setInviteSubmitting(true);
    try {
      const res = await fetch("/api/tasks/collaborators", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId, email: trimmed }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error || "Gagal mengirim undangan.");
        return;
      }

      setEmailInput("");
      setDetails((prev) => ({ ...(prev || {}), ...data }));
      if (data?.targetInboxUserId) {
        broadcastInboxPing(data.targetInboxUserId).catch(() => {});
      }
      toast.success(data?.message || "Undangan kolaborasi dikirim.");
    } catch {
      toast.error("Gagal menghubungi server saat mengirim undangan.");
    } finally {
      setInviteSubmitting(false);
    }
  }

  async function handleCreateOrCopyLink(forceReset = false) {
    setLinkBusy(true);
    try {
      let urlToCopy = activeShareUrl;
      if (!urlToCopy || forceReset) {
        const res = await fetch("/api/tasks/invites", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: forceReset ? "reset_link" : "create_link",
            taskId,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.shareLink?.token) {
          toast.error(data?.error || "Gagal membuat link undangan.");
          return;
        }
        urlToCopy =
          typeof window !== "undefined"
            ? `${window.location.origin}/invite/${data.shareLink.token}`
            : data.shareLink.token;
        await loadDetails();
        if (forceReset) {
          await refreshTasksSilent();
          toast.success("Link undangan baru berhasil dibuat.");
        }
      }

      if (urlToCopy && typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(urlToCopy);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2200);
        if (!forceReset) {
          toast.success("Link undangan disalin ke clipboard.");
        }
      }
    } catch {
      toast.error("Gagal menyalin link undangan.");
    } finally {
      setLinkBusy(false);
    }
  }

  async function handleRevokeLink() {
    setLinkBusy(true);
    try {
      const res = await fetch(`/api/tasks/invites?taskId=${taskId}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error || "Gagal mencabut link undangan.");
        return;
      }
      await loadDetails();
      await refreshTasksSilent();
      toast.info("Link undangan aktif telah dicabut.");
    } catch {
      toast.error("Gagal mencabut link undangan.");
    } finally {
      setLinkBusy(false);
    }
  }

  async function handleRemoveMember(targetUserId, memberName) {
    setBusyActionId(targetUserId);
    try {
      const res = await fetch(
        `/api/tasks/collaborators?taskId=${taskId}&userId=${encodeURIComponent(targetUserId)}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error || "Gagal mengeluarkan anggota.");
        return;
      }
      if (data?.oldCollabChannelKey) {
        broadcastTaskSync({
          collabChannelKey: data.oldCollabChannelKey,
          taskId,
          actorId: user?.id,
          actorName: user?.name || "Pemilik",
          kind: "updated",
        }).catch(() => {});
      }
      await loadDetails();
      await refreshTasksSilent();
      toast.info(`${memberName || "Anggota"} dikeluarkan dari tugas.`);
    } catch {
      toast.error("Gagal mengeluarkan anggota.");
    } finally {
      setBusyActionId(null);
    }
  }

  async function handleJoinDecision(inviteId, decision) {
    setBusyActionId(`req_${inviteId}`);
    try {
      const res = await respondJoinRequest(inviteId, decision);
      if (res.ok) {
        await loadDetails();
        await refreshCollabNotifications();
      }
    } finally {
      setBusyActionId(null);
    }
  }

  async function handleLeaveTask() {
    setBusyActionId("leave_self");
    try {
      await leaveSharedTask(taskId);
      onClose();
    } finally {
      setBusyActionId(null);
    }
  }

  const collaborators = details?.collaborators || [];
  const pendingEmails = details?.pendingEmailInvites || [];
  const pendingRequests = details?.pendingJoinRequests || [];
  const ownerRow = details?.owner || null;
  const totalMembers = (ownerRow ? 1 : 0) + collaborators.length;

  const inviteSection = (
    <div className="space-y-5">
      {isOwner ? (
        <>
          {/* Invite by Email */}
          <form onSubmit={handleInviteEmail} className="space-y-2.5">
            <label
              htmlFor="collab-invite-email"
              className="block font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]"
            >
              Undang via Email (Google / Email)
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <EnvelopeSimple
                  weight="regular"
                  className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <input
                  id="collab-invite-email"
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="teman@gmail.com"
                  className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] focus:border-[var(--theme-accent)] focus:outline-none text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors"
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                isLoading={inviteSubmitting}
                disabled={!emailInput.trim()}
                className="min-h-[44px] px-4 shrink-0 font-semibold"
              >
                Undang
              </Button>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
              Penerima akan mendapat notifikasi dan wajib menekan Terima sebelum bisa mengakses tugas.
            </p>
          </form>

          {/* Shareable Link (7 Hari, Request-to-Join) */}
          <div className="space-y-2.5 pt-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                Link Undangan (7 Hari)
              </span>
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-[var(--theme-glow-subtle)] text-[var(--theme-accent)]">
                Perlu Persetujuan Owner
              </span>
            </div>

            {activeShareUrl ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] flex items-center gap-2">
                    <LinkSimple className="w-4 h-4 text-[var(--theme-accent)] shrink-0" />
                    <span className="text-xs font-mono text-[var(--text-secondary)] truncate select-all">
                      {activeShareUrl}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="primary"
                    disabled={linkBusy}
                    onClick={() => handleCreateOrCopyLink(false)}
                    className="min-h-[44px] min-w-[44px] px-3.5 shrink-0 font-semibold"
                  >
                    {copiedLink ? <Check weight="bold" className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span className="ml-1.5">{copiedLink ? "Disalin" : "Salin"}</span>
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={linkBusy}
                    onClick={() => handleCreateOrCopyLink(true)}
                    className="min-h-[44px] px-3 rounded-xl bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] border border-[var(--glass-border)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer active:scale-[0.97]"
                  >
                    <ArrowsClockwise className="w-3.5 h-3.5" />
                    <span>Reset Link Baru</span>
                  </button>
                  <button
                    type="button"
                    disabled={linkBusy}
                    onClick={handleRevokeLink}
                    className="min-h-[44px] px-3 rounded-xl bg-[var(--glass-bg)] hover:bg-rose-500/10 border border-[var(--glass-border)] hover:border-rose-500/30 text-xs font-medium text-[var(--text-secondary)] hover:text-rose-400 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer active:scale-[0.97]"
                  >
                    <Prohibit className="w-3.5 h-3.5" />
                    <span>Cabut Link</span>
                  </button>
                </div>
              </div>
            ) : (
              <Button
                type="button"
                variant="secondary"
                isLoading={linkBusy}
                onClick={() => handleCreateOrCopyLink(false)}
                className="w-full min-h-[44px] font-semibold"
              >
                <LinkSimple className="w-4 h-4 mr-2" />
                Buat &amp; Salin Link Undangan
              </Button>
            )}
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] space-y-1.5">
            <p className="text-xs font-semibold text-[var(--text-primary)]">
              Peran Anda: Editor Kolaborasi
            </p>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Anda dapat mengedit catatan, deadline, dan mencentang seluruh sub-tugas secara real-time. Pengelolaan link undangan dan penghapusan tugas hanya dimiliki oleh pembuat tugas.
            </p>
          </div>
          <button
            type="button"
            disabled={busyActionId === "leave_self"}
            onClick={handleLeaveTask}
            className="w-full min-h-[44px] px-4 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-xs font-semibold text-rose-400 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.97]"
          >
            <SignOut className="w-4 h-4" />
            <span>Keluar dari Tugas Ini</span>
          </button>
        </div>
      )}
    </div>
  );

  const requestsSection = (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
          Menunggu Persetujuan ({pendingRequests.length})
        </span>
      </div>
      {pendingRequests.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)] py-2">
          Belum ada permintaan gabung dari link undangan.
        </p>
      ) : (
        <div className="space-y-1.5">
          {pendingRequests.map((req) => (
            <div
              key={req.id}
              className="p-2.5 rounded-xl bg-[var(--theme-glow-subtle)] border border-[var(--glass-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {req.actorName}
                  </p>
                  {req.actorVerified && (
                    <ShieldCheck
                      weight="fill"
                      className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                      title="Akun terverifikasi"
                    />
                  )}
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] truncate">
                  {req.actorEmail}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={busyActionId === `req_${req.id}`}
                  onClick={() => handleJoinDecision(req.id, "accept")}
                  className="min-h-[44px] sm:min-h-[34px] flex-1 sm:flex-initial px-3 rounded-lg bg-[var(--theme-accent)] text-[var(--theme-fab-text,#0A0A0A)] text-xs font-semibold cursor-pointer active:scale-[0.97]"
                >
                  Terima
                </button>
                <button
                  type="button"
                  disabled={busyActionId === `req_${req.id}`}
                  onClick={() => handleJoinDecision(req.id, "decline")}
                  className="min-h-[44px] sm:min-h-[34px] flex-1 sm:flex-initial px-3 rounded-lg bg-[var(--glass-bg)] border border-[var(--glass-border)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer active:scale-[0.97]"
                >
                  Tolak
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const membersSection = (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
          Anggota Aktif ({totalMembers}/15)
        </span>
      </div>

      {/* Flat rows without nested cards (SielloMita Anti-Nesting Law) */}
      <div className="space-y-1">
        {ownerRow && (
          <div className="px-2.5 py-2 rounded-xl hover:bg-[var(--glass-bg-hover)] flex items-center justify-between gap-2.5 transition-colors">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-[var(--theme-glow-subtle)] border border-[var(--glass-border)] flex items-center justify-center text-xs font-bold text-[var(--theme-accent)] shrink-0 overflow-hidden">
                {ownerRow.image ? (
                  <img src={ownerRow.image} alt={ownerRow.name} className="w-full h-full object-cover" />
                ) : (
                  getInitials(ownerRow.name, ownerRow.email)
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                  {ownerRow.name} {ownerRow.id === user?.id ? "(Anda)" : ""}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] truncate">{ownerRow.email}</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[var(--theme-glow-subtle)] text-[var(--theme-accent)] shrink-0">
              <CrownSimple weight="fill" className="w-3 h-3" />
              Pemilik
            </span>
          </div>
        )}

        {collaborators.map((member) => (
          <div
            key={member.id}
            className="px-2.5 py-2 rounded-xl hover:bg-[var(--glass-bg-hover)] flex items-center justify-between gap-2.5 transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-[var(--glass-bg)] border border-[var(--glass-border)] flex items-center justify-center text-xs font-bold text-[var(--text-primary)] shrink-0 overflow-hidden">
                {member.image ? (
                  <img src={member.image} alt={member.name} className="w-full h-full object-cover" />
                ) : (
                  getInitials(member.name, member.email)
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {member.name} {member.id === user?.id ? "(Anda)" : ""}
                  </p>
                  {member.emailVerified && (
                    <ShieldCheck weight="fill" className="w-3 h-3 text-emerald-400 shrink-0" />
                  )}
                </div>
                <p className="text-[11px] text-[var(--text-muted)] truncate">{member.email}</p>
              </div>
            </div>

            {isOwner ? (
              <button
                type="button"
                disabled={busyActionId === member.id}
                onClick={() => handleRemoveMember(member.id, member.name)}
                aria-label={`Keluarkan ${member.name}`}
                className="min-h-[44px] sm:min-h-[34px] px-2.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-rose-400 hover:bg-rose-500/10 inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
              >
                <UserMinus className="w-3.5 h-3.5" />
                <span>Keluarkan</span>
              </button>
            ) : (
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-[var(--glass-bg)] border border-[var(--glass-border)] text-[var(--text-secondary)] shrink-0">
                Editor
              </span>
            )}
          </div>
        ))}

        {collaborators.length === 0 && (
          <p className="text-xs text-[var(--text-muted)] px-2.5 py-2">
            Belum ada kolaborator aktif. Undang teman lewat email atau link di samping.
          </p>
        )}
      </div>

      {isOwner && pendingEmails.length > 0 && (
        <div className="pt-2 space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            Undangan Email Menunggu Konfirmasi ({pendingEmails.length})
          </span>
          {pendingEmails.map((inv) => (
            <div
              key={inv.id}
              className="px-2.5 py-1.5 rounded-lg bg-[var(--glass-bg)] flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]"
            >
              <span className="truncate">{inv.email}</span>
              <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                Pending
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <AnimatePresence>
      {isOpen && task && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-task-modal-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-[4px]"
            aria-hidden="true"
          />

          {/* Centered Desktop Modal / Mobile Bottom-Sheet Drawer */}
          <motion.div
            initial={{ opacity: 0, y: 32, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className={cn(
              "relative z-10 w-full sm:max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden",
              "rounded-t-2xl sm:rounded-2xl border border-[var(--glass-border)]",
              "bg-[var(--theme-nav-bg,rgba(16,12,10,0.95))] backdrop-blur-xl shadow-2xl"
            )}
          >
            {/* Mobile Drag Handle */}
            <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
              <span className="w-10 h-1 rounded-full bg-[var(--glass-border-hover,rgba(255,255,255,0.22))]" />
            </div>

            {/* Header */}
            <div className="px-5 py-4 border-b border-[var(--glass-border)] flex items-start justify-between gap-3 shrink-0">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[var(--theme-glow-subtle)] border border-[var(--glass-border)] flex items-center justify-center text-[var(--theme-accent)] shrink-0 mt-0.5">
                  <UsersThree weight="duotone" className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="share-task-modal-title"
                    className="font-heading text-base font-bold text-[var(--text-primary)] truncate"
                  >
                    Bagikan &amp; Kolaborasi Tugas
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                    {task.judul}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup modal kolaborasi"
                className="min-h-[44px] min-w-[44px] -mr-2 -mt-1 inline-flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]">
              {state === "loading" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 animate-pulse" aria-busy="true">
                  <div className="space-y-3">
                    <div className="h-11 rounded-xl bg-[var(--glass-bg)]" />
                    <div className="h-11 rounded-xl bg-[var(--glass-bg)]" />
                  </div>
                  <div className="space-y-2.5">
                    <div className="h-12 rounded-xl bg-[var(--glass-bg)]" />
                    <div className="h-12 rounded-xl bg-[var(--glass-bg)]" />
                  </div>
                </div>
              )}

              {state === "error" && (
                <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <WarningCircle weight="fill" className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-[var(--text-primary)] leading-relaxed">{errorMsg}</p>
                  </div>
                  <Button type="button" variant="secondary" onClick={loadDetails} className="min-h-[44px] shrink-0">
                    Coba Lagi
                  </Button>
                </div>
              )}

              {state === "idle" && (
                <>
                  {/* Mobile Segmented Tabs (<640px) */}
                  <div className="sm:hidden mb-4 p-1 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] grid grid-cols-3 gap-1">
                    {[
                      { id: "invite", label: isOwner ? "Undang" : "Peran" },
                      { id: "members", label: `Anggota (${totalMembers})` },
                      ...(isOwner ? [{ id: "requests", label: `Masuk (${pendingRequests.length})` }] : []),
                    ].map((tab) => {
                      const active = mobileTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setMobileTab(tab.id)}
                          className={cn(
                            "min-h-[44px] px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                            active
                              ? "bg-[var(--theme-accent)] text-[var(--theme-fab-text,#0A0A0A)]"
                              : "text-[var(--text-secondary)]"
                          )}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Mobile Active Tab Content */}
                  <div className="sm:hidden space-y-5">
                    {mobileTab === "invite" && inviteSection}
                    {mobileTab === "members" && membersSection}
                    {mobileTab === "requests" && isOwner && requestsSection}
                  </div>

                  {/* Desktop 2-Column Layout */}
                  <div className="hidden sm:grid sm:grid-cols-2 gap-6">
                    <div className="space-y-5">{inviteSection}</div>
                    <div className="space-y-5 sm:pl-6 sm:border-l sm:border-[var(--glass-border)]">
                      {isOwner && pendingRequests.length > 0 && requestsSection}
                      {membersSection}
                    </div>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
