import { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Mic, MicOff, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react';
import type { BirthdayContentConfig } from '../../config/birthdayContent';
import {
  getRemainingLitCandles,
  interpolateRecipientCopy,
} from '../../core/experienceState';
import { audioManager } from '../../core/audioManager';
import { Typewriter } from '../Typewriter';
import { ChapterContinueButton } from '../ChapterContinueButton';

interface Chapter5FinaleProps {
  content: BirthdayContentConfig;
  discoveryStage: 'intro' | 'ready' | 'celebrating';
  extinguishedCandles: boolean[];
  celebrationTriggered: boolean;
  isMuted: boolean;
  skipAnimations: boolean;
  reducedMotion: boolean;
  onDiscoveryStageChange: (stage: 'intro' | 'ready' | 'celebrating') => void;
  onExtinguishNextCandle: () => void;
  onReplayCelebration: () => void;
  onReturnBeginning: () => void;
  onToggleMute: () => void;
}

function clearBrowserSelection() {
  if (typeof window === 'undefined') return;
  try {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      sel.removeAllRanges();
    }
  } catch {
    // Ignore restricted selection errors
  }
}

export function Chapter5Finale({
  content,
  discoveryStage,
  extinguishedCandles,
  celebrationTriggered,
  isMuted,
  skipAnimations,
  reducedMotion,
  onDiscoveryStageChange,
  onExtinguishNextCandle,
  onReplayCelebration,
  onReturnBeginning,
  onToggleMute,
}: Chapter5FinaleProps) {
  const [introFading, setIntroFading] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [micStatus, setMicStatus] = useState<string | null>(null);
  const [showCelebrationCopy, setShowCelebrationCopy] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const cooldownRef = useRef<number>(0);

  const onExtinguishRef = useRef(onExtinguishNextCandle);
  onExtinguishRef.current = onExtinguishNextCandle;

  const onStageRef = useRef(onDiscoveryStageChange);
  onStageRef.current = onDiscoveryStageChange;

  const remainingCandles = getRemainingLitCandles(extinguishedCandles);

  const stopMic = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    setMicActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopMic();
    };
  }, [stopMic]);

  // If instant/skip mode is active on arrival, move quickly into ready state
  useEffect(() => {
    if (discoveryStage === 'intro' && (skipAnimations || reducedMotion)) {
      const id = window.setTimeout(() => {
        onStageRef.current('ready');
      }, 220);
      return () => window.clearTimeout(id);
    }
  }, [discoveryStage, skipAnimations, reducedMotion]);

  // Theatrical celebration timing: brief dim hush when final candle goes out, then burst + integrated typography
  useEffect(() => {
    if (!celebrationTriggered) {
      setShowCelebrationCopy(false);
      return;
    }
    clearBrowserSelection();
    stopMic();
    const timer = window.setTimeout(() => {
      clearBrowserSelection();
      onStageRef.current('celebrating');
      setShowCelebrationCopy(true);
    }, reducedMotion ? 120 : 620);

    return () => window.clearTimeout(timer);
  }, [celebrationTriggered, reducedMotion, stopMic]);

  const handleIntroTyped = useCallback(() => {
    if (discoveryStage !== 'intro') return;
    window.setTimeout(() => {
      setIntroFading(true);
      window.setTimeout(() => {
        setIntroFading(false);
        onStageRef.current('ready');
      }, 460);
    }, 1150);
  }, [discoveryStage]);

  const handleBlowButtonClick = useCallback(() => {
    clearBrowserSelection();
    onExtinguishNextCandle();
    window.requestAnimationFrame(clearBrowserSelection);
  }, [onExtinguishNextCandle]);

  const handleToggleMic = async () => {
    clearBrowserSelection();
    if (micActive) {
      stopMic();
      setMicStatus(null);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicStatus('Microphone unavailable here — click the flames directly.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      setMicActive(true);
      setMicStatus('Listening — blow gently toward your microphone.');

      const detect = () => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length);
        const now = performance.now();
        if (rms > 0.12 && now - cooldownRef.current > 450) {
          cooldownRef.current = now;
          clearBrowserSelection();
          onExtinguishRef.current();
        }
        rafRef.current = window.requestAnimationFrame(detect);
      };
      rafRef.current = window.requestAnimationFrame(detect);
    } catch {
      setMicStatus('Microphone permission declined — click any flame directly.');
      stopMic();
    }
  };

  const discoveryPrompt = interpolateRecipientCopy(
    content.chapter5.discoveryPrompt,
    content.recipientName,
    content.senderName,
    content.birthdayDate
  );

  const celebrationHeadline = interpolateRecipientCopy(
    content.chapter5.headline,
    content.recipientName,
    content.senderName,
    content.birthdayDate
  );

  const finalMessage = interpolateRecipientCopy(
    content.chapter5.finalMessage,
    content.recipientName,
    content.senderName,
    content.birthdayDate
  );

  const closingText = interpolateRecipientCopy(
    content.chapter5.closingText,
    content.recipientName,
    content.senderName,
    content.birthdayDate
  );

  return (
    <section
      aria-label="Birthday Finale"
      data-testid="chapter-5-stage"
      className="pointer-events-none select-none relative flex min-h-screen w-full flex-col justify-between px-5 pb-7 pt-14 md:px-12 md:pb-10 md:pt-16"
    >
      {/* Seamless Bottom Theater Vignette when celebration copy is active (zero edges, full readability over cake stand) */}
      {showCelebrationCopy && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 bottom-0 h-56 sm:h-52"
          style={{
            background:
              'linear-gradient(to top, rgba(16, 8, 15, 0.94) 0%, rgba(16, 8, 15, 0.72) 52%, rgba(16, 8, 15, 0) 100%)',
          }}
        />
      )}

      {/* Top Integrated Celebratory Typography — Borderless, floats naturally above the spotlighted cake */}
      <div className="relative z-10 mx-auto w-full max-w-[1200px] text-center">
        {showCelebrationCopy ? (
          <div
            data-testid="finale-celebration-typography"
            className="pointer-events-auto select-none mx-auto max-w-2xl px-2 py-2 sm:px-4"
            style={{
              textShadow:
                '0 2px 12px rgba(10, 5, 10, 0.98), 0 5px 26px rgba(10, 5, 10, 0.92), 0 0 40px rgba(10, 5, 10, 0.80)',
            }}
          >
            {content.birthdayDate.trim() && (
              <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.24em] text-[#F4D48E] sm:text-[11px]">
                {content.birthdayDate}
              </p>
            )}
            <h1 className="mt-1.5 font-finale-display text-[28px] font-medium leading-[1.08] tracking-tight text-[#FFF8EE] sm:text-5xl">
              {celebrationHeadline}
            </h1>
            <div className="mx-auto mt-2.5 max-w-xl whitespace-pre-line font-finale-display text-[13.5px] leading-[1.62] text-[#FAF2E6] sm:mt-3 sm:text-base sm:leading-[1.65]">
              <Typewriter
                key={`finale-msg-${finalMessage}`}
                text={finalMessage}
                minSpeedMs={26}
                maxSpeedMs={40}
                instant={skipAnimations || reducedMotion}
                sound={false}
              />
            </div>
          </div>
        ) : (
          <div className="flex min-h-[24px] items-center justify-center">
            {discoveryStage === 'ready' && !celebrationTriggered && (
              <span
                data-testid="finale-candles-remaining"
                className="font-sans text-[11px] font-semibold uppercase tracking-[0.26em] text-[#F5D692]"
                style={{
                  textShadow:
                    '0 2px 12px rgba(10, 5, 10, 0.96), 0 4px 22px rgba(10, 5, 10, 0.85)',
                }}
              >
                {remainingCandles} {remainingCandles === 1 ? 'Flame' : 'Flames'} Lit
              </span>
            )}
          </div>
        )}
      </div>

      {/* Upper-Stage Arrival Typewriter Discovery Prompt — sits cleanly against dark velvet above the candles */}
      <div className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 items-start justify-center pt-6 sm:pt-10">
        {discoveryStage === 'intro' && !celebrationTriggered && (
          <div
            data-testid="finale-discovery-prompt"
            className={`pointer-events-auto select-none px-3 text-center transition-opacity duration-500 ${
              introFading ? 'opacity-0' : 'opacity-100'
            }`}
            style={{
              textShadow:
                '0 2px 12px rgba(10, 5, 10, 0.98), 0 6px 28px rgba(10, 5, 10, 0.92)',
            }}
          >
            <p className="font-finale-display text-[22px] font-medium italic leading-relaxed tracking-tight text-[#FFF4E4] sm:text-4xl">
              <Typewriter
                key={`prompt-${discoveryPrompt}`}
                text={discoveryPrompt}
                minSpeedMs={34}
                maxSpeedMs={48}
                instant={skipAnimations || reducedMotion}
                sound={true}
                onComplete={handleIntroTyped}
              />
            </p>
          </div>
        )}
      </div>

      {/* Bottom Whisper-Minimal Controls — keeps cake unobstructed and prevents rapid-click text selection */}
      <div className="relative z-10 mx-auto w-full max-w-[1200px]">
        {!celebrationTriggered && discoveryStage === 'ready' && (
          <div className="pointer-events-auto select-none flex flex-col items-center justify-center gap-3 text-center">
            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
              <button
                type="button"
                data-testid="finale-blow-candle-btn"
                onMouseDown={(e) => {
                  e.preventDefault();
                  clearBrowserSelection();
                }}
                onClick={handleBlowButtonClick}
                className="inline-flex min-h-[42px] select-none items-center gap-2 whitespace-nowrap rounded-md border border-[#E1BE79]/48 bg-[#171419]/84 px-4 py-2 font-sans text-[11px] font-semibold uppercase tracking-[0.16em] text-[#F7EBD7] transition-colors hover:border-[#E1BE79] hover:text-[#E1BE79] sm:px-5 sm:tracking-[0.18em] cursor-pointer"
              >
                <Flame className="h-3.5 w-3.5 text-[#E1BE79]" aria-hidden="true" />
                <span>Blow Out Candle ({remainingCandles})</span>
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => void handleToggleMic()}
                className={`inline-flex min-h-[42px] select-none items-center gap-2 whitespace-nowrap rounded-md border px-4 py-2 font-sans text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors sm:tracking-[0.18em] cursor-pointer ${
                  micActive
                    ? 'border-[#E1BE79] bg-[#E1BE79] text-[#171419]'
                    : 'border-[#F7EBD7]/24 bg-[#171419]/75 text-[#C9B8A6] hover:border-[#E1BE79]/60 hover:text-[#F7EBD7]'
                }`}
              >
                {micActive ? (
                  <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{micActive ? 'Stop Mic' : 'Blow via Mic'}</span>
              </button>
            </div>
            {micStatus && (
              <p
                className="font-sans text-xs text-[#E8D9C6]"
                style={{ textShadow: '0 2px 10px rgba(10, 5, 10, 0.95)' }}
              >
                {micStatus}
              </p>
            )}
          </div>
        )}

        {showCelebrationCopy && (
          <div className="pointer-events-auto select-none mx-auto flex max-w-3xl flex-col items-center justify-center gap-3 text-center sm:gap-3.5">
            <p
              data-testid="finale-closing-line"
              className="font-finale-display text-[14px] italic tracking-[0.04em] text-[#F8E0A8] sm:text-base"
              style={{ textShadow: '0 2px 14px rgba(10, 5, 10, 0.96)' }}
            >
              {closingText}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
              <ChapterContinueButton
                sceneId={5}
                variant="primary"
                direction="none"
                label="Replay Celebration"
                onClick={() => {
                  clearBrowserSelection();
                  onReplayCelebration();
                }}
                testId="finale-replay-btn"
              />

              <button
                type="button"
                data-testid="finale-restart-btn"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  clearBrowserSelection();
                  audioManager.playSubtleClick();
                  onReturnBeginning();
                }}
                className="inline-flex min-h-[42px] select-none items-center gap-2 whitespace-nowrap rounded-md border border-[#E1BE79]/44 bg-[#171419]/84 px-4 py-2 font-sans text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#F7EBD7] transition-colors hover:border-[#E1BE79] hover:text-[#E1BE79] sm:min-h-[44px] sm:px-5 sm:py-2.5 sm:text-[11px] sm:tracking-[0.18em] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Return to Beginning</span>
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  clearBrowserSelection();
                  onToggleMute();
                }}
                className="inline-flex min-h-[42px] select-none items-center gap-2 whitespace-nowrap rounded-md border border-[#F7EBD7]/26 bg-[#171419]/80 px-3.5 py-2 font-sans text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#D7C6B4] transition-colors hover:border-[#E1BE79] hover:text-[#F7EBD7] sm:min-h-[44px] sm:px-4 sm:py-2.5 sm:text-[11px] sm:tracking-[0.18em] cursor-pointer"
              >
                {isMuted ? (
                  <>
                    <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sound Off</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5 text-[#E1BE79]" aria-hidden="true" />
                    <span>Sound On</span>
                  </>
                )}
              </button>

              <span className="sr-only">
                <Sparkles aria-hidden="true" />
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
