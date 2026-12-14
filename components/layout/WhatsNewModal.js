'use client';

import { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { Swatches, UsersThree } from '@phosphor-icons/react';
import Button from '@/components/ui/Button';
import SpecularButton from '@/components/ui/SpecularButton';
import { APP_VERSION } from '@/lib/app-meta';
import { useMotionTier } from '@/lib/use-desktop-motion';
import { cn, lockBodyScroll, unlockBodyScroll } from '@/lib/utils';

export default function WhatsNewModal({ isOpen, onClose, onOpenThemePicker }) {
  const modalRef = useRef(null);
  const previousActiveElement = useRef(null);
  const { shouldAnimate } = useMotionTier();

  // Escape & Focus Trap
  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        onClose();
        return;
      }

      if (e.key === 'Tab' && modalRef.current) {
        const focusables = Array.from(
          modalRef.current.querySelectorAll(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
          )
        ).filter(
          (el) =>
            !el.hasAttribute('disabled') &&
            (el.offsetParent !== null || el.getClientRects().length > 0)
        );

        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }

        const firstElement = focusables[0];
        const lastElement = focusables[focusables.length - 1];

        if (e.shiftKey) {
          if (
            document.activeElement === firstElement ||
            document.activeElement === modalRef.current ||
            !modalRef.current.contains(document.activeElement)
          ) {
            e.preventDefault();
            lastElement.focus();
          }
        } else if (
          document.activeElement === lastElement ||
          document.activeElement === modalRef.current ||
          !modalRef.current.contains(document.activeElement)
        ) {
          e.preventDefault();
          firstElement.focus();
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Initial Focus & Focus Restoration
  useEffect(() => {
    if (!isOpen) return;

    previousActiveElement.current = document.activeElement;

    const timer = setTimeout(() => {
      if (!modalRef.current) return;
      if (
        document.activeElement &&
        modalRef.current.contains(document.activeElement) &&
        document.activeElement !== modalRef.current
      ) {
        return;
      }

      const focusables = Array.from(
        modalRef.current.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        )
      ).filter(
        (el) =>
          !el.hasAttribute('disabled') &&
          (el.offsetParent !== null || el.getClientRects().length > 0)
      );

      if (focusables.length > 0) {
        focusables[focusables.length - 1].focus();
      } else {
        modalRef.current.focus();
      }
    }, 60);

    return () => {
      clearTimeout(timer);
      if (
        previousActiveElement.current &&
        typeof previousActiveElement.current.focus === 'function'
      ) {
        previousActiveElement.current.focus();
      }
    };
  }, [isOpen]);

  // Global Body Scroll Lock
  useEffect(() => {
    if (!isOpen) return;
    lockBodyScroll();
    return () => unlockBodyScroll();
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 md:p-6">
          {/* Backdrop Scrim */}
          <motion.div
            key="whatsnew-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: shouldAnimate ? 0.18 : 0 }}
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 bg-black/60 [html[data-theme='celestial-sky']_&]:bg-slate-900/40 backdrop-blur-[6px]"
          />

          {/* Bottom Sheet (<640px) & Centered Scrollable Dialog (>=640px Tablet/Desktop) */}
          <motion.div
            key="whatsnew-dialog"
            ref={modalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="whatsnew-modal-title"
            initial={shouldAnimate ? { opacity: 0, y: 24, scale: 0.97 } : { opacity: 1, y: 0, scale: 1 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldAnimate ? { opacity: 0, y: 18, scale: 0.98 } : { opacity: 0 }}
            transition={
              shouldAnimate
                ? { type: 'spring', damping: 28, stiffness: 360 }
                : { duration: 0.01 }
            }
            onClick={(e) => e.stopPropagation()}
            className={cn(
              'relative z-10 w-full max-w-xl glass-modal flex flex-col overflow-hidden focus:outline-none',
              'rounded-t-3xl sm:rounded-3xl p-4 sm:p-6',
              'pb-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:pb-6',
              'border-t sm:border border-[var(--glass-border)] shadow-2xl',
              'max-h-[88dvh] sm:max-h-[85dvh]'
            )}
          >
            {/* Grab Handle (Mobile Bottom Sheet) */}
            <div
              className="w-10 h-1 rounded-full bg-[var(--text-muted)]/35 mx-auto mb-3 sm:hidden theme-modal-handle shrink-0"
              aria-hidden="true"
            />

            {/* Close Button (44x44px min touch target) */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup catatan rilis"
              className={cn(
                'absolute top-2.5 right-2.5 sm:top-4 sm:right-4 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl transition-colors cursor-pointer z-20',
                'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-bg)]',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]'
              )}
            >
              <X className="w-5 h-5" />
            </button>

            {/* Fixed Header */}
            <div className="shrink-0 pr-11 pb-3">
              <p className="text-xs font-semibold text-[var(--theme-accent)] tracking-wide">
                Pembaruan · {APP_VERSION}
              </p>
              <h2
                id="whatsnew-modal-title"
                className="font-heading text-lg sm:text-xl font-bold text-[var(--text-primary)] tracking-tight leading-snug text-balance mt-0.5"
              >
                Tema Visual Baru &amp; Kolaborasi Tim
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed mt-1">
                Hadirkan suasana kerja baru lewat dua pilihan atmosfer visual serta fitur berbagi tugas kelompok secara real-time.
              </p>
            </div>

            {/* Scrollable Body (Never clips on small phones or landscape tablets) */}
            <div className="flex-1 min-h-0 overflow-y-auto space-y-3 py-1 pr-0.5">
              {/* Two Theme Mini Previews */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Highlight 1: Tema Natal (Christmas Square) */}
                <div className="rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg)] p-3 flex flex-col gap-2.5">
                  <div className="relative w-full h-24 rounded-lg overflow-hidden border border-white/[0.12] bg-gradient-to-b from-[#060B18] via-[#0B152E] to-[#122142] shrink-0">
                    {/* Crisp static stars & snow */}
                    <div className="absolute top-2 left-4 w-1 h-1 bg-[#F8FAFC] opacity-90" />
                    <div className="absolute top-4 left-10 w-1 h-1 bg-[#BFDBFE] opacity-75" />
                    <div className="absolute top-2.5 right-7 w-1 h-1 bg-[#FEF08A] opacity-90" />
                    <div className="absolute top-6 right-14 w-1 h-1 bg-[#F8FAFC] opacity-70" />

                    {/* NYC Night Skyline Silhouettes */}
                    <div className="absolute bottom-4 left-2 w-7 h-14 bg-[#0C1428] border-t-2 border-[#F8FAFC]">
                      <div className="grid grid-cols-2 gap-1 p-1 pt-1.5">
                        <span className="w-1.5 h-1.5 bg-[#FDE047]" />
                        <span className="w-1.5 h-1.5 bg-[#101A32]" />
                        <span className="w-1.5 h-1.5 bg-[#FBBF24]" />
                        <span className="w-1.5 h-1.5 bg-[#FDE047]" />
                      </div>
                    </div>
                    <div className="absolute bottom-4 left-10 w-6 h-9 bg-[#0C1428] border-t-2 border-[#F8FAFC]">
                      <div className="grid grid-cols-2 gap-1 p-1">
                        <span className="w-1 h-1.5 bg-[#FDE047]" />
                        <span className="w-1 h-1.5 bg-[#FBBF24]" />
                      </div>
                    </div>
                    <div className="absolute bottom-4 right-10 w-6 h-10 bg-[#0C1428] border-t-2 border-[#F8FAFC]">
                      <div className="grid grid-cols-2 gap-1 p-1">
                        <span className="w-1 h-1.5 bg-[#FEF08A]" />
                        <span className="w-1 h-1.5 bg-[#FBBF24]" />
                      </div>
                    </div>
                    <div className="absolute bottom-4 right-2 w-7 h-15 bg-[#0C1428] border-t-2 border-[#F8FAFC]">
                      <div className="grid grid-cols-2 gap-1 p-1 pt-1.5">
                        <span className="w-1.5 h-1.5 bg-[#FBBF24]" />
                        <span className="w-1.5 h-1.5 bg-[#FDE047]" />
                        <span className="w-1.5 h-1.5 bg-[#101A32]" />
                        <span className="w-1.5 h-1.5 bg-[#FEF08A]" />
                      </div>
                    </div>

                    {/* Pixel Christmas Tree */}
                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center">
                      <div className="w-2 h-2 bg-[#FACC15] mb-0.5" />
                      <div className="w-3 h-1.5 bg-[#123824]" />
                      <div className="w-5 h-2 bg-[#1A4E31] relative">
                        <span className="absolute left-1 top-0.5 w-1 h-1 bg-[#F43F5E]" />
                      </div>
                      <div className="w-8 h-2.5 bg-[#123824] relative">
                        <span className="absolute right-1.5 top-1 w-1 h-1 bg-[#38BDF8]" />
                      </div>
                      <div className="w-10 h-3 bg-[#0B2416] relative">
                        <span className="absolute left-2 top-1 w-1 h-1 bg-[#FACC15]" />
                        <span className="absolute right-2 top-1 w-1 h-1 bg-[#34D399]" />
                      </div>
                      <div className="w-2 h-1.5 bg-[#2B180C]" />
                    </div>

                    {/* Asphalt Road + Vehicles */}
                    <div className="absolute bottom-0 inset-x-0 h-4 bg-[#0A1121] border-t border-[#CBD5E1]/60">
                      <div className="absolute top-1 left-5 w-4 h-1 bg-[#FACC15]" />
                      <div className="absolute bottom-0.5 right-6 w-4 h-1 bg-[#C81E45]" />
                    </div>
                  </div>

                  <div className="space-y-0.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-heading text-sm font-bold text-[var(--text-primary)]">
                        Christmas Square
                      </h3>
                      <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                        Edisi Natal
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      Alun-alun malam pixel art dengan pohon Natal, salju lembut, dan kaca navy beraksen maroon.
                    </p>
                  </div>
                </div>

                {/* Highlight 2: Tema Galaxy (Cosmic Galaxy) */}
                <div className="rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg)] p-3 flex flex-col gap-2.5">
                  <div className="relative w-full h-24 rounded-lg overflow-hidden border border-white/[0.12] bg-gradient-to-br from-[#071336] via-[#070811] to-[#130D09] shrink-0">
                    {/* Crisp static starfield */}
                    <div className="absolute top-2.5 left-4 w-1 h-1 rounded-full bg-[#BFDBFE] opacity-90" />
                    <div className="absolute top-5 left-9 w-0.5 h-0.5 rounded-full bg-white opacity-85" />
                    <div className="absolute bottom-4 left-6 w-1 h-1 rounded-full bg-[#FDE68A] opacity-80" />
                    <div className="absolute top-3 left-[46%] w-0.5 h-0.5 rounded-full bg-[#E0E7FF] opacity-90" />
                    <div className="absolute top-7 left-[38%] w-0.5 h-0.5 rounded-full bg-[#FDE68A] opacity-85" />
                    <div className="absolute top-2.5 right-7 w-0.5 h-0.5 rounded-full bg-[#BFDBFE] opacity-75" />

                    {/* Spiral Galaxy & Warm Golden Core */}
                    <div
                      className="absolute top-[44%] left-[42%] -translate-x-1/2 -translate-y-1/2 w-24 h-12 rounded-full opacity-55 filter blur-[6px] -rotate-12"
                      style={{
                        background:
                          'radial-gradient(ellipse, rgba(244,204,142,0.85) 0%, rgba(164,118,74,0.42) 44%, rgba(102,130,204,0.24) 74%, transparent 100%)',
                      }}
                    />
                    <div className="absolute top-[44%] left-[42%] -translate-x-1/2 -translate-y-1/2 w-5 h-7 rounded-full bg-[#F9DFB4]/90 filter blur-[2.5px] -rotate-12" />

                    {/* Ringed Gas Giant Silhouette */}
                    <div className="absolute -bottom-6 -right-5 w-14 h-14 flex items-center justify-center">
                      <div
                        className="absolute w-24 h-5 rounded-full border-2 border-[#D9C2A3]/60 -rotate-[28deg]"
                        style={{
                          boxShadow:
                            'inset 0 0 0 1px rgba(10,10,16,0.65), 0 0 3px rgba(217,194,163,0.22)',
                        }}
                      />
                      <div
                        className="relative w-12 h-12 rounded-full bg-[#06070D]"
                        style={{
                          boxShadow:
                            'inset 2px 2px 3px rgba(246,198,132,0.78), -2px -2px 6px rgba(214,145,74,0.32)',
                        }}
                      />
                    </div>
                  </div>

                  <div className="space-y-0.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-heading text-sm font-bold text-[var(--text-primary)]">
                        Cosmic Galaxy
                      </h3>
                      <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                        Deep Space
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      Galaksi spiral berinti emas dan planet bercincin dalam kaca obsidian kosmik yang tenang.
                    </p>
                  </div>
                </div>
              </div>

              {/* Highlight 3: Kolaborasi Tugas */}
              <div className="rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg)] p-3.5 flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg border border-[var(--glass-border)] bg-[var(--theme-glow-subtle)] text-[var(--theme-accent)] flex items-center justify-center shrink-0 mt-0.5">
                  <UsersThree weight="duotone" className="w-5 h-5" />
                </div>
                <div className="space-y-0.5 min-w-0 flex-1">
                  <h3 className="font-heading text-sm font-bold text-[var(--text-primary)]">
                    Kolaborasi Tugas Real-Time
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    Bagikan tugas dan sub-tugas ke teman kelompok lewat tautan undangan, kelola persetujuan gabung, dan selesaikan target bersama.
                  </p>
                </div>
              </div>
            </div>

            {/* Separate hairline divider (avoids globals.css `.glass-modal .border-t button` overrides) */}
            <div
              className="h-px w-full bg-[var(--glass-border)] my-3 shrink-0"
              aria-hidden="true"
            />

            {/* Fixed Footer Actions */}
            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 shrink-0">
              <Button
                type="button"
                variant="ghost"
                onClick={onClose}
                className="w-full sm:w-auto min-h-[44px] justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] [html[data-theme='celestial-sky']_&]:text-slate-600 [html[data-theme='celestial-sky']_&]:hover:text-slate-900 [html[data-theme='celestial-sky']_&]:hover:bg-slate-100"
              >
                Tutup
              </Button>
              <SpecularButton
                size="sm"
                onClick={onOpenThemePicker}
                className="w-full sm:w-auto min-h-[44px] px-4 justify-center"
              >
                <Swatches weight="fill" className="w-4 h-4" />
                <span>Buka Pemilih Tema</span>
              </SpecularButton>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
