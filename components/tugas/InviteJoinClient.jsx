'use client';

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { UsersThree, CheckCircle, WarningCircle, Clock, ArrowRight } from "@phosphor-icons/react";
import Button from "@/components/ui/Button";
import WebViewBanner from "@/components/auth/WebViewBanner";
import { broadcastInboxPing } from "@/lib/realtime/collab-channel";

export default function InviteJoinClient({ token, currentUser }) {
  const [viewState, setViewState] = useState("loading"); // loading | ready | submitting | pending | already_member | error
  const [preview, setPreview] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  const loadPreview = useCallback(async () => {
    setViewState("loading");
    setErrorMsg("");
    try {
      const res = await fetch(`/api/tasks/invites?token=${encodeURIComponent(token)}`);
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || "Link undangan tidak valid atau telah kedaluwarsa.");
        setViewState("error");
        return;
      }
      setPreview(data);
      if (data.alreadyMember) {
        setViewState("already_member");
      } else {
        setViewState("ready");
      }
    } catch {
      setErrorMsg("Gagal memuat informasi undangan. Periksa koneksi internet Anda.");
      setViewState("error");
    }
  }, [token]);

  useEffect(() => {
    loadPreview();
  }, [loadPreview]);

  async function handleRequestJoin() {
    setViewState("submitting");
    setErrorMsg("");
    try {
      const res = await fetch("/api/tasks/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "request_join", token }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || "Gagal mengirim permintaan bergabung.");
        setViewState("error");
        return;
      }

      if (data.status === "already_member") {
        setViewState("already_member");
        return;
      }

      if (data.ownerId) {
        broadcastInboxPing(data.ownerId).catch(() => {});
      }

      setInfoMsg(
        data.message ||
          "Permintaan bergabung terkirim. Pemilik tugas perlu menyetujuinya terlebih dahulu."
      );
      setViewState("pending");
    } catch {
      setErrorMsg("Terjadi kendala jaringan saat mengirim permintaan bergabung.");
      setViewState("error");
    }
  }

  return (
    <div className="min-h-[100dvh] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md rounded-2xl glass-card p-6 sm:p-7 space-y-6 border border-[var(--glass-border)]">
        {/* Header Identity */}
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[var(--theme-glow-subtle)] border border-[var(--glass-border)] flex items-center justify-center text-[var(--theme-accent)] shrink-0">
            <UsersThree weight="duotone" className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="font-mono text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
              Undangan Kolaborasi
            </p>
            <h1 className="font-heading text-lg font-bold text-[var(--text-primary)] truncate">
              Gabung ke Tugas Kelompok
            </h1>
          </div>
        </div>

        {/* Account Badge */}
        <div className="px-3.5 py-2.5 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-[var(--text-muted)]">Masuk sebagai</p>
            <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
              {currentUser?.name || "Pengguna"} ({currentUser?.email})
            </p>
          </div>
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[var(--theme-glow-subtle)] text-[var(--theme-accent)] shrink-0">
            Terhubung
          </span>
        </div>

        <WebViewBanner />

        {/* State Rendering */}
        {viewState === "loading" && (
          <div className="space-y-3 animate-pulse" aria-busy="true">
            <div className="h-16 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)]" />
            <div className="h-11 rounded-xl bg-[var(--glass-bg)]" />
          </div>
        )}

        {viewState === "error" && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-start gap-3">
              <WarningCircle weight="fill" className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Undangan Tidak Tersedia
                </p>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {errorMsg}
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <Button type="button" variant="secondary" onClick={loadPreview} className="w-full min-h-[44px]">
                Coba Lagi
              </Button>
              <Link
                href="/tugas/kolaborasi"
                className="w-full min-h-[44px] inline-flex items-center justify-center rounded-xl px-4 text-sm font-semibold bg-[var(--theme-accent)] text-[var(--theme-fab-text,#0A0A0A)] transition-transform active:scale-[0.97]"
              >
                Ke Halaman Kolaborasi
              </Link>
            </div>
          </div>
        )}

        {(viewState === "ready" || viewState === "submitting") && preview && (
          <div className="space-y-5">
            <div className="p-4 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] space-y-2">
              <p className="text-[11px] font-medium text-[var(--text-muted)]">
                Tugas yang dibagikan
              </p>
              <p className="text-base font-bold text-[var(--text-primary)] leading-snug break-words">
                {preview.taskTitle}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Pemilik tugas: <strong className="text-[var(--text-primary)]">{preview.ownerName}</strong>
              </p>
            </div>

            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Demi keamanan akun dan data kelompok, pemilik tugas akan menerima notifikasi persetujuan untuk menerima atau menolak permintaan gabung Anda.
            </p>

            <Button
              type="button"
              variant="primary"
              isLoading={viewState === "submitting"}
              onClick={handleRequestJoin}
              className="w-full min-h-[44px] font-semibold"
            >
              Ajukan Gabung ke Tugas
            </Button>
          </div>
        )}

        {viewState === "pending" && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[var(--theme-glow-subtle)] border border-[var(--glass-border)] flex items-start gap-3">
              <Clock weight="duotone" className="w-5 h-5 text-[var(--theme-accent)] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Menunggu Persetujuan Pemilik
                </p>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {infoMsg}
                </p>
              </div>
            </div>
            <Link
              href="/tugas/kolaborasi"
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold bg-[var(--theme-accent)] text-[var(--theme-fab-text,#0A0A0A)] transition-transform active:scale-[0.97]"
            >
              <span>Buka Tab Kolaborasi</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}

        {viewState === "already_member" && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-start gap-3">
              <CheckCircle weight="fill" className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Anda Sudah Tergabung
                </p>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Anda sudah memiliki akses kolaborasi untuk tugas{" "}
                  <strong className="text-[var(--text-primary)]">{preview?.taskTitle}</strong>.
                </p>
              </div>
            </div>
            <Link
              href={`/tugas/kolaborasi${preview?.taskId ? `?highlight=${preview.taskId}` : ""}`}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold bg-[var(--theme-accent)] text-[var(--theme-fab-text,#0A0A0A)] transition-transform active:scale-[0.97]"
            >
              <span>Lihat Tugas Kolaborasi</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
