'use client';

import React, { Component, Suspense, useState, useEffect, useContext, useMemo, useCallback } from "react";
import { usePathname } from "next/navigation";
import { LayoutRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { AnimatePresence, motion, useIsPresent } from "framer-motion";
import Navbar from "@/components/layout/Navbar";
import Sidebar from "@/components/layout/Sidebar";
import BottomNav from "@/components/layout/BottomNav";
import AddTaskModal from "@/components/tugas/AddTaskModal";
import EditTaskModal from "@/components/tugas/EditTaskModal";
import ShareTaskModal from "@/components/tugas/ShareTaskModal";
import AddCategoryModal from "@/components/kategori/AddCategoryModal";
import EditCategoryModal from "@/components/kategori/EditCategoryModal";
import AddNotebookModal from "@/components/notebook/AddNotebookModal";
import EditNotebookModal from "@/components/notebook/EditNotebookModal";
import NotebookPreviewModal from "@/components/notebook/NotebookPreviewModal";
import TopProgressBar from "@/components/ui/TopProgressBar";
import PwaInstallPrompt from "@/components/pwa/PwaInstallPrompt";
import WhatsNewModal from "@/components/layout/WhatsNewModal";
import { useTasks } from "@/lib/task-context";
import { useNotebooks } from "@/lib/notebook-context";
import { useTheme } from "@/lib/theme-context";
import { useMotionTier } from "@/lib/use-desktop-motion";
import { WHATS_NEW_STORAGE_KEY, OPEN_WHATS_NEW_EVENT } from "@/lib/app-meta";

const PAGE_EASE = [0.16, 1, 0.3, 1];

/**
 * Menjaga subtree halaman lama tetap utuh selama animasi keluar AnimatePresence
 * ketika Next.js App Router berpindah route.
 */
function FrozenRouter({ children }) {
  const context = useContext(LayoutRouterContext);
  const isPresent = useIsPresent();
  const [frozenContext, setFrozenContext] = useState(context);

  useEffect(() => {
    if (isPresent && context !== frozenContext) {
      setFrozenContext(context);
    }
  }, [isPresent, context, frozenContext]);

  if (!LayoutRouterContext) {
    return children;
  }

  const activeContext = isPresent ? context : frozenContext;
  return (
    <LayoutRouterContext.Provider value={activeContext}>
      {children}
    </LayoutRouterContext.Provider>
  );
}

/**
 * Error boundary ringan untuk melindungi aplikasi dari kegagalan render modal
 * saat perangkat berada dalam kondisi offline.
 */
class SafeModalBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.warn("[SafeModalBoundary] Gagal me-render modal saat offline:", error);
  }

  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

