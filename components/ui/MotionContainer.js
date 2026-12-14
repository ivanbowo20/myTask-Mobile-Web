'use client';

import { useRef, useEffect, useLayoutEffect } from 'react';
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
 * MotionContainer
 *
 * Pembungkus section/panel berbasis GSAP dengan Tiered Motion (Snappy Premium 70ms):
 * - Desktop & Tablet ('full', >= 768px termasuk Advan Sketsa 3 Portrait/Landscape):
 *   Fade-in (opacity 0->1) + slide up (y 16->0) + scale (0.98->1),
 *   stagger 70ms per level delay, plus ScrollTrigger once untuk elemen di bawah fold.
 * - Smartphone ('lite', < 768px): Fade-in + slide tipis (y 10->0) + scale halus (0.99->1) GPU-only.
 * - Reduced Motion ('none'): Kontainer <div> statis murni tanpa animasi.
 */
export default function MotionContainer({
  children,
  delay = 0,
  duration = 0.34,
  className = '',
  gradient = true,
  yOffset = 16,
  initialScale = 0.98,
  overflowVisible = false,
  animateEntrance = true,
  ...props
}) {
  const { shouldAnimate, isFullMotion, canHover } = useMotionTier();
  const containerRef = useRef(null);
  const isOverflowVisible = overflowVisible || className.includes('overflow-visible');

  useIsomorphicLayoutEffect(() => {
    const el = containerRef.current;
    if (!el || !shouldAnimate || !animateEntrance) return undefined;

    let safetyTimer = null;
    let rafId = null;
    const mm = gsap.matchMedia();

    const activeY = isFullMotion ? yOffset : Math.min(yOffset, 10);
    const activeScale = isFullMotion ? initialScale : Math.max(initialScale, 0.99);
    const activeDuration = isFullMotion ? duration : Math.min(duration, 0.25);
    const stepDelay = isFullMotion ? 0.07 : 0.05;
    const maxDelay = isFullMotion ? 0.32 : 0.18;

    mm.add(MOTION_MEDIA_QUERY, () => {
      const rect = el.getBoundingClientRect();
      const viewportH = window.innerHeight || 900;
      const computedDelay = Math.min(Math.max(delay, 0) * stepDelay, maxDelay);

      if (rect.bottom > 0 && rect.top < viewportH * 0.96) {
        gsap.fromTo(
          el,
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
            delay: computedDelay,
            ease: 'power3.out',
            overwrite: 'auto',
            clearProps: 'transform,opacity,visibility,willChange',
          }
        );
      } else if (rect.top >= viewportH * 0.96) {
        gsap.set(el, {
          autoAlpha: 0,
          y: activeY,
          scale: activeScale,
        });

        ScrollTrigger.create({
          trigger: el,
          start: 'top 92%',
          once: true,
          onEnter: () => {
            gsap.to(el, {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: activeDuration,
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

      safetyTimer = window.setTimeout(() => {
        const currentRect = el.getBoundingClientRect();
        if (currentRect.top > (window.innerHeight || 900) + 40) return;
        const computedOpacity = parseFloat(window.getComputedStyle(el).opacity);
        if (Number.isFinite(computedOpacity) && computedOpacity < 0.5) {
          gsap.to(el, {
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
  }, [shouldAnimate, isFullMotion, animateEntrance, delay, duration, yOffset, initialScale]);

  return (
    <div
      ref={containerRef}
      className={cn(
        'relative',
        isOverflowVisible ? 'overflow-visible' : 'overflow-hidden',
        className
      )}
      {...props}
    >
      {/* Subtle Ambient Accent Gradient (Fine-pointer desktop only) */}
      {canHover && gradient && (
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[var(--theme-glow-subtle,rgba(255,255,255,0.06))] via-transparent to-transparent opacity-20 z-0"
          aria-hidden="true"
        />
      )}
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}
