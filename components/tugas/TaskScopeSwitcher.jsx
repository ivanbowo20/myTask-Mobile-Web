'use client';

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { CheckSquareOffset, UsersThree } from "@phosphor-icons/react";
import { useTasks } from "@/lib/task-context";
import { useMotionTier } from "@/lib/use-desktop-motion";
import { cn } from "@/lib/utils";

export default function TaskScopeSwitcher({ className }) {
  const pathname = usePathname();
  const { stats } = useTasks();
  const { shouldAnimate } = useMotionTier();

  const isCollab = pathname.startsWith("/tugas/kolaborasi");
  const collabBadge = (stats?.shared || 0) + (stats?.collabNotifCount || 0);

  return (
    <nav
      aria-label="Pilih ruang tugas"
      className={cn(
        "inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] w-full sm:w-fit shrink-0",
        className
      )}
    >
      <Link
        href="/tugas"
        prefetch={true}
        className={cn(
          "relative flex-1 sm:flex-initial min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-200 select-none active:scale-[0.97]",
          !isCollab
            ? "text-[var(--theme-fab-text,#0A0A0A)]"
            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)]"
        )}
      >
        {!isCollab && (
          shouldAnimate ? (
            <motion.div
              layoutId="task-scope-active-pill"
              className="absolute inset-0 rounded-lg bg-[var(--theme-accent,#D97706)] shadow-sm pointer-events-none"
              transition={{ type: "spring", stiffness: 380, damping: 30, mass: 0.85 }}
            />
          ) : (
            <div className="absolute inset-0 rounded-lg bg-[var(--theme-accent,#D97706)] shadow-sm pointer-events-none" />
          )
        )}
        <CheckSquareOffset weight={!isCollab ? "fill" : "regular"} className="relative z-10 w-4 h-4 shrink-0" />
        <span className="relative z-10">Tugas Saya</span>
      </Link>

      <Link
        href="/tugas/kolaborasi"
        prefetch={true}
        className={cn(
          "relative flex-1 sm:flex-initial min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-200 select-none active:scale-[0.97]",
          isCollab
            ? "text-[var(--theme-fab-text,#0A0A0A)]"
            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)]"
        )}
      >
        {isCollab && (
          shouldAnimate ? (
            <motion.div
              layoutId="task-scope-active-pill"
              className="absolute inset-0 rounded-lg bg-[var(--theme-accent,#D97706)] shadow-sm pointer-events-none"
              transition={{ type: "spring", stiffness: 380, damping: 30, mass: 0.85 }}
            />
          ) : (
            <div className="absolute inset-0 rounded-lg bg-[var(--theme-accent,#D97706)] shadow-sm pointer-events-none" />
          )
        )}
        <UsersThree weight={isCollab ? "fill" : "regular"} className="relative z-10 w-4 h-4 shrink-0" />
        <span className="relative z-10">Kolaborasi</span>
        {collabBadge > 0 && (
          <span
            className={cn(
              "relative z-10 font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-md",
              isCollab
                ? "bg-black/20 text-current"
                : "bg-[var(--theme-glow-subtle)] text-[var(--theme-accent,#D97706)]"
            )}
          >
            {collabBadge}
          </span>
        )}
      </Link>
    </nav>
  );
}