export default function DashboardShell({ children }) {
  const pathname = usePathname();
  const { shouldAnimate, isFullMotion } = useMotionTier();
  const { openThemeModal } = useTheme();
  const {
    tasks,
    categories,
    stats,
    user,
    addTask,
    updateTask,
    addCategory,
    updateCategory,
    isAddTaskOpen,
    closeAddTask,
    openAddTask,
    editingTask,
    closeEditTask,
    sharingTask,
    closeShareTask,
    collabNotifications,
    respondCollabInvite,
    respondJoinRequest,
    isAddCategoryOpen,
    closeAddCategory,
    openAddCategory,
    editingCategory,
    closeEditCategory,
    toggleComplete,
  } = useTasks();

  let notebookContext = null;
  try {
    notebookContext = useNotebooks();
  } catch (e) {
    // Graceful fallback if rendered outside NotebookProvider
  }

  const isAddNotebookOpen = notebookContext?.isAddOpen;
  const closeAddNotebook = notebookContext?.closeAddNotebook;
  const editingNotebook = notebookContext?.editingNotebook;
  const closeEditNotebook = notebookContext?.closeEditNotebook;
  const previewNotebook = notebookContext?.previewNotebook;
  const closePreviewNotebook = notebookContext?.closePreviewNotebook;
  const openEditNotebook = notebookContext?.openEditNotebook;
  const notebookTotal = notebookContext?.stats?.total || 0;

  // Mount pengumuman pembaruan v1.5.0 hanya 1x per browser, plus dukungan buka ulang dari Pengaturan
  const [isWhatsNewOpen, setIsWhatsNewOpen] = useState(false);
  const [isSidebarPinned, setIsSidebarPinned] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    let timerId = null;
    try {
      const seen = localStorage.getItem(WHATS_NEW_STORAGE_KEY);
      if (seen !== "true") {
        timerId = setTimeout(() => {
          try {
            localStorage.setItem(WHATS_NEW_STORAGE_KEY, "true");
          } catch (_) {}
          setIsWhatsNewOpen(true);
        }, 900);
      }
      const savedPin = localStorage.getItem("mytask_sidebar_pinned");
      if (savedPin === "true") {
        setIsSidebarPinned(true);
      }
    } catch (_) {}

    const handleManualOpen = () => {
      setIsWhatsNewOpen(true);
    };

    window.addEventListener(OPEN_WHATS_NEW_EVENT, handleManualOpen);
    return () => {
      if (timerId) clearTimeout(timerId);
      window.removeEventListener(OPEN_WHATS_NEW_EVENT, handleManualOpen);
    };
  }, []);

  const handleCloseWhatsNew = useCallback(() => {
    try {
      localStorage.setItem(WHATS_NEW_STORAGE_KEY, "true");
    } catch (_) {}
    setIsWhatsNewOpen(false);
  }, []);

  const handleOpenThemeFromWhatsNew = useCallback(() => {
    handleCloseWhatsNew();
    openThemeModal();
  }, [handleCloseWhatsNew, openThemeModal]);

  const handleToggleSidebarPin = useCallback(() => {
    setIsSidebarPinned((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("mytask_sidebar_pinned", next ? "true" : "false");
      } catch (_) {}
      return next;
    });
  }, []);

  const categoryTaskCounts = useMemo(() => {
    const counts = {};
    for (const task of tasks) {
      if (!task.selesai && task.kategoriId) {
        counts[task.kategoriId] = (counts[task.kategoriId] || 0) + 1;
      }
    }
    return counts;
  }, [tasks]);

  return (
    <div className="min-h-[100dvh] flex flex-col overflow-x-clip">
      {/* Top Global Navigation Progress Bar (Suspense-guarded for useSearchParams) */}
      <Suspense fallback={null}>
        <TopProgressBar />
      </Suspense>

      {/* Top Navbar */}
      <Navbar
        user={user}
        onOpenAddTask={openAddTask}
        overdueTasks={stats.overdueList}
        todayTasks={stats.todayList}
        upcomingTasks={stats.upcomingList}
        categories={categories}
        onMarkDone={toggleComplete}
        collabNotifications={collabNotifications}
        onRespondCollabInvite={respondCollabInvite}
        onRespondJoinRequest={respondJoinRequest}
      />

      <div className="flex-1 flex pt-[calc(4rem+env(safe-area-inset-top,0px))]">
        {/* Left Sidebar (Desktop & Tablet Landscape >= 1024px) */}
        <Sidebar
          badges={{
            total: stats.total,
            kolaborasi: (stats.shared || 0) + (stats.collabNotifCount || 0),
            hariIni: stats.today,
            penting: stats.important,
            selesai: stats.completed,
            kategori: categories.length,
            notifikasi: stats.overdue + stats.today + (stats.collabNotifCount || 0),
            notebook: notebookTotal,
          }}
          categories={categories}
          categoryTaskCounts={categoryTaskCounts}
          onOpenAddCategory={openAddCategory}
          isPinned={isSidebarPinned}
          onTogglePin={handleToggleSidebarPin}
        />

        {/* Main Workspace Content (Rail lg:ml-16 atau Push-Content lg:ml-60 saat Sidebar di-pin) */}
        <main
          className={`flex-1 ${
            isSidebarPinned ? "lg:ml-60" : "lg:ml-16"
          } min-w-0 p-4 sm:p-6 lg:p-8 pb-[calc(5rem+env(safe-area-inset-bottom,0px))] lg:pb-8 overflow-y-auto transition-[margin] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]`}
        >
          <div className="max-w-6xl mx-auto">
            {shouldAnimate ? (
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={pathname}
                  initial={{
                    opacity: 0,
                    y: isFullMotion ? 12 : 8,
                    scale: isFullMotion ? 0.985 : 0.992,
                  }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    scale: 1,
                    transition: { duration: isFullMotion ? 0.24 : 0.19, ease: PAGE_EASE },
                  }}
                  exit={{
                    opacity: 0,
                    y: isFullMotion ? -6 : -4,
                    scale: isFullMotion ? 0.992 : 0.996,
                    transition: { duration: 0.12, ease: [0.4, 0, 1, 1] },
                  }}
                  className="w-full"
                >
                  <FrozenRouter>{children}</FrozenRouter>
                </motion.div>
              </AnimatePresence>
            ) : (
              <div className="w-full">{children}</div>
            )}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (5 slots with prominent center add) */}
      <BottomNav onOpenAddTask={openAddTask} />

      {/* Global Task & Category Modals */}
      <AddTaskModal
        isOpen={isAddTaskOpen}
        onClose={closeAddTask}
        categories={categories}
        onAddTask={addTask}
        onOpenAddCategory={openAddCategory}
      />

      <EditTaskModal
        isOpen={Boolean(editingTask)}
        onClose={closeEditTask}
        task={editingTask}
        categories={categories}
        onUpdateTask={updateTask}
        onOpenAddCategory={openAddCategory}
      />

      <SafeModalBoundary>
        {Boolean(sharingTask) && (
          <ShareTaskModal
            isOpen={Boolean(sharingTask)}
            onClose={closeShareTask}
            task={sharingTask}
          />
        )}
      </SafeModalBoundary>

      <AddCategoryModal
        isOpen={isAddCategoryOpen}
        onClose={closeAddCategory}
        onAdd={addCategory}
      />

      <EditCategoryModal
        isOpen={Boolean(editingCategory)}
        onClose={closeEditCategory}
        kategori={editingCategory}
        onUpdate={updateCategory}
      />

      {/* Global Notebook Modals (Mounted only on-demand with SafeModalBoundary protection) */}
      <SafeModalBoundary>
        {Boolean(isAddNotebookOpen) && (
          <AddNotebookModal
            isOpen={Boolean(isAddNotebookOpen)}
            onClose={closeAddNotebook || (() => {})}
          />
        )}

        {Boolean(previewNotebook) && (
          <NotebookPreviewModal
            isOpen={Boolean(previewNotebook)}
            onClose={closePreviewNotebook || (() => {})}
            notebook={previewNotebook}
            onEdit={(nb) => {
              if (closePreviewNotebook) closePreviewNotebook();
              if (openEditNotebook) openEditNotebook(nb);
            }}
          />
        )}

        {Boolean(editingNotebook) && (
          <EditNotebookModal
            isOpen={Boolean(editingNotebook)}
            onClose={closeEditNotebook || (() => {})}
            notebook={editingNotebook}
          />
        )}

        {/* One-Time Release Highlight Modal (v1.5.0) */}
        <WhatsNewModal
          isOpen={isWhatsNewOpen}
          onClose={handleCloseWhatsNew}
          onOpenThemePicker={handleOpenThemeFromWhatsNew}
        />
      </SafeModalBoundary>

      {/* Floating In-App PWA Install Prompt (Android & iOS) */}
      <PwaInstallPrompt />
    </div>
  );
}
