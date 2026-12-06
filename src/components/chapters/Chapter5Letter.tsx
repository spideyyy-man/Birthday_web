import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import type { BirthdayContentConfig } from '../../config/birthdayContent';
import { interpolateRecipientCopy } from '../../core/experienceState';
import { computeLetterChoreography, smoothstep } from '../../core/scrollChoreography';
import { useScrollChapter } from '../../core/useScrollChapter';
import { audioManager } from '../../core/audioManager';
import { Typewriter } from '../Typewriter';

interface Chapter5LetterProps {
  content: BirthdayContentConfig;
  scrollProgressRef: MutableRefObject<number>;
  skipAnimations: boolean;
  reducedMotion: boolean;
  onStageChange: (stage: 'sealed' | 'opening' | 'reading') => void;
  onTypingProgress: (ratio: number) => void;
  onStartExitFold: (folding: boolean) => void;
  onLetterOpened: () => void;
  onEnterFinale: () => void;
}

export function Chapter5Letter({
  content,
  scrollProgressRef,
  skipAnimations,
  reducedMotion,
  onStageChange,
  onTypingProgress,
  onStartExitFold,
  onLetterOpened,
  onEnterFinale,
}: Chapter5LetterProps) {
  const runwayRef = useRef<HTMLElement | null>(null);
  const [autoProgress, setAutoProgress] = useState<number | null>(() =>
    skipAnimations ? 0.95 : null
  );
  const [letterDone, setLetterDone] = useState<boolean>(() => skipAnimations || reducedMotion);
  const [exitingToFinale, setExitingToFinale] = useState<boolean>(false);
  const unsealRafRef = useRef<number | null>(null);

  const { progress } = useScrollChapter(runwayRef, {
    externalProgressRef: scrollProgressRef,
    initialProgress: skipAnimations ? 0.95 : 0,
    stateQuantizeStep: 0.005,
  });

  const effectiveProgress =
    autoProgress !== null
      ? Math.max(progress, autoProgress)
      : skipAnimations
        ? Math.max(progress, 0.95)
        : progress;

  const letterState = computeLetterChoreography(effectiveProgress);

  useEffect(() => {
    if (autoProgress !== null || skipAnimations) {
      scrollProgressRef.current = Math.max(
        scrollProgressRef.current,
        autoProgress ?? 0.95
      );
    }
  }, [autoProgress, skipAnimations, scrollProgressRef, progress]);

  useEffect(() => {
    return () => {
      if (unsealRafRef.current !== null) {
        window.cancelAnimationFrame(unsealRafRef.current);
        unsealRafRef.current = null;
      }
    };
  }, []);

  const onStageChangeRef = useRef(onStageChange);
  const onLetterOpenedRef = useRef(onLetterOpened);
  onStageChangeRef.current = onStageChange;
  onLetterOpenedRef.current = onLetterOpened;

  const semanticStage: 'sealed' | 'opening' | 'reading' = letterState.isReading
    ? 'reading'
    : letterState.sealGlow > 0.08 || letterState.flapOpen > 0.04
      ? 'opening'
      : 'sealed';

  useEffect(() => {
    onStageChangeRef.current(semanticStage);
    if (semanticStage === 'reading') {
      onLetterOpenedRef.current();
    }
  }, [semanticStage]);

  const playedSealRef = useRef<boolean>(skipAnimations);
  const playedPaperRef = useRef<boolean>(skipAnimations);
  useEffect(() => {
    if (!playedSealRef.current && letterState.sealBreak > 0.22) {
      playedSealRef.current = true;
      audioManager.playWaxSealBreak();
    }
    if (!playedPaperRef.current && letterState.paperUnfold > 0.32) {
      playedPaperRef.current = true;
      audioManager.playPaperTransition();
    }
  }, [letterState.sealBreak, letterState.paperUnfold]);

  // Silky choreographed unseal animation when clicking "Break Wax Seal" —
  // glides smoothly through wax glow -> seal crack -> flap hinge -> paper unfold -> reading
  const handleUnsealClick = useCallback(() => {
    if (unsealRafRef.current !== null) return;
    if (!playedSealRef.current) {
      playedSealRef.current = true;
      audioManager.playWaxSealBreak();
    }
    if (reducedMotion || skipAnimations) {
      scrollProgressRef.current = 0.95;
      setAutoProgress(0.95);
      return;
    }

    const startP = Math.max(effectiveProgress, 0.46);
    const targetP = 0.96;
    const durationMs = 1550;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Smooth quintic ease-in-out for tactile physical paper unfolding
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const currentP = startP + (targetP - startP) * eased;

      scrollProgressRef.current = currentP;
      setAutoProgress(currentP);

      const el = runwayRef.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        const containerTop = rect.top + window.scrollY;
        const maxScroll = Math.max(1, el.offsetHeight - window.innerHeight);
        window.scrollTo({
          top: containerTop + currentP * maxScroll,
          behavior: 'auto',
        });
      }

      if (t < 1) {
        unsealRafRef.current = window.requestAnimationFrame(step);
      } else {
        unsealRafRef.current = null;
      }
    };

    unsealRafRef.current = window.requestAnimationFrame(step);
  }, [effectiveProgress, reducedMotion, skipAnimations, scrollProgressRef]);

  const handleEnterFinaleClick = useCallback(() => {
    if (exitingToFinale) return;
    setExitingToFinale(true);
    onStartExitFold(true);
    audioManager.playPaperTransition();

    const delayMs = reducedMotion ? 80 : 420;
    window.setTimeout(() => {
      onEnterFinale();
    }, delayMs);
  }, [exitingToFinale, onStartExitFold, onEnterFinale, reducedMotion]);

  const salutation = interpolateRecipientCopy(
    content.chapter4.letterSalutation,
    content.recipientName,
    content.senderName,
    content.birthdayDate
  );

  const body = interpolateRecipientCopy(
    content.chapter4.letterBody,
    content.recipientName,
    content.senderName,
    content.birthdayDate
  );

  const signOff = interpolateRecipientCopy(
    content.chapter4.letterSignOff,
    content.recipientName,
    content.senderName,
    content.birthdayDate
  );

  const bodyAndSignOff = signOff.trim() ? `${body}\n\n${signOff.trim()}` : body;

  // Continuous, gentle opacity curves for the two emotional opening lines (no abrupt cuts)
  const opening1Opacity =
    smoothstep(0.0, 0.04, effectiveProgress) *
    (1 - smoothstep(0.13, 0.19, effectiveProgress));
  const opening2Opacity =
    smoothstep(0.18, 0.23, effectiveProgress) *
    (1 - smoothstep(0.30, 0.36, effectiveProgress));

  return (
    <section
      ref={runwayRef}
      aria-label="Personal Letter — Golden Hour"
      data-testid="chapter-letter-stage"
      className="relative min-h-[440vh] w-full"
    >
      <div className="pointer-events-none sticky top-0 flex min-h-screen w-full flex-col justify-between px-5 pb-7 pt-6 sm:px-8 md:px-12 md:pt-8">
        {/* Top Minimal Golden Hour Header — visible before unfolding; fades gently as stationery rises */}
        <header
          className={`mx-auto flex w-full max-w-[1160px] flex-wrap items-center justify-between gap-3 pr-36 select-none transition-opacity duration-700 ${
            letterState.isReading ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div style={{ textShadow: '0 2px 16px rgba(24, 16, 30, 0.85)' }}>
            <p className="font-sans text-[11px] font-medium tracking-[0.14em] text-[#F5DFC0]">
              For {content.recipientName}
            </p>
            {content.birthdayDate.trim() && (
              <p className="mt-0.5 font-letter-serif text-[14px] text-[#F5DFC0]/85">
                {content.birthdayDate}
              </p>
            )}
          </div>
        </header>

        {/* Center Stage: Smooth Emotional Opening Lines -> Physical Table Envelope -> Silky Unfolded Stationery */}
        <div className="mx-auto my-auto flex w-full max-w-[700px] flex-1 flex-col items-center justify-center py-2">
          {!letterState.isReading && opening1Opacity > 0.01 && (
            <div
              data-testid="letter-opening-1"
              className="mx-auto max-w-2xl text-center select-none"
              style={{
                opacity: opening1Opacity,
                transform: `translateY(${(1 - opening1Opacity) * 10}px)`,
                textShadow: '0 3px 24px rgba(24, 16, 30, 0.92)',
              }}
            >
              <p className="font-letter-serif text-2xl italic leading-relaxed text-[#F5DFC0] sm:text-4xl">
                There are some things that jokes can&apos;t quite explain...
              </p>
            </div>
          )}

          {!letterState.isReading && opening2Opacity > 0.01 && (
            <div
              data-testid="letter-opening-2"
              className="mx-auto max-w-2xl text-center select-none"
              style={{
                opacity: opening2Opacity,
                transform: `translateY(${(1 - opening2Opacity) * 10}px)`,
                textShadow: '0 3px 24px rgba(24, 16, 30, 0.92)',
              }}
            >
              <p className="font-letter-serif text-2xl leading-relaxed text-[#F5DFC0] sm:text-4xl">
                And this is probably one of them.
              </p>
            </div>
          )}

          {letterState.isReading && (
            <div
              key="opened-letter"
              className={`pointer-events-auto w-full transition-all duration-700 ease-out ${
                exitingToFinale
                  ? 'translate-y-4 scale-95 opacity-0'
                  : 'letter-unfold-enter'
              }`}
            >
              <article
                data-testid="letter-paper-sheet"
                className="letter-stationery-paper relative overflow-hidden rounded-[2px] border border-[#C98D83]/55 px-7 py-6 text-[#382A40] shadow-[0_32px_84px_rgba(18,12,24,0.48),0_4px_18px_rgba(214,164,94,0.18)] ring-1 ring-inset ring-[#C98D83]/22 sm:px-12 sm:py-8"
              >
                {/* Delicate golden-hour light sheen gliding once across the freshly unfolded cotton paper */}
                <span
                  aria-hidden="true"
                  className="letter-golden-sheen pointer-events-none absolute inset-y-0 left-0 w-1/2"
                />

                {/* Subtle inner double-rule deckle border accent */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-2.5 border border-[#C98D83]/18 sm:inset-3.5"
                />

                <div className="relative flex items-baseline justify-between border-b border-[#C98D83]/34 pb-3">
                  <p className="font-ev-hand text-[30px] leading-none text-[#5E3A4A] sm:text-[34px]">
                    {salutation}
                  </p>
                  {content.birthdayDate.trim() && (
                    <span className="font-sans text-[11px] tracking-[0.08em] text-[#382A40]/60 select-none">
                      {content.birthdayDate}
                    </span>
                  )}
                </div>

                {/* Clean literary serif body — generous height & hidden scrollbar track so ZERO white scrollbar ever appears */}
                <div
                  data-testid="letter-typed-body"
                  className="letter-scroll-clean relative mt-4 max-h-[66vh] overflow-y-auto font-letter-serif text-[15.5px] leading-[1.74] text-[#382A40] select-text sm:mt-5 sm:text-[17px]"
                >
                  <Typewriter
                    key={`letter-${bodyAndSignOff}`}
                    text={bodyAndSignOff}
                    minSpeedMs={20}
                    maxSpeedMs={28}
                    instant={skipAnimations || reducedMotion}
                    sound={true}
                    onProgress={onTypingProgress}
                    onComplete={() => {
                      onTypingProgress(1);
                      setLetterDone(true);
                    }}
                  />
                </div>

                {!letterDone && (
                  <p className="relative mt-3.5 text-right font-sans text-[11px] text-[#7A4F4B]/80 select-none">
                    Click letter to reveal immediately
                  </p>
                )}
              </article>

              {/* Tactile Golden Hour Finale Trigger */}
              <div
                className={`mt-5 flex flex-col items-center justify-center text-center transition-all duration-700 select-none ${
                  letterDone
                    ? 'translate-y-0 opacity-100'
                    : 'pointer-events-none translate-y-3 opacity-0'
                }`}
              >
                <button
                  type="button"
                  data-testid="letter-continue-finale-btn"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleEnterFinaleClick}
                  className="group inline-flex items-center gap-3 rounded-full border border-[#E8B978]/75 bg-[#382A40]/92 px-7 py-3.5 font-letter-serif text-[17px] text-[#F5DFC0] shadow-[0_16px_42px_rgba(20,12,26,0.52)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#F5DFC0] hover:bg-[#493654] cursor-pointer"
                >
                  <span>I have one last surprise for you</span>
                  <ArrowRight
                    className="h-4 w-4 text-[#E8B978] transition-transform duration-300 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Quiet Scroll / Wax Seal Unseal Cue */}
        <footer className="mx-auto flex w-full max-w-[1160px] flex-wrap items-center justify-between gap-3 select-none">
          {!letterState.isReading ? (
            <div className="mx-auto flex flex-col items-center gap-2.5 text-center">
              <div
                className="flex items-center gap-2 font-sans text-[12px] tracking-[0.08em] text-[#F5DFC0]/88"
                style={{ textShadow: '0 2px 14px rgba(24, 16, 30, 0.9)' }}
              >
                <ChevronDown className="h-3.5 w-3.5 animate-bounce text-[#E8B978]" aria-hidden="true" />
                <span>
                  {letterState.stage === 'opening-1' || letterState.stage === 'opening-2'
                    ? 'Scroll gently toward the table'
                    : 'Scroll to break the wax seal & unfold'}
                </span>
              </div>

              {(letterState.stage === 'envelope-enter' ||
                letterState.stage === 'seal-glow' ||
                letterState.stage === 'flap-open' ||
                letterState.stage === 'paper-unfold') && (
                <button
                  type="button"
                  data-testid="letter-wax-seal-btn"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleUnsealClick}
                  className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-[#E8B978]/65 bg-[#382A40]/92 px-5 py-2.5 font-letter-serif text-[14px] text-[#F5DFC0] shadow-xl transition-all duration-300 hover:-translate-y-0.5 hover:border-[#F5DFC0] hover:bg-[#4C3857] cursor-pointer"
                >
                  Break Wax Seal
                </button>
              )}
            </div>
          ) : (
            <span className="font-sans text-[11px] font-medium tracking-[0.04em] text-[#382A40]/78">
              {content.organisationName}
            </span>
          )}
        </footer>
      </div>
    </section>
  );
}
