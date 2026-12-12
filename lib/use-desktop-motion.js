'use client';

import { useSyncExternalStore } from 'react';

/**
 * Hook pendeteksi tier animasi berbasis perangkat & preferensi aksesibilitas.
 * - 'none': SSR atau prefers-reduced-motion: reduce
 * - 'lite': Mobile & Tablet portrait (< 1024px, misal Advan Sketsa 3) — GPU-only ringan
 * - 'full': Desktop & Tablet landscape (>= 1024px) — animasi penuh & interaksi hover
 *
 * Menggunakan React 19 useSyncExternalStore dengan primitive snapshot stabil
 * untuk zero hydration tearing dan zero re-render palsu.
 */
function subscribe(callback) {
  if (typeof window === 'undefined') return () => {};
  const desktopQuery = window.matchMedia('(min-width: 1024px)');
  const tabletQuery = window.matchMedia('(min-width: 768px)');
  const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  desktopQuery.addEventListener('change', callback);
  tabletQuery.addEventListener('change', callback);
  reduceMotionQuery.addEventListener('change', callback);

  return () => {
    desktopQuery.removeEventListener('change', callback);
    tabletQuery.removeEventListener('change', callback);
    reduceMotionQuery.removeEventListener('change', callback);
  };
}

function getMotionSnapshot() {
  if (typeof window === 'undefined') return 'none';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'none';
  const isDesktop = window.matchMedia('(min-width: 1024px)').matches;
  if (isDesktop) return 'full';
  const isTablet = window.matchMedia('(min-width: 768px)').matches;
  return isTablet ? 'lite-tablet' : 'lite';
}

function getServerSnapshot() {
  return 'none';
}

export function useMotionTier() {
  const snapshot = useSyncExternalStore(subscribe, getMotionSnapshot, getServerSnapshot);
  const tier = snapshot === 'full' ? 'full' : snapshot === 'none' ? 'none' : 'lite';

  return {
    tier,
    shouldAnimate: snapshot !== 'none',
    isDesktop: snapshot === 'full',
    isTablet: snapshot === 'lite-tablet',
    isTabletOrAbove: snapshot === 'full' || snapshot === 'lite-tablet',
    prefersReduced: snapshot === 'none',
  };
}

export function useDesktopMotion() {
  const snapshot = useSyncExternalStore(subscribe, getMotionSnapshot, getServerSnapshot);
  return snapshot === 'full';
}
