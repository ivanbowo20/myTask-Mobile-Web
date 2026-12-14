'use client';

import { useSyncExternalStore } from 'react';

/**
 * Hook pendeteksi kapabilitas animasi berbasis perangkat, orientasi, pointer & aksesibilitas.
 *
 * Memisahkan kelas performa visual (motionTier) dari kemampuan kursor (canHover):
 * - 'none': SSR atau prefers-reduced-motion: reduce (aksesibilitas ketat)
 * - 'lite': Smartphone (< 768px) — GPU-only fade + slide + scale halus cepat
 * - 'full': Tablet (>= 768px, termasuk Advan Sketsa 3 Portrait 800px & Landscape 1280px)
 *           dan Desktop (>= 1024px) — full stagger 70ms, scale 0.98->1, & transisi penuh.
 *
 * `canHover` bernilai true HANYA bila perangkat memiliki pointer presisi (mouse/trackpad)
 * sehingga layar sentuh tablet Landscape tidak mengalami efek hover lengket / cursor glow.
 *
 * Menggunakan React 19 useSyncExternalStore dengan primitive snapshot stabil
 * untuk zero hydration tearing dan zero re-render palsu.
 */
function subscribe(callback) {
  if (typeof window === 'undefined') return () => {};
  const desktopQuery = window.matchMedia('(min-width: 1024px)');
  const tabletQuery = window.matchMedia('(min-width: 768px)');
  const hoverQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
  const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  desktopQuery.addEventListener('change', callback);
  tabletQuery.addEventListener('change', callback);
  hoverQuery.addEventListener('change', callback);
  reduceMotionQuery.addEventListener('change', callback);

  return () => {
    desktopQuery.removeEventListener('change', callback);
    tabletQuery.removeEventListener('change', callback);
    hoverQuery.removeEventListener('change', callback);
    reduceMotionQuery.removeEventListener('change', callback);
  };
}

function getMotionSnapshot() {
  if (typeof window === 'undefined') return 'none|0|mobile';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return 'none|0|reduced';
  }
  const isDesktopLayout = window.matchMedia('(min-width: 1024px)').matches;
  const isTabletLayout = window.matchMedia('(min-width: 768px)').matches;
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches ? '1' : '0';

  if (isDesktopLayout) {
    return `full|${canHover}|desktop`;
  }
  if (isTabletLayout) {
    return `full|${canHover}|tablet`;
  }
  return `lite|${canHover}|mobile`;
}

function getServerSnapshot() {
  return 'none|0|mobile';
}

export function useMotionTier() {
  const snapshot = useSyncExternalStore(subscribe, getMotionSnapshot, getServerSnapshot);
  const [tier, hoverFlag, layout] = snapshot.split('|');
  const canHover = hoverFlag === '1' && tier !== 'none';
  const isDesktopLayout = layout === 'desktop';
  const isTabletLayout = layout === 'tablet';
  const isFullMotion = tier === 'full';

  return {
    tier,
    shouldAnimate: tier !== 'none',
    isFullMotion,
    canHover,
    isTouchDevice: !canHover,
    isDesktop: isDesktopLayout && tier !== 'none',
    isDesktopHover: isDesktopLayout && canHover,
    isTablet: isTabletLayout && tier !== 'none',
    isTabletOrAbove: (isDesktopLayout || isTabletLayout) && tier !== 'none',
    prefersReduced: tier === 'none',
  };
}

export function useDesktopMotion() {
  const { isDesktopHover } = useMotionTier();
  return isDesktopHover;
}
