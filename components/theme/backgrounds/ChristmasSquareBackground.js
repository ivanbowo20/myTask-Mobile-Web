'use client';

import { useEffect, useRef } from 'react';
import { buildStaticScene } from './christmas/staticScene';
import { createTrafficPool, updateAndDrawVehicles } from './christmas/vehicles';
import {
  drawTwinklingStars,
  drawBuildingDynamics,
  drawGarlandLights,
  drawTreeLightsAndStar,
  createSnowPool,
  updateAndDrawSnow,
} from './christmas/dynamicLayer';

/**
 * Menghitung tata letak grid piksel responsif untuk Desktop & Mobile:
 * - Desktop (>= 1024px): Pohon Natal tepat di tengah area konten kanan sidebar rail (64px).
 * - Mobile (< 1024px): Jalan raya & mobil diangkat di atas tinggi BottomNav (~92px) agar utuh.
 */
function computePixelLayout(viewportW, viewportH) {
  const isDesktop = viewportW >= 1024;
  const isMobile = !isDesktop;

  const pixelScale = isDesktop
    ? Math.max(3, Math.min(5, Math.round(viewportW / 320)))
    : Math.max(3, Math.min(4, Math.round(viewportW / 115)));

  const gridW = Math.max(90, Math.ceil(viewportW / pixelScale));
  const gridH = Math.max(120, Math.ceil(viewportH / pixelScale));

  // Kompensasi rail Sidebar kiri 64px di desktop -> pusat konten = width/2 + 32px
  const treeCenterX = isDesktop
    ? Math.round((viewportW / 2 + 32) / pixelScale)
    : Math.round(gridW / 2);

  // Di mobile, angkat jalan raya di atas tinggi BottomNav (64px + tombol FAB menonjol + ruang aman)
  const bottomNavClearanceGrid = isMobile ? Math.ceil(92 / pixelScale) : 0;
  const roadHeight = isMobile ? 24 : 26;
  const roadTopY = Math.max(
    Math.round(gridH * 0.55),
    gridH - bottomNavClearanceGrid - roadHeight
  );

  const plazaHeight = isMobile ? 12 : 14;
  const plazaTopY = roadTopY - plazaHeight;
  const treeBaseY = roadTopY - 2;

  const treeHeight = isDesktop
    ? Math.round(gridH * 0.56)
    : Math.min(Math.round(gridH * 0.40), Math.round(gridW * 0.90));
  const treeHalfWidth = Math.max(
    18,
    Math.round(treeHeight * (isDesktop ? 0.38 : 0.42))
  );

  return {
    isDesktop,
    isMobile,
    pixelScale,
    gridW,
    gridH,
    treeCenterX,
    roadHeight,
    roadTopY,
    plazaTopY,
    treeBaseY,
    treeHeight,
    treeHalfWidth,
  };
}

/**
 * ChristmasSquareBackground — Pure Offscreen-Cached Canvas 2D Modular Engine.
 * - 0% React re-render loop saat animasi berjalan.
 * - Imunitas penuh terhadap fluktuasi tinggi URL address bar di mobile.
 * - Statis elegan saat `prefers-reduced-motion: reduce` aktif.
 * - Auto-pause saat tab browser disembunyikan (`document.hidden`).
 */
