'use client';

import { useState, useEffect, useRef, useCallback, Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  HouseLine,
  ListChecks,
  UsersThree,
  Notebook,
  Swatches,
  SlidersHorizontal,
  SidebarSimple,
  FadersHorizontal,
  Plus,
  CaretDown,
  CheckSquare,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme-context";
import { useMotionTier } from "@/lib/use-desktop-motion";
import NumberTicker from "@/components/ui/NumberTicker";

const SIDEBAR_EASE = [0.16, 1, 0.3, 1];
const ACTIVE_PILL_SPRING = {
  type: "spring",
  stiffness: 360,
  damping: 32,
  mass: 0.8,
};
const HOVER_PILL_SPRING = {
  type: "spring",
  stiffness: 340,
  damping: 32,
};

function ActiveHairlineSurface({ isExpanded, shouldAnimate }) {
  const baseClass = cn(
    "absolute inset-0 pointer-events-none z-0 border",
    "bg-[var(--glass-bg-hover,rgba(255,255,255,0.08))] border-[var(--glass-border-hover,rgba(255,255,255,0.16))]",
    "[html[data-theme='celestial-sky']_&]:bg-white/90 [html[data-theme='celestial-sky']_&]:border-sky-300/75 [html[data-theme='celestial-sky']_&]:shadow-xs",
    isExpanded ? "rounded-xl" : "rounded-2xl"
  );

  if (!shouldAnimate) {
    return <div className={baseClass} />;
  }

  return (
    <motion.div
      layoutId="sidebar-active-pill"
      className={baseClass}
      transition={ACTIVE_PILL_SPRING}
    />
  );
}

function HoverSurface({ isExpanded }) {
  return (
    <motion.div
      layoutId="sidebar-hover-pill"
      className={cn(
        "absolute inset-0 bg-[var(--glass-bg)] border border-[var(--glass-border)]/70 pointer-events-none z-0",
        isExpanded ? "rounded-xl" : "rounded-2xl"
      )}
      transition={HOVER_PILL_SPRING}
    />
  );
}

function SidebarContent({
  badges = {},
  categories = [],
  categoryTaskCounts = {},
  onOpenAddCategory,
  isPinned = false,
  onTogglePin,
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeKategoriParam = searchParams.get("kategori") || "";

  const { openThemeModal, isThemeModalOpen } = useTheme();
  const { shouldAnimate, canHover } = useMotionTier();
  const asideRef = useRef(null);

  const [hoveredKey, setHoveredKey] = useState(null);
  const [isHovered, setIsHovered] = useState(false);
  const [isCategoriesOpen, setIsCategoriesOpen] = useState(true);

  const isExpanded = isPinned || (canHover && isHovered);

  // Reset hover sementara saat rute berpindah
  useEffect(() => {
    setHoveredKey(null);
    if (!canHover && !isPinned) {
      setIsHovered(false);
    }
  }, [pathname, activeKategoriParam, canHover, isPinned]);

  // Tutup hover/pin di perangkat sentuh saat menekan Escape
  useEffect(() => {
    if (!isPinned || canHover) return undefined;

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        onTogglePin?.();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isPinned, canHover, onTogglePin]);

  const handleMouseMove = useCallback(
    (e) => {
      if (!canHover || !isExpanded || !asideRef.current) return;
      const rect = asideRef.current.getBoundingClientRect();
      asideRef.current.style.setProperty("--sx", `${e.clientX - rect.left}px`);
      asideRef.current.style.setProperty("--sy", `${e.clientY - rect.top}px`);
    },
    [canHover, isExpanded]
  );

  const mainLinks = [
    {
      key: "dashboard",
      href: "/dashboard",
      label: "Dashboard",
      icon: HouseLine,
    },
    {
      key: "tugas",
      href: "/tugas",
      label: "Tugas",
      icon: ListChecks,
      badge: badges.total,
    },
    {
      key: "kolaborasi",
      href: "/tugas/kolaborasi",
      label: "Kolaborasi",
      icon: UsersThree,
      badge: badges.kolaborasi,
    },
    {
      key: "notebook",
      href: "/notebook",
      label: "Notebook",
      icon: Notebook,
      badge: badges.notebook,
    },
  ];

  const isSettingsActive = pathname === "/pengaturan" || pathname.startsWith("/pengaturan/");
  const isManageCategoriesActive = pathname === "/kategori" || pathname.startsWith("/kategori/");

  function isMainLinkActive(item) {
    if (isThemeModalOpen) return false;
    if (item.href === "/tugas") {
      if (activeKategoriParam) return false;
      return (
        pathname === "/tugas" ||
        (pathname.startsWith("/tugas/") && !pathname.startsWith("/tugas/kolaborasi"))
      );
    }
    return pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
  }

  function renderMainLink(item, index) {
    const Icon = item.icon;
    const isActive = isMainLinkActive(item);
    const isItemHovered = canHover && hoveredKey === item.key;

    return (
      <motion.div
        key={item.key}
        initial={shouldAnimate ? { opacity: 0, x: -8 } : false}
        animate={{ opacity: 1, x: 0 }}
        transition={{
          duration: 0.22,
          delay: shouldAnimate ? 0.03 + index * 0.03 : 0,
          ease: SIDEBAR_EASE,
        }}
        title={!isExpanded ? item.label : undefined}
      >
        <Link
          href={item.href}
          prefetch={false}
          aria-current={isActive ? "page" : undefined}
          onMouseEnter={canHover ? () => setHoveredKey(item.key) : undefined}
          onClick={() => {
            setIsHovered(false);
            setHoveredKey(null);
          }}
          className={cn(
            "relative flex items-center min-h-[44px] py-2 rounded-xl text-sm font-medium transition-colors duration-150 group cursor-pointer active:scale-[0.98] select-none",
            isExpanded ? "px-3 justify-between" : "px-0 justify-center",
            isActive
              ? "text-[var(--text-primary)] font-semibold"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          )}
        >
          {isActive && (
            <ActiveHairlineSurface isExpanded={isExpanded} shouldAnimate={shouldAnimate} />
          )}

          {isItemHovered && !isActive && shouldAnimate && (
            <HoverSurface isExpanded={isExpanded} />
          )}

          <div className={cn("relative z-10 flex items-center min-w-0", !isExpanded && "justify-center w-full")}>
            <div className="shrink-0 w-7 h-7 flex items-center justify-center rounded-lg">
              <Icon
                weight={isActive ? "fill" : "duotone"}
                className={cn(
                  "w-[18px] h-[18px] transition-colors duration-150",
                  isActive
                    ? "text-[var(--theme-accent,#D97706)]"
                    : "text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]"
                )}
              />
            </div>
            {isExpanded && (
              <span className="whitespace-nowrap text-[13.5px] ml-2.5 truncate select-none">
                {item.label}
              </span>
            )}
          </div>

          {isExpanded && item.badge !== undefined && item.badge > 0 && (
            <span
              className={cn(
                "relative z-10 font-mono text-[11px] font-medium ml-2 shrink-0 select-none tabular-nums",
                isActive ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"
              )}
            >
              <NumberTicker value={item.badge} duration={400} />
            </span>
          )}

          {!isExpanded && item.badge !== undefined && item.badge > 0 && (
            <span className="absolute top-2 right-2.5 w-1.5 h-1.5 rounded-full bg-[var(--theme-accent,#D97706)] ring-2 ring-[var(--theme-nav-bg,#100c0a)] pointer-events-none" />
          )}
        </Link>
      </motion.div>
    );
  }

  return (
    <motion.aside
      ref={asideRef}
      initial={shouldAnimate ? { opacity: 0, x: -12 } : false}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.24, ease: SIDEBAR_EASE }}
      onMouseMove={handleMouseMove}
      onMouseEnter={canHover ? () => setIsHovered(true) : undefined}
      onMouseLeave={
        canHover
          ? () => {
              setIsHovered(false);
              setHoveredKey(null);
            }
          : undefined
      }
      aria-label="Navigasi ruang kerja"
      className={cn(
        "hidden lg:flex fixed top-16 bottom-0 left-0 z-40 bg-[var(--theme-nav-bg,rgba(16,12,10,0.88))] backdrop-blur-[24px] backdrop-saturate-[130%] border-r border-[var(--glass-border)] flex-col overflow-hidden transition-[width,box-shadow,border-color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
        isExpanded ? "w-60" : "w-16",
        isExpanded && !isPinned
          ? "shadow-[0_20px_44px_rgba(0,0,0,0.45)] border-[var(--glass-border-hover)]"
          : "shadow-none"
      )}
    >
      {/* Subtle Cursor Spotlight (Desktop fine-pointer only) */}
      {canHover && isExpanded && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-px opacity-55 transition-opacity duration-300 z-0 overflow-hidden"
          style={{
            background:
              "radial-gradient(100px circle at var(--sx, 50%) var(--sy, 50%), color-mix(in srgb, var(--theme-accent, #D97706) 10%, transparent), transparent 75%)",
          }}
        />
      )}

      {/* ZONA 1: Workspace Header + SidebarSimple Panel Toggle */}
      <div
        className={cn(
          "relative z-10 shrink-0 flex items-center pt-3 pb-2",
          isExpanded ? "px-3.5 justify-between" : "px-2 justify-center"
        )}
      >
        {isExpanded && (
          <Link
            href="/dashboard"
            prefetch={false}
            className="flex items-center gap-2.5 min-w-0 rounded-xl px-1 py-1 hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent,#D97706)]"
          >
            <div className="w-7 h-7 rounded-lg bg-[var(--theme-accent,#D97706)] text-[var(--theme-fab-text,#0A0A0A)] flex items-center justify-center shrink-0 shadow-xs">
              <CheckSquare weight="fill" className="w-4 h-4" />
            </div>
            <div className="min-w-0 leading-tight">
              <span className="block font-heading text-sm font-bold text-[var(--text-primary)] tracking-tight truncate">
                MyTask
              </span>
            </div>
          </Link>
        )}

        <button
          type="button"
          onClick={() => {
            if (isPinned) {
              setIsHovered(false);
            }
            onTogglePin?.();
          }}
          aria-pressed={isPinned}
          aria-label={isPinned ? "Ciutkan sidebar" : "Pin sidebar melebar"}
          title={isPinned ? "Ciutkan sidebar" : "Pin sidebar melebar"}
          className={cn(
            "min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors duration-150 cursor-pointer active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent,#D97706)]",
            isPinned
              ? "text-[var(--text-primary)] bg-[var(--glass-bg)] border border-[var(--glass-border)]"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-bg)] border border-transparent hover:border-[var(--glass-border)]"
          )}
        >
          <SidebarSimple
            weight={isPinned ? "fill" : "duotone"}
            className="w-[18px] h-[18px]"
          />
        </button>
      </div>

      {/* ZONA 2: Area Kerja Scrollable (Menu Utama + Kategori Tugas) */}
      <div
        className={cn(
          "relative z-10 flex-1 min-h-0 overflow-y-auto overflow-x-hidden pb-3 [scrollbar-width:thin]",
          isExpanded ? "px-3" : "px-2"
        )}
      >
        {/* Menu Utama */}
        <nav className="space-y-1" aria-label="Menu Utama">
          {mainLinks.map((item, idx) => renderMainLink(item, idx))}
        </nav>

        {/* Kategori Tugas (Terpisah di bawah Menu Utama, tampil saat Sidebar diperluas) */}
        {isExpanded && (
          <div className="mt-5 pt-4 border-t border-[var(--glass-border)]/70">
            <div className="flex items-center justify-between gap-1 px-1 mb-1.5">
              <button
                type="button"
                onClick={() => setIsCategoriesOpen((prev) => !prev)}
                aria-expanded={isCategoriesOpen}
                className="flex items-center gap-1.5 min-h-[36px] px-1.5 rounded-lg text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer select-none min-w-0"
              >
                <CaretDown
                  weight="bold"
                  className={cn(
                    "w-3 h-3 shrink-0 transition-transform duration-200",
                    !isCategoriesOpen && "-rotate-90"
                  )}
                />
                <span className="truncate">Kategori Tugas</span>
              </button>

              <div className="flex items-center gap-0.5 shrink-0">
                <Link
                  href="/kategori"
                  prefetch={false}
                  aria-label="Kelola semua kategori"
                  title="Kelola Kategori"
                  onClick={() => {
                    setIsHovered(false);
                    setHoveredKey(null);
                  }}
                  className={cn(
                    "min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg transition-colors cursor-pointer",
                    isManageCategoriesActive
                      ? "text-[var(--theme-accent,#D97706)] bg-[var(--glass-bg)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-bg)]"
                  )}
                >
                  <FadersHorizontal
                    weight={isManageCategoriesActive ? "fill" : "duotone"}
                    className="w-3.5 h-3.5"
                  />
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setIsHovered(false);
                    onOpenAddCategory?.();
                  }}
                  aria-label="Tambah kategori baru"
                  title="Tambah Kategori"
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-bg)] transition-colors cursor-pointer active:scale-[0.95]"
                >
                  <Plus weight="bold" className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <AnimatePresence initial={false}>
              {isCategoriesOpen && (
                <motion.div
                  initial={shouldAnimate ? { opacity: 0, y: -4 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldAnimate ? { opacity: 0, y: -4 } : undefined}
                  transition={{ duration: 0.18, ease: SIDEBAR_EASE }}
                  className="space-y-0.5"
                >
                  {categories.length === 0 ? (
                    <div className="px-2.5 py-2 text-xs text-[var(--text-muted)] space-y-1.5">
                      <p className="leading-snug">Belum ada kategori tugas.</p>
                      <button
                        type="button"
                        onClick={() => onOpenAddCategory?.()}
                        className="text-xs font-semibold text-[var(--theme-accent,#D97706)] hover:underline cursor-pointer"
                      >
                        + Buat kategori pertama
                      </button>
                    </div>
                  ) : (
                    categories.map((cat) => {
                      const catIdStr = String(cat.id);
                      const isCatActive =
                        !isThemeModalOpen &&
                        pathname === "/tugas" &&
                        activeKategoriParam === catIdStr;
                      const catHoverKey = `cat-${catIdStr}`;
                      const isCatHovered = canHover && hoveredKey === catHoverKey;
                      const activeCount = categoryTaskCounts[cat.id] || 0;

                      return (
                        <Link
                          key={cat.id}
                          href={`/tugas?kategori=${catIdStr}`}
                          prefetch={false}
                          aria-current={isCatActive ? "page" : undefined}
                          onMouseEnter={canHover ? () => setHoveredKey(catHoverKey) : undefined}
                          onClick={() => {
                            setIsHovered(false);
                            setHoveredKey(null);
                          }}
                          className={cn(
                            "relative flex items-center justify-between min-h-[40px] px-3 py-1.5 rounded-xl text-[13px] font-medium transition-colors duration-150 group cursor-pointer active:scale-[0.98] select-none",
                            isCatActive
                              ? "text-[var(--text-primary)] font-semibold"
                              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          )}
                        >
                          {isCatActive && (
                            <ActiveHairlineSurface isExpanded={true} shouldAnimate={shouldAnimate} />
                          )}

                          {isCatHovered && !isCatActive && shouldAnimate && (
                            <HoverSurface isExpanded={true} />
                          )}

                          <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                            <span
                              aria-hidden="true"
                              className="w-2.5 h-2.5 rounded-[3px] shrink-0 transition-transform duration-150 group-hover:scale-110"
                              style={{ backgroundColor: cat.warna || "var(--theme-accent, #D97706)" }}
                            />
                            <span className="truncate">{cat.nama}</span>
                          </div>

                          {activeCount > 0 && (
                            <span
                              className={cn(
                                "relative z-10 font-mono text-[11px] font-medium ml-2 shrink-0 tabular-nums",
                                isCatActive ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"
                              )}
                            >
                              <NumberTicker value={activeCount} duration={380} />
                            </span>
                          )}
                        </Link>
                      );
                    })
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* ZONA 3: Sistem Bawah (Tema & Pengaturan terpisah bersih tanpa footer teks) */}
      <div
        className={cn(
          "relative z-10 shrink-0 border-t border-[var(--glass-border)]/70 py-2.5 space-y-1",
          isExpanded ? "px-3" : "px-2"
        )}
      >
        {/* Tema */}
        <div title={!isExpanded ? "Tema" : undefined}>
          <button
            type="button"
            onClick={() => {
              setIsHovered(false);
              setHoveredKey(null);
              openThemeModal();
            }}
            onMouseEnter={canHover ? () => setHoveredKey("tema") : undefined}
            className={cn(
              "w-full relative flex items-center min-h-[44px] py-2 rounded-xl text-sm font-medium transition-colors duration-150 group cursor-pointer active:scale-[0.98] select-none",
              isExpanded ? "px-3 justify-between" : "px-0 justify-center",
              isThemeModalOpen
                ? "text-[var(--text-primary)] font-semibold"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            )}
          >
            {isThemeModalOpen && (
              <ActiveHairlineSurface isExpanded={isExpanded} shouldAnimate={shouldAnimate} />
            )}

            {canHover && hoveredKey === "tema" && !isThemeModalOpen && shouldAnimate && (
              <HoverSurface isExpanded={isExpanded} />
            )}

            <div className={cn("relative z-10 flex items-center", !isExpanded && "justify-center w-full")}>
              <div className="shrink-0 w-7 h-7 flex items-center justify-center rounded-lg">
                <Swatches
                  weight={isThemeModalOpen ? "fill" : "duotone"}
                  className={cn(
                    "w-[18px] h-[18px] transition-colors duration-150",
                    isThemeModalOpen
                      ? "text-[var(--theme-accent,#D97706)]"
                      : "text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]"
                  )}
                />
              </div>
              {isExpanded && (
                <span className="whitespace-nowrap text-[13.5px] ml-2.5 select-none">
                  Tema
                </span>
              )}
            </div>
          </button>
        </div>

        {/* Pengaturan */}
        <div title={!isExpanded ? "Pengaturan" : undefined}>
          <Link
            href="/pengaturan"
            prefetch={false}
            aria-current={isSettingsActive ? "page" : undefined}
            onMouseEnter={canHover ? () => setHoveredKey("pengaturan") : undefined}
            onClick={() => {
              setIsHovered(false);
              setHoveredKey(null);
            }}
            className={cn(
              "relative flex items-center min-h-[44px] py-2 rounded-xl text-sm font-medium transition-colors duration-150 group cursor-pointer active:scale-[0.98] select-none",
              isExpanded ? "px-3 justify-between" : "px-0 justify-center",
              isSettingsActive && !isThemeModalOpen
                ? "text-[var(--text-primary)] font-semibold"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            )}
          >
            {isSettingsActive && !isThemeModalOpen && (
              <ActiveHairlineSurface isExpanded={isExpanded} shouldAnimate={shouldAnimate} />
            )}

            {canHover && hoveredKey === "pengaturan" && !isSettingsActive && shouldAnimate && (
              <HoverSurface isExpanded={isExpanded} />
            )}

            <div className={cn("relative z-10 flex items-center", !isExpanded && "justify-center w-full")}>
              <div className="shrink-0 w-7 h-7 flex items-center justify-center rounded-lg">
                <SlidersHorizontal
                  weight={isSettingsActive && !isThemeModalOpen ? "fill" : "duotone"}
                  className={cn(
                    "w-[18px] h-[18px] transition-colors duration-150",
                    isSettingsActive && !isThemeModalOpen
                      ? "text-[var(--theme-accent,#D97706)]"
                      : "text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]"
                  )}
                />
              </div>
              {isExpanded && (
                <span className="whitespace-nowrap text-[13.5px] ml-2.5 select-none">
                  Pengaturan
                </span>
              )}
            </div>
          </Link>
        </div>
      </div>
    </motion.aside>
  );
}

export default function Sidebar(props) {
  return (
    <Suspense
      fallback={
        <aside
          aria-hidden="true"
          className={cn(
            "hidden lg:flex fixed top-16 bottom-0 left-0 z-40 bg-[var(--theme-nav-bg,rgba(16,12,10,0.88))] border-r border-[var(--glass-border)]",
            props?.isPinned ? "w-60" : "w-16"
          )}
        />
      }
    >
      <SidebarContent {...props} />
    </Suspense>
  );
}
