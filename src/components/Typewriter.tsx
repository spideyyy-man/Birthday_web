import { useCallback, useEffect, useRef, useState } from 'react';
import { computeTypewriterDelay } from '../core/experienceState';
import { audioManager } from '../core/audioManager';

export interface TypewriterProps {
  text: string;
  /** Minimum ms per character (default 36ms) */
  minSpeedMs?: number;
  /** Maximum ms per character (default 54ms) */
  maxSpeedMs?: number;
  /** Delay before starting typing (ms) */
  startDelayMs?: number;
  /** Immediately show full text without typing */
  instant?: boolean;
  /** Enable mechanical typing sound (still respects global mute) */
  sound?: boolean;
  /** Keep blinking cursor visible after finishing */
  keepCursor?: boolean;
  /** Allow clicking the text to finish typing immediately */
  clickToComplete?: boolean;
  className?: string;
  onProgress?: (ratio: number) => void;
  onComplete?: () => void;
}

function usePrefersReducedMotion(): boolean {
  const [prefers, setPrefers] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handler = (e: MediaQueryListEvent) => setPrefers(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  return prefers;
}

export function Typewriter({
  text,
  minSpeedMs = 36,
  maxSpeedMs = 54,
  startDelayMs = 0,
  instant = false,
  sound = true,
  keepCursor = false,
  clickToComplete = true,
  className = '',
  onProgress,
  onComplete,
}: TypewriterProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const shouldShowInstantly = instant || prefersReducedMotion;

  const [charCount, setCharCount] = useState<number>(() =>
    shouldShowInstantly ? text.length : 0
  );

  // Track the exact text currently animated so unrelated React rerenders never restart typing.
  const activeTextRef = useRef<string>(text);
  const completedRef = useRef<boolean>(shouldShowInstantly);
  const timerRef = useRef<number | null>(null);
  const onProgressRef = useRef(onProgress);
  const onCompleteRef = useRef(onComplete);
  onProgressRef.current = onProgress;
  onCompleteRef.current = onComplete;

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const finishNow = useCallback(() => {
    clearTimer();
    setCharCount(activeTextRef.current.length);
    onProgressRef.current?.(1);
    if (!completedRef.current) {
      completedRef.current = true;
      onCompleteRef.current?.();
    }
  }, [clearTimer]);

  useEffect(() => {
    clearTimer();

    const textChanged = activeTextRef.current !== text;
    if (textChanged) {
      activeTextRef.current = text;
      completedRef.current = false;
    }

    if (shouldShowInstantly) {
      setCharCount(text.length);
      onProgressRef.current?.(1);
      if (!completedRef.current) {
        completedRef.current = true;
        onCompleteRef.current?.();
      }
      return;
    }

    // If this exact text already finished typing, do not restart on rerender.
    if (!textChanged && completedRef.current) {
      setCharCount(text.length);
      onProgressRef.current?.(1);
      return;
    }

    const currentIndex = textChanged ? 0 : charCount;
    if (textChanged) {
      setCharCount(0);
      onProgressRef.current?.(0);
    }

    const scheduleNext = (idx: number, extraDelay = 0) => {
      if (idx >= text.length) {
        completedRef.current = true;
        onProgressRef.current?.(1);
        onCompleteRef.current?.();
        return;
      }
      const delay =
        extraDelay +
        computeTypewriterDelay(
          text,
          idx,
          minSpeedMs,
          maxSpeedMs,
          Math.random()
        );
      timerRef.current = window.setTimeout(() => {
        const nextIdx = idx + 1;
        setCharCount(nextIdx);
        onProgressRef.current?.(text.length > 0 ? nextIdx / text.length : 1);
        if (sound) {
          const ch = text[idx];
          if (ch && ch !== ' ' && ch !== '\n') {
            audioManager.playTypewriterKey(/[.,!?;:—-]/.test(ch));
          }
        }
        scheduleNext(nextIdx);
      }, delay);
    };

    scheduleNext(currentIndex, currentIndex === 0 ? startDelayMs : 0);

    return () => {
      clearTimer();
    };
    // Intentionally depend only on text, instant/reduced-motion, speeds, and sound — never on callback identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, shouldShowInstantly, minSpeedMs, maxSpeedMs, startDelayMs, sound]);

  const isTyping = charCount < text.length;
  const visibleText = text.slice(0, charCount);

  return (
    <span
      className={`inline whitespace-pre-wrap ${
        clickToComplete && isTyping ? 'cursor-pointer' : ''
      } ${className}`}
      onClick={clickToComplete && isTyping ? finishNow : undefined}
      title={clickToComplete && isTyping ? 'Click to complete typing' : undefined}
    >
      {/* Full text always present for screen readers without stuttering */}
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {visibleText}
        {(isTyping || keepCursor) && (
          <span className="typewriter-cursor" aria-hidden="true" />
        )}
      </span>
    </span>
  );
}
