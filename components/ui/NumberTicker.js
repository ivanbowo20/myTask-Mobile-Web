'use client';

import { useEffect, useRef, useState } from 'react';
import { useMotionTier } from '@/lib/use-desktop-motion';
import { cn } from '@/lib/utils';

const numberFormatter = new Intl.NumberFormat('en-US');

/**
 * NumberTicker (Smooth Numeric Count-Up & Live Morph)
 *
 * - Saat tab/halaman dibuka: menghitung naik dari 0 ke nilai target dengan kurva cubic-out.
 * - Saat data berubah secara live (misal centang tugas): bermorph halus dari nilai saat ini
 *   ke nilai baru tanpa reset ke 0.
 * - Berjalan di Desktop ('full') maupun Tablet/Mobile ('lite'), nonaktif saat reduced-motion.
 */
export default function NumberTicker({
  value = 0,
  prefix = '',
  suffix = '',
  format = false,
  delay = 0,
  duration,
  className = '',
}) {
  const { shouldAnimate, isFullMotion } = useMotionTier();
  const targetValue = Math.max(0, Math.round(Number(value) || 0));
  const [displayValue, setDisplayValue] = useState(targetValue);
  const currentRef = useRef(targetValue);
  const hasPlayedInitialRef = useRef(false);

  useEffect(() => {
    if (!shouldAnimate) {
      currentRef.current = targetValue;
      setDisplayValue(targetValue);
      return undefined;
    }

    const isInitialPlay = !hasPlayedInitialRef.current;
    hasPlayedInitialRef.current = true;

    const fromValue = isInitialPlay ? 0 : currentRef.current;
    const toValue = targetValue;

    if (fromValue === toValue) {
      currentRef.current = toValue;
      setDisplayValue(toValue);
      return undefined;
    }

    const animDuration =
      typeof duration === 'number'
        ? duration
        : isInitialPlay
        ? isFullMotion
          ? 620
          : 480
        : 340;
    const startDelayMs = isInitialPlay ? Math.max(0, delay) * 1000 : 0;

    let rafId = null;
    let delayTimer = null;

    const runAnimation = () => {
      const startTime = performance.now();

      const step = (now) => {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / animDuration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const nextVal = Math.round(fromValue + (toValue - fromValue) * eased);

        if (nextVal !== currentRef.current) {
          currentRef.current = nextVal;
          setDisplayValue(nextVal);
        }

        if (progress < 1) {
          rafId = requestAnimationFrame(step);
        } else {
          currentRef.current = toValue;
          setDisplayValue(toValue);
        }
      };

      currentRef.current = fromValue;
      setDisplayValue(fromValue);
      rafId = requestAnimationFrame(step);
    };

    if (startDelayMs > 0) {
      delayTimer = window.setTimeout(runAnimation, startDelayMs);
    } else {
      runAnimation();
    }

    return () => {
      if (delayTimer !== null) {
        window.clearTimeout(delayTimer);
      }
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [targetValue, shouldAnimate, isFullMotion, delay, duration]);

  const formatted = format ? numberFormatter.format(displayValue) : String(displayValue);

  return (
    <span
      suppressHydrationWarning
      className={cn('inline-flex items-baseline font-variant-numeric tabular-nums', className)}
    >
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
