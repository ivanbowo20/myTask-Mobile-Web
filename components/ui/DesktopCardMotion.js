'use client';

import { useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useMotionTier } from '@/lib/use-desktop-motion';
import { cn } from '@/lib/utils';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const MOTION_MEDIA_QUERY = '(prefers-reduced-motion: no-preference)';

/**
 * DesktopStaggerGroup
 *
 * Orkestrator GSAP + ScrollTrigger dengan Tiered Motion (Snappy Premium 70ms):
 * - Desktop & Tablet ('full', >= 768px termasuk Advan Sketsa 3 Portrait/Landscape):
 *   opacity 0->1, y 16->0, scale 0.98->1, jeda 70ms, durasi 0.34s (total above-fold < 0.65s).
 * - Smartphone ('lite', < 768px): opacity 0->1, y 10->0, scale 0.99->1, GPU-only ringan.
 * - Kartu di bawah fold memakai ScrollTrigger.batch (once: true) saat discroll masuk layar.
 * - replayKey memutar ulang stagger halus saat filter / kategori / paginasi berubah.
 */
export function DesktopStaggerGroup({
  children,
  className = '',
  replayKey = 'default',
  stagger = 0.07,
  duration = 0.34,
  yOffset = 16,
  initialScale = 0.98,
  delay = 0,
  itemSelector = ':scope > [data-card-reveal]',
  ...rest
}) {
  const { shouldAnimate, isFullMotion } = useMotionTier();
  const containerRef = useRef(null);

  useIsomorphicLayoutEffect(() => {
    const container = containerRef.current;
    if (!container || !shouldAnimate) return undefined;

    let safetyTimer = null;
    let rafId = null;
    const mm = gsap.matchMedia();

    const activeY = isFullMotion ? yOffset : Math.min(yOffset, 10);
    const activeScale = isFullMotion ? initialScale : Math.max(initialScale, 0.99);
    const activeDuration = isFullMotion ? duration : Math.min(duration, 0.24);
    const activeDelay = isFullMotion ? Math.min(delay, 0.24) : Math.min(delay, 0.12);

    mm.add(MOTION_MEDIA_QUERY, () => {
      const items = Array.from(container.querySelectorAll(itemSelector));
      if (items.length === 0) return undefined;

      const viewportH = window.innerHeight || 900;
      const aboveFold = [];
      const belowFold = [];

      for (const el of items) {
        const rect = el.getBoundingClientRect();
        if (rect.bottom > 0 && rect.top < viewportH * 0.96) {
          aboveFold.push(el);
        } else if (rect.top >= viewportH * 0.96) {
          belowFold.push(el);
        }
      }

      // Jaga total durasi cascade above-the-fold tetap snappy (< 0.65s)
      const maxSpread = isFullMotion ? 0.32 : 0.22;
      const activeStagger = isFullMotion
        ? Math.min(stagger, maxSpread / Math.max(aboveFold.length - 1, 1))
        : Math.min(stagger, maxSpread / Math.max(aboveFold.length - 1, 1), 0.045);

      if (aboveFold.length > 0) {
        gsap.fromTo(
          aboveFold,
          {
            autoAlpha: 0,
            y: activeY,
            scale: activeScale,
            willChange: 'transform, opacity',
          },
          {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: activeDuration,
            delay: activeDelay,
            stagger: { each: activeStagger, from: 'start' },
            ease: 'power3.out',
            overwrite: 'auto',
            clearProps: 'transform,opacity,visibility,willChange',
          }
        );
      }

      if (belowFold.length > 0) {
        const batchStagger = isFullMotion ? Math.min(stagger, 0.07) : 0.045;
        gsap.set(belowFold, {
          autoAlpha: 0,
          y: activeY,
          scale: activeScale,
        });

        ScrollTrigger.batch(belowFold, {
          once: true,
          start: 'top 92%',
          onEnter: (batch) => {
            gsap.to(batch, {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: activeDuration,
              stagger: { each: batchStagger, from: 'start' },
              ease: 'power3.out',
              overwrite: 'auto',
              clearProps: 'transform,opacity,visibility,willChange',
            });
          },
        });

        rafId = requestAnimationFrame(() => {
          ScrollTrigger.refresh();
        });
      }

      // Anti-blank safety watchdog: pastikan elemen dalam layar tidak pernah macet di opacity 0
      safetyTimer = window.setTimeout(() => {
        const currentViewportH = window.innerHeight || 900;
        const stuckItems = items.filter((el) => {
          const rect = el.getBoundingClientRect();
          if (rect.top > currentViewportH + 40) return false;
          const computedOpacity = parseFloat(window.getComputedStyle(el).opacity);
          return Number.isFinite(computedOpacity) && computedOpacity < 0.5;
        });

        if (stuckItems.length > 0) {
          gsap.to(stuckItems, {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: 0.2,
            ease: 'power2.out',
            overwrite: 'auto',
            clearProps: 'transform,opacity,visibility,willChange',
          });
        }
      }, 900);

      return () => {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        if (safetyTimer) {
          window.clearTimeout(safetyTimer);
          safetyTimer = null;
        }
      };
    });

    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      if (safetyTimer) {
        window.clearTimeout(safetyTimer);
      }
      mm.revert();
    };
  }, [shouldAnimate, isFullMotion, replayKey, stagger, duration, yOffset, initialScale, delay, itemSelector]);

  return (
    <div ref={containerRef} className={className} {...rest}>
      {children}
    </div>
  );
}

