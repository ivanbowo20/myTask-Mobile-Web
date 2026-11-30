'use client';

import { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Check, Shirt, ShieldCheck } from 'lucide-react';
import { useTheme } from '@/lib/theme-context';
import { cn, lockBodyScroll, unlockBodyScroll } from '@/lib/utils';

export default function ThemeModal() {
  const {
    isThemeModalOpen,
    closeThemeModal,
    theme,
    setTheme,
    featuredThemes,
    regularThemes,
  } = useTheme();
  const modalRef = useRef(null);
  const previousActiveElement = useRef(null);

  // Focus trap & ESC key handling
  useEffect(() => {
    if (!isThemeModalOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeThemeModal();
        return;
      }

      if (e.key === 'Tab' && modalRef.current) {
        const focusables = Array.from(
          modalRef.current.querySelectorAll(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => !el.hasAttribute('disabled') && (el.offsetParent !== null || el.getClientRects().length > 0));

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
        } else {
          if (
            document.activeElement === lastElement ||
            document.activeElement === modalRef.current ||
            !modalRef.current.contains(document.activeElement)
          ) {
            e.preventDefault();
            firstElement.focus();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isThemeModalOpen, closeThemeModal]);

  // Focus restoration & initial focus
  useEffect(() => {
    if (!isThemeModalOpen) return;

    previousActiveElement.current = document.activeElement;

    const timer = setTimeout(() => {
      if (modalRef.current) {
        // Do not steal focus if an element inside is already focused
        if (
          document.activeElement &&
          modalRef.current.contains(document.activeElement) &&
          document.activeElement !== modalRef.current
        ) {
          return;
        }

        // Prioritize focusing currently active theme card for accessible context
        const activeThemeBtn = modalRef.current.querySelector('button[aria-pressed="true"]');
        if (activeThemeBtn && typeof activeThemeBtn.focus === 'function') {
          activeThemeBtn.focus();
          return;
        }

        const focusables = Array.from(
          modalRef.current.querySelectorAll(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => !el.hasAttribute('disabled') && (el.offsetParent !== null || el.getClientRects().length > 0));

        if (focusables.length > 0) {
          focusables[0].focus();
        } else {
          modalRef.current.focus();
        }
      }
    }, 50);

    return () => {
      clearTimeout(timer);
      if (previousActiveElement.current && typeof previousActiveElement.current.focus === 'function') {
        previousActiveElement.current.focus();
      }
    };
  }, [isThemeModalOpen]);

  // Lock body scroll using global ref counter
  useEffect(() => {
    if (isThemeModalOpen) {
      lockBodyScroll();
      return () => {
        unlockBodyScroll();
      };
    }
  }, [isThemeModalOpen]);

  return (
    <AnimatePresence>
      {isThemeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 md:p-6">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/65 backdrop-blur-[6px]"
            onClick={closeThemeModal}
            aria-hidden="true"
          />

          {/* Modal / Bottom Sheet Container */}
          <motion.div
            ref={modalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="theme-modal-title"
            initial={{ opacity: 0, scale: 0.95, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 16 }}
            transition={{ type: 'spring', damping: 28, stiffness: 350 }}
            className="relative w-full max-w-5xl glass-modal rounded-t-3xl sm:rounded-3xl p-5 sm:p-7 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-7 z-10 border-t sm:border border-[var(--glass-border)] shadow-[0_24px_64px_-12px_rgba(0,0,0,0.85)] max-h-[92vh] sm:max-h-[90vh] overflow-y-auto focus:outline-none"
          >
            {/* Mobile Bottom Sheet Grab Handle */}
            <div className="w-12 h-1 rounded-full bg-[var(--text-muted)]/30 mx-auto mb-4 sm:hidden theme-modal-handle" aria-hidden="true" />
            {/* Header */}
            <div className="flex items-start justify-between pb-5 border-b border-[var(--glass-border)]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] flex items-center justify-center text-[var(--theme-accent,#D97706)] shadow-inner">
                  <Shirt className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2
                      id="theme-modal-title"
                      className="font-heading text-lg sm:text-xl font-bold text-[var(--text-primary)] tracking-tight"
                    >
                      Pilih Tema Tampilan
                    </h2>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--theme-accent,#D97706)]/15 text-[var(--theme-accent,#D97706)] border border-[var(--theme-accent,#D97706)]/30">
                      PRO
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
                    Ubah atmosfer visual workspace sesuai suasana fokus Anda.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeThemeModal}
                aria-label="Tutup pemilih tema"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-bg)] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Seasonal Featured Theme Banner (Hanya tampil saat periode event aktif atau env bypass) */}
            {featuredThemes.length > 0 && (
              <div className="pt-5 space-y-3">
                {featuredThemes.map((t) => {
                  const isActive = theme === t.id;

                  return (
                    <motion.button
                      key={t.id}
                      type="button"
                      onClick={() => setTheme(t.id)}
                      aria-pressed={isActive}
                      whileHover={{ y: -2, scale: 1.005 }}
                      whileTap={{ scale: 0.99 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                      className={cn(
                        'relative w-full grid grid-cols-1 md:grid-cols-[240px_1fr] gap-4 text-left rounded-2xl p-4 transition-all duration-200 cursor-pointer group min-h-[44px]',
                        isActive
                          ? 'border-2 border-[var(--theme-accent,#C81E45)] bg-[var(--theme-glow-subtle,rgba(200,30,69,0.16))] shadow-[0_0_24px_rgba(0,0,0,0.45),0_0_12px_var(--theme-glow,rgba(200,30,69,0.35))]'
                          : 'border border-[var(--glass-border)] bg-[var(--glass-bg)] hover:border-[var(--glass-border-hover)] hover:brightness-105'
                      )}
                    >
                      {/* Miniature Pixel Art Preview — Christmas Square */}
                      <div className="relative w-full h-28 md:h-full min-h-[112px] rounded-xl overflow-hidden border border-white/[0.12] bg-gradient-to-b from-[#060B18] via-[#0B152E] to-[#122142] flex items-center justify-center shrink-0">
                        {/* Bintang & Salju Piksel */}
                        <div className="absolute top-2 left-5 w-1 h-1 bg-[#F8FAFC] opacity-90" />
                        <div className="absolute top-4 left-12 w-1 h-1 bg-[#BFDBFE] opacity-80" />
                        <div className="absolute top-3 right-8 w-1 h-1 bg-[#FEF08A] opacity-90" />
                        <div className="absolute top-6 right-16 w-1 h-1 bg-[#F8FAFC] opacity-75" />

                        {/* Siluet Pencakar Langit NYC Kiri & Kanan */}
                        <div className="absolute bottom-5 left-2 w-8 h-16 bg-[#0C1428] border-t-2 border-[#F8FAFC]">
                          <div className="grid grid-cols-2 gap-1 p-1.5 pt-2">
                            <span className="w-1.5 h-2 bg-[#FDE047]" />
                            <span className="w-1.5 h-2 bg-[#101A32]" />
                            <span className="w-1.5 h-2 bg-[#FBBF24]" />
                            <span className="w-1.5 h-2 bg-[#FDE047]" />
                            <span className="w-1.5 h-2 bg-[#101A32]" />
                            <span className="w-1.5 h-2 bg-[#FEF08A]" />
                          </div>
                        </div>
                        <div className="absolute bottom-5 left-11 w-7 h-11 bg-[#0C1428] border-t-2 border-[#F8FAFC]">
                          <div className="grid grid-cols-2 gap-1 p-1 pt-1.5">
                            <span className="w-1.5 h-1.5 bg-[#FDE047]" />
                            <span className="w-1.5 h-1.5 bg-[#FBBF24]" />
                            <span className="w-1.5 h-1.5 bg-[#101A32]" />
                            <span className="w-1.5 h-1.5 bg-[#FDE047]" />
                          </div>
                        </div>
                        <div className="absolute bottom-5 right-11 w-7 h-12 bg-[#0C1428] border-t-2 border-[#F8FAFC]">
                          <div className="grid grid-cols-2 gap-1 p-1 pt-1.5">
                            <span className="w-1.5 h-1.5 bg-[#FEF08A]" />
                            <span className="w-1.5 h-1.5 bg-[#101A32]" />
                            <span className="w-1.5 h-1.5 bg-[#FDE047]" />
                            <span className="w-1.5 h-1.5 bg-[#FBBF24]" />
                          </div>
                        </div>
                        <div className="absolute bottom-5 right-2 w-8 h-18 bg-[#0C1428] border-t-2 border-[#F8FAFC]">
                          <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-0.5 h-2.5 bg-[#334155]">
                            <span className="block -mt-0.5 -ml-[1px] w-1 h-1 bg-[#EF4444]" />
                          </div>
                          <div className="grid grid-cols-2 gap-1 p-1.5 pt-2">
                            <span className="w-1.5 h-2 bg-[#FBBF24]" />
                            <span className="w-1.5 h-2 bg-[#FDE047]" />
                            <span className="w-1.5 h-2 bg-[#101A32]" />
                            <span className="w-1.5 h-2 bg-[#FEF08A]" />
                            <span className="w-1.5 h-2 bg-[#FDE047]" />
                            <span className="w-1.5 h-2 bg-[#101A32]" />
                          </div>
                        </div>

                        {/* Pohon Natal Pixel Tengah + Bintang Emas + Kado */}
                        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex flex-col items-center">
                          <div className="w-2.5 h-2.5 bg-[#FACC15] shadow-[0_0_10px_#FACC15] mb-0.5" />
                          <div className="w-3 h-2 bg-[#123824]" />
                          <div className="w-6 h-2.5 bg-[#1A4E31] relative">
                            <span className="absolute left-1 top-1 w-1 h-1 bg-[#F43F5E]" />
                            <span className="absolute right-1 top-0.5 w-1 h-1 bg-[#FACC15]" />
                          </div>
                          <div className="w-9 h-3 bg-[#123824] relative">
                            <span className="absolute left-2 top-1 w-1 h-1 bg-[#38BDF8]" />
                            <span className="absolute right-2 top-1.5 w-1 h-1 bg-[#F43F5E]" />
                          </div>
                          <div className="w-12 h-3.5 bg-[#0B2416] relative">
                            <span className="absolute left-2.5 top-1 w-1 h-1 bg-[#FACC15]" />
                            <span className="absolute left-6 top-1.5 w-1 h-1 bg-[#34D399]" />
                            <span className="absolute right-2.5 top-1 w-1 h-1 bg-[#FEF08A]" />
                          </div>
                          <div className="flex items-end gap-0.5">
                            <span className="w-2 h-2 bg-[#BE123C] border-t border-[#FACC15]" />
                            <span className="w-2 h-2 bg-[#2B180C]" />
                            <span className="w-2.5 h-2 bg-[#15803D] border-t border-[#F8FAFC]" />
                          </div>
                        </div>

                        {/* Jalan Aspal Malam + Taksi Kuning NYC & Sedan Maroon */}
                        <div className="absolute bottom-0 inset-x-0 h-5 bg-[#0A1121] border-t border-[#CBD5E1]/70">
                          <div className="absolute top-1 left-6 w-5 h-1.5 bg-[#FACC15]">
                            <span className="absolute -right-2 top-0.5 w-2 h-1 bg-[#FEF08A]/50" />
                          </div>
                          <div className="absolute top-2.5 inset-x-2 border-t border-dashed border-[#E2E8F0]/50" />
                          <div className="absolute bottom-0.5 right-7 w-5 h-1.5 bg-[#C81E45]">
                            <span className="absolute -left-2 top-0.5 w-2 h-1 bg-[#FEF08A]/50" />
                          </div>
                        </div>
                      </div>

                      {/* Featured Info & Swatches */}
                      <div className="flex flex-col justify-between gap-2.5 min-w-0">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-xs font-medium text-[var(--text-muted)] truncate">
                              {t.seasonal?.periodLabel || 'Edisi Terbatas'}
                            </p>
                            {isActive ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[var(--theme-accent,#C81E45)] text-white shadow-sm shrink-0 theme-active-badge">
                                <Check className="w-3 h-3 stroke-[3]" />
                                Aktif
                              </span>
                            ) : (
                              <span className="text-xs font-medium text-[var(--theme-accent,#C81E45)] group-hover:underline shrink-0">
                                Aktifkan tema
                              </span>
                            )}
                          </div>

                          <h3 className="font-heading text-base font-bold text-[var(--text-primary)] tracking-tight">
                            {t.name}
                          </h3>
                          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                            {t.description}
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-2.5 border-t border-[var(--glass-border)]">
                          <div className="flex items-center gap-1.5">
                            {t.swatchColors.map((color, idx) => (
                              <span
                                key={idx}
                                className="w-3.5 h-3.5 rounded-full border border-white/[0.16] shadow-sm"
                                style={{ backgroundColor: color }}
                                title={color}
                              />
                            ))}
                          </div>
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {t.tagline}
                          </span>
                        </div>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            )}

            {/* Theme Swatch Cards Grid (Responsif 1 kolom mobile, 2 tablet, 3 laptop, 5 desktop) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5 pt-5 pb-2">
              {regularThemes.map((t) => {
                const isActive = theme === t.id;

                return (
                  <motion.button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    aria-pressed={isActive}
                    whileHover={{ y: -3, scale: 1.015 }}
                    whileTap={{ scale: 0.98 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                    className={cn(
                      'relative flex flex-col text-left rounded-2xl p-4 transition-all duration-200 cursor-pointer group',
                      isActive
                        ? 'border-2 border-[var(--theme-accent,#D97706)] bg-[var(--theme-glow-subtle,rgba(217,119,6,0.12))] shadow-[0_0_24px_rgba(0,0,0,0.5),0_0_12px_var(--theme-glow,rgba(217,119,6,0.3))]'
                        : 'border border-[var(--glass-border)] bg-[var(--glass-bg)] hover:border-[var(--glass-border)] hover:brightness-105'
                    )}
                  >
                    {/* Active Checkmark Badge */}
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        {t.badge}
                      </span>
                      {isActive ? (
                        <span className="flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-[var(--theme-accent,#D97706)] text-white shadow-sm theme-active-badge">
                          <Check className="w-3 h-3 stroke-[3]" />
                          Aktif
                        </span>
                      ) : (
                        <span className="text-[10px] text-[var(--text-muted)] opacity-0 group-hover:opacity-100 transition-opacity">
                          Klik untuk aktifkan
                        </span>
                      )}
                    </div>

                    {/* Interactive Swatch Preview Window */}
                    <div className="relative w-full h-24 rounded-xl overflow-hidden mb-3.5 border border-white/[0.1] shadow-inner flex items-center justify-center">
                      {t.id === 'dark-chocolate' && (
                        <div className="absolute inset-0 bg-gradient-to-br from-[#0C0A09] via-[#140E0B] to-[#1C130D]">
                          <div className="absolute -top-4 -left-4 w-20 h-20 rounded-full bg-[#D97706]/35 filter blur-[14px]" />
                          <div className="absolute -bottom-4 -right-4 w-24 h-24 rounded-full bg-[#78350F]/45 filter blur-[16px]" />
                          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-[#B45309]/30 filter blur-[10px]" />
                        </div>
                      )}

                      {t.id === 'cosmic-galaxy' && (
                        <div className="absolute inset-0 bg-gradient-to-br from-[#071336] via-[#070811] to-[#130D09] overflow-hidden">
                          {/* Multi-color starfield + galactic micro-stars */}
                          <div className="absolute top-2 left-4 w-1 h-1 rounded-full bg-[#BFDBFE] opacity-90 animate-pulse" />
                          <div className="absolute top-5 left-9 w-0.5 h-0.5 rounded-full bg-white opacity-85" />
                          <div className="absolute bottom-4 left-6 w-1 h-1 rounded-full bg-[#FDE68A] opacity-80" />
                          <div className="absolute top-3 left-[46%] w-0.5 h-0.5 rounded-full bg-[#E0E7FF] opacity-90" />
                          <div className="absolute top-7 left-[38%] w-0.5 h-0.5 rounded-full bg-[#FDE68A] opacity-85" />
                          <div className="absolute bottom-7 left-[44%] w-0.5 h-0.5 rounded-full bg-white opacity-80" />
                          <div className="absolute top-2.5 right-7 w-0.5 h-0.5 rounded-full bg-[#BFDBFE] opacity-75" />

                          {/* Starry Tilted Spiral Galaxy & Steady Warm Golden Core */}
                          <div
                            className="absolute top-[42%] left-[42%] -translate-x-1/2 -translate-y-1/2 w-24 h-14 rounded-full opacity-55 filter blur-[6px] -rotate-12"
                            style={{
                              background:
                                'radial-gradient(ellipse, rgba(244,204,142,0.85) 0%, rgba(164,118,74,0.42) 44%, rgba(102,130,204,0.24) 74%, transparent 100%)',
                            }}
                          />
                          <div className="absolute top-[42%] left-[42%] -translate-x-1/2 -translate-y-1/2 w-6 h-8 rounded-full bg-[#F9DFB4]/90 filter blur-[2.5px] -rotate-12" />

                          {/* Subtle Dimmed Right Ochre Dust Stream */}
                          <div className="absolute -right-2 top-0 h-14 w-6 bg-gradient-to-l from-[#A86E38]/30 via-[#6B401B]/15 to-transparent filter blur-[4px] -skew-x-12" />

                          {/* Colossal Silhouette Ringed Gas Giant (Lower-Right Moon's-Eye View) */}
                          <div className="absolute -bottom-7 -right-6 w-16 h-16 flex items-center justify-center">
                            {/* Sweeping Semi-Transparent Cassini Ring tilted toward upper-left */}
                            <div
                              className="absolute w-28 h-6 rounded-full border-2 border-[#D9C2A3]/60 -rotate-[28deg]"
                              style={{
                                boxShadow: 'inset 0 0 0 1px rgba(10,10,16,0.65), 0 0 3px rgba(217,194,163,0.22)',
                              }}
                            />
                            {/* Pitch-Dark Silhouette Planet Body + Thin Warm Golden Crescent Rim */}
                            <div
                              className="relative w-14 h-14 rounded-full bg-[#06070D]"
                              style={{
                                boxShadow:
                                  'inset 2px 2px 3px rgba(246,198,132,0.78), -2px -2px 6px rgba(214,145,74,0.32)',
                              }}
                            />
                          </div>
                        </div>
                      )}

                      {t.id === 'abyssal-teal' && (
                        <div className="absolute inset-0 bg-gradient-to-b from-[#0B120E] via-[#0E1B15] to-[#12241D] overflow-hidden">
                          {/* Langit berbintang */}
                          <div className="absolute top-2 left-6 w-1 h-1 rounded-full bg-white opacity-85 animate-pulse" />
                          <div className="absolute top-4 left-20 w-0.5 h-0.5 rounded-full bg-white opacity-70" />
                          <div className="absolute top-2 right-10 w-1 h-1 rounded-full bg-white opacity-90" />
                          <div className="absolute top-6 right-24 w-0.5 h-0.5 rounded-full bg-white opacity-60" />

                          {/* Pita Aurora Hijau Zamrud & Daun Melengkung */}
                          <div className="absolute -top-3 left-1/4 w-36 h-14 rounded-full bg-[#2DB15C]/55 filter blur-[10px] -rotate-12" />
                          <div className="absolute top-2 -right-4 w-32 h-12 rounded-full bg-[#79CE67]/45 filter blur-[12px] rotate-6" />
                          <div className="absolute top-5 left-1 w-28 h-8 rounded-full bg-[#C2DB6C]/30 filter blur-[8px] -rotate-6" />

                          {/* Siluet pegunungan bersalju */}
                          <div
                            className="absolute bottom-2 inset-x-0 h-10 bg-[#16261E] opacity-95"
                            style={{ clipPath: 'polygon(0% 100%, 15% 45%, 35% 80%, 55% 35%, 75% 65%, 90% 40%, 100% 100%)' }}
                          >
                            <div className="absolute top-0 left-[55%] -translate-x-1/2 w-3 h-2 bg-[#E2E8F0] opacity-90 rounded-sm" />
                            <div className="absolute top-1 left-[15%] -translate-x-1/2 w-2.5 h-1.5 bg-[#E2E8F0] opacity-80 rounded-sm" />
                          </div>

                          {/* Pantulan air danau di bawah garis batas */}
                          <div className="absolute bottom-0 inset-x-0 h-3 bg-[#0B1410] border-t border-[#2DB15C]/20 opacity-90">
                            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#2DB15C]/25 to-transparent filter blur-[2px]" />
                          </div>
                        </div>
                      )}

                      {t.id === 'celestial-sky' && (
                        <div className="absolute inset-0 bg-gradient-to-b from-[#3172B8] via-[#60A5FA] to-[#BAE6FD] overflow-hidden">
                          <div className="absolute top-1 left-2 w-20 h-10 rounded-full bg-white/75 filter blur-[7px]" />
                          <div className="absolute top-6 right-1 w-24 h-12 rounded-full bg-white/85 filter blur-[8px]" />
                          <div className="absolute -bottom-2 left-1/3 w-28 h-14 rounded-full bg-white/70 filter blur-[8px]" />
                        </div>
                      )}

                      {t.id === 'winter-frost' && (
                        <div className="absolute inset-0 bg-gradient-to-b from-[#121E36] via-[#1E3254] to-[#253D64] overflow-hidden">
                          {/* Pegunungan salju di background */}
                          <div
                            className="absolute bottom-2 right-0 w-24 h-16 bg-[#334155] opacity-90"
                            style={{ clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)' }}
                          />
                          <div
                            className="absolute bottom-1 right-6 w-16 h-12 bg-[#475569] opacity-95"
                            style={{ clipPath: 'polygon(45% 0%, 0% 100%, 100% 100%)' }}
                          />
                          {/* Satu pohon cemara bersalju di kiri */}
                          <div
                            className="absolute bottom-1 left-2 w-9 h-16 bg-[#0E2419] shadow-sm"
                            style={{ clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)' }}
                          >
                            <div
                              className="absolute top-0 left-1/2 -translate-x-1/2 w-4 h-3 bg-[#F8FAFC] opacity-95"
                              style={{ clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)' }}
                            />
                          </div>
                          {/* Butiran salju */}
                          <div className="absolute top-2 left-6 w-1 h-1 rounded-full bg-white opacity-90 animate-pulse" />
                          <div className="absolute top-5 left-14 w-1 h-1 rounded-full bg-white opacity-80" />
                          <div className="absolute top-3 right-8 w-1.5 h-1.5 rounded-full bg-white opacity-95" />
                          <div className="absolute top-7 right-16 w-1 h-1 rounded-full bg-white opacity-70" />
                        </div>
                      )}

                      {/* Floating glass preview card mockup */}
                      <div className="relative z-10 px-3 py-1.5 rounded-lg bg-black/40 backdrop-blur-md border border-white/[0.12] flex items-center gap-2 shadow-md">
                        <div
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: t.accentColor }}
                        />
                        <span
                          className="text-[10px] font-semibold tracking-wide theme-preview-tagline"
                          style={{ color: '#FAFAFA' }}
                        >
                          {t.tagline}
                        </span>
                      </div>
                    </div>

                    {/* Theme Info */}
                    <div className="space-y-1 flex-1">
                      <h3 className="font-heading text-sm font-bold text-[var(--text-primary)] flex items-center justify-between">
                        {t.name}
                        {t.isDefault && (
                          <span className="text-[9px] font-normal text-[var(--text-muted)]">
                            (Bawaan)
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                        {t.description}
                      </p>
                    </div>

                    {/* Palette Swatches */}
                    <div className="flex items-center gap-1.5 pt-3 mt-3 border-t border-[var(--glass-border)]">
                      {t.swatchColors.map((color, idx) => (
                        <span
                          key={idx}
                          className="w-3.5 h-3.5 rounded-full border border-white/[0.12] shadow-sm"
                          style={{ backgroundColor: color }}
                          title={color}
                        />
                      ))}
                    </div>
                  </motion.button>
                );
              })}
            </div>

            {/* Footer / Contrast Guarantee Notice */}
            <div className="pt-4 mt-4 border-t border-[var(--glass-border)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--theme-accent,#D97706)] shrink-0" />
                <span>
                  Tersimpan otomatis • Dilengkapi proteksi kontras teks WCAG AA.
                </span>
              </div>
              <button
                type="button"
                onClick={closeThemeModal}
                className="px-4 py-2 rounded-xl bg-[var(--glass-bg)] hover:bg-white/[0.12] text-[var(--text-primary)] border border-[var(--glass-border)] font-medium transition-colors cursor-pointer self-end sm:self-auto"
              >
                Selesai
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

