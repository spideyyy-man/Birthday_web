import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, FolderOpen, RotateCcw } from 'lucide-react';
import type { BirthdayContentConfig } from '../../config/birthdayContent';
import {
  computeTypewriterDelay,
  interpolateRecipientCopy,
} from '../../core/experienceState';
import { audioManager } from '../../core/audioManager';

export interface Chapter1TypewriterSync {
  sentenceIndex: number;
  totalSentences: number;
  visibleText: string;
  textOpacity: number;
  keyPulse: number;
  isTyping: boolean;
  stampState: 'hidden' | 'dropping' | 'stamped';
}

interface Chapter1InvestigationProps {
  content: BirthdayContentConfig;
  sceneReady?: boolean;
  skipAnimations: boolean;
  reducedMotion: boolean;
  onSyncTypewriter: (sync: Chapter1TypewriterSync) => void;
  onTransitionZoom: (zooming: boolean) => void;
  onNextChapter: () => void;
}

export function Chapter1Investigation({
  content,
  sceneReady = true,
  skipAnimations,
  reducedMotion,
  onSyncTypewriter,
  onTransitionZoom,
  onNextChapter,
}: Chapter1InvestigationProps) {
  const sentences = useMemo(() => {
    const raw =
      content.chapter1.sentences.length > 0
        ? content.chapter1.sentences
        : [content.chapter1.supportingText];
    return raw.map((line) =>
      interpolateRecipientCopy(
        line,
        content.recipientName,
        content.senderName,
        content.birthdayDate
      )
    );
  }, [
    content.chapter1.sentences,
    content.chapter1.supportingText,
    content.recipientName,
    content.senderName,
    content.birthdayDate,
  ]);

  const instantMode = skipAnimations || reducedMotion;
  const totalSentences = sentences.length;

  const [sentenceIndex, setSentenceIndex] = useState<number>(() =>
    instantMode ? Math.max(0, totalSentences - 1) : 0
  );
  const [charCount, setCharCount] = useState<number>(() =>
    instantMode ? (sentences[Math.max(0, totalSentences - 1)]?.length ?? 0) : 0
  );
  const [textOpacity, setTextOpacity] = useState<number>(1);
  const [keyPulse, setKeyPulse] = useState<number>(0);
  const [stampState, setStampState] = useState<'hidden' | 'dropping' | 'stamped'>(() =>
    instantMode ? 'stamped' : 'hidden'
  );
  const [isLeaving, setIsLeaving] = useState<boolean>(false);
  const [replayNonce, setReplayNonce] = useState<number>(0);

  const timersRef = useRef<number[]>([]);
  const onSyncRef = useRef(onSyncTypewriter);
  onSyncRef.current = onSyncTypewriter;

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const currentSentence = sentences[Math.min(sentenceIndex, totalSentences - 1)] ?? '';
  const isTyping = charCount < currentSentence.length && stampState === 'hidden';
  const visibleText = currentSentence.slice(0, charCount);

  useEffect(() => {
    onSyncRef.current({
      sentenceIndex,
      totalSentences,
      visibleText,
      textOpacity,
      keyPulse,
      isTyping,
      stampState,
    });
  }, [sentenceIndex, totalSentences, visibleText, textOpacity, keyPulse, isTyping, stampState]);

  // Reflect live Personalize edits immediately on the 3D paper
  const sentencesKey = sentences.join('||');
  const prevSentencesKeyRef = useRef(sentencesKey);
  useEffect(() => {
    if (prevSentencesKeyRef.current !== sentencesKey) {
      prevSentencesKeyRef.current = sentencesKey;
      if (stampState === 'stamped' || instantMode) {
        const lastIdx = Math.max(0, sentences.length - 1);
        setSentenceIndex(lastIdx);
        setCharCount(sentences[lastIdx]?.length ?? 0);
        setTextOpacity(1);
      }
    }
  }, [sentencesKey, sentences, stampState, instantMode]);

  // Main sequential typing & 7-step physical APPROVED stamp timeline
  useEffect(() => {
    clearTimers();

    if (instantMode) {
      const lastIdx = Math.max(0, sentences.length - 1);
      setSentenceIndex(lastIdx);
      setCharCount(sentences[lastIdx]?.length ?? 0);
      setTextOpacity(1);
      setStampState('stamped');
      return;
    }

    if (!sceneReady) return;
    if (stampState !== 'hidden') return;

    const target = sentences[sentenceIndex] ?? '';
    if (charCount < target.length) {
      const delay =
        charCount === 0 && sentenceIndex === 0
          ? 420
          : computeTypewriterDelay(target, charCount, 36, 52, Math.random());

      schedule(() => {
        const ch = target[charCount];
        setCharCount((prev) => prev + 1);
        setKeyPulse((prev) => prev + 1);
        if (ch && ch !== ' ' && ch !== '\n') {
          audioManager.playTypewriterKey(/[.,!?;:—-]/.test(ch));
        }
      }, delay);
      return;
    }

    if (sentenceIndex < sentences.length - 1) {
      schedule(() => {
        setTextOpacity(0);
        schedule(() => {
          setSentenceIndex((prev) => prev + 1);
          setCharCount(0);
          setTextOpacity(1);
        }, 320);
      }, 1600);
    } else {
      schedule(() => {
        setStampState('dropping');
      }, 650);
    }

    return () => {
      clearTimers();
    };
  }, [
    sceneReady,
    sentenceIndex,
    charCount,
    stampState,
    instantMode,
    sentences,
    replayNonce,
    clearTimers,
    schedule,
  ]);

  // Dedicated stamp-contact timer so typing effect cleanup can never cancel the 'dropping' -> 'stamped' transition
  useEffect(() => {
    if (stampState !== 'dropping') return;
    const id = window.setTimeout(() => {
      audioManager.playStampThud();
      setStampState('stamped');
    }, 420);
    return () => window.clearTimeout(id);
  }, [stampState]);

  useEffect(() => {
    return () => {
      clearTimers();
      onTransitionZoom(false);
    };
  }, [clearTimers, onTransitionZoom]);

  const handleAdvanceOrComplete = useCallback(() => {
    if (stampState !== 'hidden') return;
    clearTimers();
    const target = sentences[sentenceIndex] ?? '';

    if (charCount < target.length) {
      setCharCount(target.length);
      setTextOpacity(1);
      return;
    }

    if (sentenceIndex < sentences.length - 1) {
      setSentenceIndex((prev) => prev + 1);
      setCharCount(0);
      setTextOpacity(1);
    } else {
      setStampState('dropping');
    }
  }, [stampState, clearTimers, sentences, sentenceIndex, charCount]);

  const handleReplay = () => {
    clearTimers();
    setSentenceIndex(0);
    setCharCount(0);
    setTextOpacity(1);
    setStampState('hidden');
    setIsLeaving(false);
    setReplayNonce((n) => n + 1);
  };

  const handleOpenCaseFile = () => {
    if (isLeaving) return;
    setIsLeaving(true);
    audioManager.playSubtleClick();
    onTransitionZoom(true);
    window.setTimeout(() => {
      onNextChapter();
    }, reducedMotion ? 80 : 340);
  };

  const headline = interpolateRecipientCopy(
    content.chapter1.headline,
    content.recipientName,
    content.senderName,
    content.birthdayDate
  );

  return (
    <section
      aria-label="Investigation Room"
      data-testid="chapter-1-stage"
      className="pointer-events-none relative flex min-h-screen w-full flex-col justify-between px-6 pb-7 pt-6 select-none md:px-10 md:pb-9 md:pt-8"
    >
      {/* Screen-reader live region mirroring the 3D typewriter sheet */}
      <div className="sr-only" aria-live="polite" data-testid="ch1-sr-status">
        {visibleText} {stampState === 'stamped' ? content.status : ''}
      </div>

      {/* Top-Left Editorial Investigation Header — Borderless Natural Typography */}
      <div className="flex w-full max-w-[1400px] items-start justify-between gap-4 pr-28 sm:pr-36">
        <div
          className="pointer-events-none max-w-[260px] sm:max-w-[310px] md:max-w-[340px]"
          style={{
            textShadow:
              '0 2px 10px rgba(10, 4, 6, 0.96), 0 6px 26px rgba(10, 4, 6, 0.82)',
          }}
        >
          <p className="font-inv-mono text-[10px] font-medium tracking-[0.14em] text-[#E6C084] sm:text-[11px]">
            {content.organisationName}
          </p>
          <h1 className="mt-1.5 font-inv-heading text-[22px] font-medium leading-[1.08] tracking-[-0.01em] text-[#FFF7EA] sm:text-[28px] md:text-[34px]">
            {headline}
          </h1>
          {stampState === 'stamped' && (
            <button
              type="button"
              onClick={handleReplay}
              className="pointer-events-auto mt-2.5 inline-flex items-center gap-1.5 font-inv-mono text-[11px] font-medium tracking-[0.08em] text-[#EBC890] transition-colors hover:text-[#FFF7EA] cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Replay dictation</span>
            </button>
          )}
        </div>
      </div>

      {/* Full-Screen Unobstructed Center Hit Zone while typing — clicking paper still advances naturally */}
      <div
        className={`mx-auto my-auto flex w-full flex-1 items-center justify-center ${
          stampState === 'hidden' ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
        }`}
        onClick={stampState === 'hidden' ? handleAdvanceOrComplete : undefined}
        role={stampState === 'hidden' ? 'button' : undefined}
        tabIndex={stampState === 'hidden' ? 0 : undefined}
        aria-label={
          stampState === 'hidden'
            ? 'Click paper to complete current line'
            : undefined
        }
        onKeyDown={
          stampState === 'hidden'
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleAdvanceOrComplete();
                }
              }
            : undefined
        }
      />

      {/* Bottom Action Bar — clean unobstructed stage while typing; clear prominent button once stamped */}
      <div className="mx-auto flex min-h-[52px] w-full max-w-[1400px] items-end justify-center">
        {stampState === 'stamped' && (
          <div
            data-testid="ch1-approved-stamp"
            className="pointer-events-auto flex flex-col items-center gap-2"
          >
            <button
              type="button"
              data-testid="ch1-continue-btn"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleOpenCaseFile}
              className="group relative inline-flex min-h-[48px] items-center gap-3 rounded-md border border-[#E8DCC7]/80 bg-[#C29A65] px-6 py-2.5 text-left text-[#211A1B] shadow-[0_14px_38px_rgba(12,6,8,0.65)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#D4AE7A] sm:min-h-[50px] sm:gap-3.5 sm:px-7 sm:py-3 cursor-pointer"
            >
              <FolderOpen className="h-4 w-4 text-[#211A1B]" aria-hidden="true" />
              <span className="font-inv-heading text-[18px] font-semibold leading-none tracking-[0.01em] text-[#211A1B] sm:text-[20px]">
                {content.chapter1.ctaLabel || 'View the Evidence'}
              </span>
              <ArrowRight
                className="h-4 w-4 text-[#211A1B] transition-transform duration-300 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
