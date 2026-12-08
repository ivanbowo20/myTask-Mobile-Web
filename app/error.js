'use client';

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw, ArrowLeft } from "lucide-react";
import { isChunkLoadFailure, purgeSwCachesAndReload } from "@/lib/pwa-recovery";

export default function ErrorBoundary({ error, reset }) {
  const isChunkError = isChunkLoadFailure(error);
  const [isRecovering, setIsRecovering] = useState(false);
  const [secondaryTarget, setSecondaryTarget] = useState({
    href: "/dashboard",
    label: "Kembali ke Dashboard",
  });

  useEffect(() => {
    console.error("[APP ERROR BOUNDARY]:", error);

    if (typeof window !== "undefined") {
      const { pathname, search } = window.location;
      if (pathname.startsWith("/invite/")) {
        setSecondaryTarget({
          href: `/login?callbackUrl=${encodeURIComponent(pathname)}`,
          label: "Masuk Ulang ke Undangan",
        });
      } else if (pathname.startsWith("/login") || pathname.startsWith("/register")) {
        setSecondaryTarget({
          href: `${pathname}${search || ""}`,
          label: "Kembali ke Halaman Login",
        });
      }
    }
  }, [error]);

  const handleRetry = async () => {
    if (isRecovering) return;
    if (isChunkError && typeof window !== "undefined") {
      setIsRecovering(true);
      await purgeSwCachesAndReload({ bypassCooldown: true });
      return;
    }
    reset();
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-4 relative z-10">
      <div className="w-full max-w-md p-8 rounded-2xl bg-white/[0.04] border border-white/[0.08] backdrop-blur-[20px] shadow-[0_8px_32px_rgba(0,0,0,0.4)] text-center space-y-6">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400">
          <AlertTriangle className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-[#FAFAFA]">Terjadi Kendala Sistem</h1>
          <p className="text-sm text-[#A1A1AA] leading-relaxed">
            {isChunkError
              ? "Versi aplikasi baru terdeteksi atau cache browser perlu disegarkan. Ketuk tombol di bawah untuk membersihkan cache dan memuat aset terbaru."
              : "Aplikasi mengalami kendala yang tidak terduga saat memuat data. Silakan coba muat ulang atau kembali ke halaman utama."}
          </p>
        </div>

        <div className="space-y-3 pt-2">
          <button
            type="button"
            disabled={isRecovering}
            onClick={handleRetry}
            className="inline-flex items-center justify-center gap-2 w-full min-h-[44px] px-5 py-2.5 rounded-lg bg-[#FAFAFA] text-[#0A0A0A] font-semibold text-sm hover:bg-[#E4E4E7] disabled:opacity-70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAFAFA] cursor-pointer"
          >
            <RotateCcw className={`w-4 h-4 ${isRecovering ? "animate-spin" : ""}`} />
            {isRecovering
              ? "Membersihkan Cache..."
              : isChunkError
                ? "Bersihkan Cache & Muat Ulang"
                : "Coba Lagi"}
          </button>

          <Link
            href={secondaryTarget.href}
            className="inline-flex items-center justify-center gap-2 w-full min-h-[44px] px-5 py-2.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[#FAFAFA] font-medium text-sm hover:bg-white/[0.08] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
          >
            <ArrowLeft className="w-4 h-4" />
            {secondaryTarget.label}
          </Link>
        </div>
      </div>
    </main>
  );
}
