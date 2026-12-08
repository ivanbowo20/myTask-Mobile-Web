'use client';

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CheckSquareOffset, UsersThree } from "@phosphor-icons/react";
import { useTasks } from "@/lib/task-context";
import { cn } from "@/lib/utils";

export default function TaskScopeSwitcher({ className }) {
  const pathname = usePathname();
  const { stats } = useTasks();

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
          "flex-1 sm:flex-initial min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-all duration-200 select-none active:scale-[0.97]",
          !isCollab
            ? "bg-[var(--theme-accent,#D97706)] text-[var(--theme-fab-text,#0A0A0A)] shadow-sm"
            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)]"
        )}
      >
        <CheckSquareOffset weight={!isCollab ? "fill" : "regular"} className="w-4 h-4 shrink-0" />
        <span>Tugas Saya</span>
      </Link>

      <Link
        href="/tugas/kolaborasi"
        prefetch={true}
        className={cn(
          "flex-1 sm:flex-initial min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-all duration-200 select-none active:scale-[0.97]",
          isCollab
            ? "bg-[var(--theme-accent,#D97706)] text-[var(--theme-fab-text,#0A0A0A)] shadow-sm"
            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)]"
        )}
      >
        <UsersThree weight={isCollab ? "fill" : "regular"} className="w-4 h-4 shrink-0" />
        <span>Kolaborasi</span>
        {collabBadge > 0 && (
          <span
            className={cn(
              "font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-md",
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