export default function ChristmasSquareBackground() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return undefined;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return undefined;

    const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let isReducedMotion = Boolean(motionQuery?.matches);

    let lastWidth = window.innerWidth || 1280;
    let lastHeight = window.innerHeight || 800;

    let layout = null;
    let staticScene = null;
    let vehicles = [];
    let snowFlakes = [];
    let rafId = 0;
    let lastFrameTime = performance.now();
    let elapsedSec = 12; // Mulai di fase visual yang sudah hidup dan seimbang

    const rebuildScene = (w, h) => {
      layout = computePixelLayout(w, h);
      canvas.width = layout.gridW;
      canvas.height = layout.gridH;
      ctx.imageSmoothingEnabled = false;

      staticScene = buildStaticScene(layout.gridW, layout.gridH, layout);
      vehicles = createTrafficPool(layout.gridW, layout);
      snowFlakes = createSnowPool(layout.gridW, layout.gridH, layout.isMobile);
    };

    const drawFrame = (dt, timeSec) => {
      if (!staticScene || !layout) return;

      // 1. Salin bitmap latar statis hasil offscreen cache dalam 1 operasi GPU cepat
      ctx.drawImage(staticScene.canvas, 0, 0);

      // 2. Render elemen cahaya & atmosfer dinamis
      const { anchors } = staticScene;
      drawTwinklingStars(ctx, anchors.stars, timeSec);
      drawBuildingDynamics(ctx, anchors, timeSec);
      drawGarlandLights(ctx, anchors.garlandBulbs, timeSec);
      drawTreeLightsAndStar(ctx, anchors.starAnchor, anchors.treeLights, timeSec);

      // 3. Render lalu lintas 2 arah (Taksi NYC, Sedan 3 warna, Bus Kota Malam)
      updateAndDrawVehicles(ctx, vehicles, dt, layout.gridW, isReducedMotion);

      // 4. Render salju 3 kedalaman di lapisan paling depan
      updateAndDrawSnow(
        ctx,
        snowFlakes,
        dt,
        timeSec,
        layout.gridW,
        layout.gridH,
        isReducedMotion
      );
    };

    const isLowEndHardware =
      (typeof navigator !== 'undefined' &&
        typeof navigator.hardwareConcurrency === 'number' &&
        navigator.hardwareConcurrency <= 4) ||
      (typeof navigator !== 'undefined' &&
        typeof navigator.deviceMemory === 'number' &&
        navigator.deviceMemory <= 2);

    const loop = (now) => {
      if (isReducedMotion) return;

      if (document.hidden) {
        lastFrameTime = now;
        rafId = requestAnimationFrame(loop);
        return;
      }

      // 30 FPS adaptif di HP & perangkat low-end (Infinix Smart 6) agar hemat CPU/GPU tanpa pause saat scroll
      const useAdaptive30Fps = Boolean(layout?.isMobile || isLowEndHardware);
      const minFrameIntervalMs = useAdaptive30Fps ? 33.0 : 0;
      const elapsedMs = now - lastFrameTime;

      if (minFrameIntervalMs > 0 && elapsedMs < minFrameIntervalMs) {
        rafId = requestAnimationFrame(loop);
        return;
      }

      const rawDelta = elapsedMs / 1000;
      const dt = Math.min(Math.max(rawDelta, 0), 0.1);
      lastFrameTime = now;
      elapsedSec += dt;

      drawFrame(dt, elapsedSec);
      rafId = requestAnimationFrame(loop);
    };

    const startOrRenderStatic = () => {
      cancelAnimationFrame(rafId);
      if (isReducedMotion) {
        drawFrame(0, elapsedSec);
      } else {
        lastFrameTime = performance.now();
        drawFrame(0, elapsedSec);
        rafId = requestAnimationFrame(loop);
      }
    };

    const handleResize = () => {
      const nextW = window.innerWidth || 1280;
      const nextH = window.innerHeight || 800;
      const isMob = nextW < 1024;

      // Imunitas terhadap URL address bar mobile saat scroll
      if (isMob && nextW === lastWidth && Math.abs(nextH - lastHeight) < 120) {
        return;
      }

      lastWidth = nextW;
      lastHeight = nextH;
      rebuildScene(nextW, nextH);
      startOrRenderStatic();
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        lastFrameTime = performance.now();
      }
    };

    const handleMotionChange = (e) => {
      isReducedMotion = Boolean(e.matches);
      startOrRenderStatic();
    };

    rebuildScene(lastWidth, lastHeight);
    startOrRenderStatic();

    window.addEventListener('resize', handleResize, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);
    if (motionQuery?.addEventListener) {
      motionQuery.addEventListener('change', handleMotionChange);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (motionQuery?.removeEventListener) {
        motionQuery.removeEventListener('change', handleMotionChange);
      }
    };
  }, []);

  return (
    <div
      className="fixed inset-0 pointer-events-none select-none overflow-hidden bg-[#080E1E]"
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
        style={{ imageRendering: 'pixelated' }}
      />
    </div>
  );
}
