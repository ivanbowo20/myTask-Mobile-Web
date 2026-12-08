'use client';

import { useEffect, useState } from "react";
import { ArrowSquareOut, Check, Copy } from "@phosphor-icons/react";
import { detectInAppBrowser } from "@/lib/pwa-recovery";
import { toast } from "@/lib/use-toast";

export default function WebViewBanner() {
  const [webViewInfo, setWebViewInfo] = useState({ isInApp: false, appName: "" });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setWebViewInfo(detectInAppBrowser());
  }, []);

  if (!webViewInfo.isInApp) return null;

  async function handleCopyLink() {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      toast.success("Tautan disalin! Silakan tempel dan buka di Chrome atau Safari.");
      setTimeout(() => setCopied(false), 3000);
    } catch {
      toast.error("Gagal menyalin otomatis. Salin tautan dari bilah alamat browser.");
    }
  }

  return (
    <div
      role="status"
      className="w-full rounded-xl p-3.5 sm:p-4 bg-[var(--glass-bg,rgba(22,17,14,0.85))] border border-amber-400/35 text-left space-y-2.5"
    >
      <div className="flex items-start gap-2.5">
        <ArrowSquareOut
          weight="duotone"
          className="w-5 h-5 text-amber-400 shrink-0 mt-0.5"
        />
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-semibold text-[var(--text-primary,#FAFAFA)]">
            Dibuka di Browser Dalam Aplikasi ({webViewInfo.appName})
          </p>
          <p className="text-[11px] text-[var(--text-secondary,#A1A1AA)] leading-relaxed">
            Browser internal {webViewInfo.appName} sering memblokir Login Google dan menahan cache halaman lama. Ketuk menu titik tiga lalu pilih{" "}
            <strong className="text-[var(--text-primary,#FAFAFA)]">Buka di Browser (Chrome / Safari)</strong>, atau salin tautan di bawah.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={handleCopyLink}
        className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 border border-amber-400/30 transition-colors cursor-pointer"
      >
        {copied ? (
          <>
            <Check weight="bold" className="w-4 h-4 shrink-0" />
            <span>Tautan Disalin — Buka di Chrome / Safari</span>
          </>
        ) : (
          <>
            <Copy weight="duotone" className="w-4 h-4 shrink-0" />
            <span>Salin Link untuk Chrome / Safari</span>
          </>
        )}
      </button>
    </div>
  );
}
