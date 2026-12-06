import { useEffect, useRef, useState, type MutableRefObject, type RefObject } from 'react';
import { computeNormalizedScrollProgress } from './scrollChoreography';

interface UseScrollChapterOptions {
  /** Shared mutable ref consumed by the 3D scene loop at 60Hz with zero React overhead */
  externalProgressRef?: MutableRefObject<number>;
  /** Optional initial normalized progress (e.g., when ?skip=1 is active) */
  initialProgress?: number;
  /** Quantization step for React state updates (prevents unnecessary re-renders) */
  stateQuantizeStep?: number;
}

/**
 * Reusable natural scroll-driven animation controller.
 * Uses native browser scrolling over a tall runway container (ZERO scroll hijacking!)
 * and feeds smooth [0..1] progress directly to the 3D scene ref + throttled React state.
 */
export function useScrollChapter(
  containerRef: RefObject<HTMLElement | null>,
  options: UseScrollChapterOptions = {}
): {
  progress: number;
  scrollToProgress: (targetProgress: number, smooth?: boolean) => void;
} {
  const {
    externalProgressRef,
    initialProgress = 0,
    stateQuantizeStep = 0.008,
  } = options;

  const [progress, setProgress] = useState<number>(initialProgress);
  const lastReportedRef = useRef<number>(initialProgress);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (externalProgressRef) {
      externalProgressRef.current = initialProgress;
    }
    lastReportedRef.current = initialProgress;
    setProgress(initialProgress);
  }, [externalProgressRef, initialProgress]);

  useEffect(() => {
    const updateFromScroll = () => {
      rafRef.current = null;
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const containerTop = window.scrollY + rect.top;
      const next = computeNormalizedScrollProgress(
        window.scrollY,
        containerTop,
        el.offsetHeight,
        window.innerHeight
      );

      if (externalProgressRef) {
        externalProgressRef.current = next;
      }

      if (
        Math.abs(next - lastReportedRef.current) >= stateQuantizeStep ||
        next === 0 ||
        next === 1
      ) {
        lastReportedRef.current = next;
        setProgress(next);
      }
    };

    const scheduleUpdate = () => {
      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(updateFromScroll);
    };

    updateFromScroll();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, [containerRef, externalProgressRef, stateQuantizeStep]);

  const scrollToProgress = (targetProgress: number, smooth = true) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const containerTop = window.scrollY + rect.top;
    const scrollable = Math.max(0, el.offsetHeight - window.innerHeight);
    const clamped = Math.max(0, Math.min(1, targetProgress));
    window.scrollTo({
      top: containerTop + scrollable * clamped,
      behavior: smooth ? 'smooth' : 'auto',
    });
  };

  return { progress, scrollToProgress };
}