/**
 * DesktopCardHover
 *
 * Pembungkus kartu hybrid berbasis kemampuan pointer (canHover):
 * - Lapisan luar selalu membawa atribut [data-card-reveal] untuk GSAP stagger 70ms di Desktop, Tablet, & Mobile.
 * - Perangkat Mouse/Trackpad (`canHover: true`): Framer Motion whileHover={{ y: -4 }} + rim glow 1.5px mengikuti kursor.
 * - Perangkat Layar Sentuh (`canHover: false`, misal Advan Sketsa 3 Portrait/Landscape & HP):
 *   Nol listener mouse / hover lengket, diganti tactile press ringan GPU-only (`active:scale-[0.985]`).
 */
export function DesktopCardHover({
  children,
  className = '',
  innerClassName = '',
  hoverY = -4,
  roundedClass = 'rounded-2xl',
  enableGlow = true,
  enableHover = true,
  enableReveal = true,
  ...rest
}) {
  const { shouldAnimate, canHover } = useMotionTier();
  const cardRef = useRef(null);

  const handleMouseMove = useCallback(
    (e) => {
      if (!canHover || !enableGlow || !cardRef.current) return;
      const rect = cardRef.current.getBoundingClientRect();
      cardRef.current.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      cardRef.current.style.setProperty('--my', `${e.clientY - rect.top}px`);
    },
    [canHover, enableGlow]
  );

  if (!canHover) {
    return (
      <div
        data-card-reveal={enableReveal && shouldAnimate ? '' : undefined}
        className={cn(
          'h-full w-full transition-transform duration-150 ease-out active:scale-[0.985]',
          className
        )}
        {...rest}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      data-card-reveal={enableReveal ? '' : undefined}
      className={cn('h-full w-full', className)}
      {...rest}
    >
      <motion.div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        whileHover={enableHover ? { y: hoverY } : undefined}
        transition={{
          type: 'spring',
          stiffness: 420,
          damping: 28,
          mass: 0.7,
        }}
        className={cn('group/card relative h-full w-full', roundedClass, innerClassName)}
      >
        {/* 1.5px Cursor-Following Theme Accent Rim Glow (0 React re-renders via CSS custom properties) */}
        {enableGlow && (
          <div
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute inset-0 z-30 opacity-0 group-hover/card:opacity-100 transition-opacity duration-300',
              roundedClass
            )}
            style={{
              padding: '1.5px',
              background:
                'radial-gradient(240px circle at var(--mx, 50%) var(--my, 50%), var(--theme-accent, #D97706), var(--theme-glow, rgba(217,119,6,0.35)) 42%, transparent 72%)',
              WebkitMask:
                'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
              WebkitMaskComposite: 'xor',
              maskComposite: 'exclude',
            }}
          />
        )}

        {/* Ambient Soft Outer Glow on Hover */}
        {enableGlow && (
          <div
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute -inset-px z-0 opacity-0 group-hover/card:opacity-100 transition-opacity duration-300',
              roundedClass
            )}
            style={{
              boxShadow:
                '0 14px 32px -10px rgba(0, 0, 0, 0.35), 0 0 22px -6px var(--theme-glow, rgba(217,119,6,0.4))',
            }}
          />
        )}

        <div className="relative z-10 h-full w-full">{children}</div>
      </motion.div>
    </div>
  );
}
