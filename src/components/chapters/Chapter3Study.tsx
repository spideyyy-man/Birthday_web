import { useEffect, useRef, type MutableRefObject } from 'react';
import { ArrowRight, ChevronDown, Sparkles } from 'lucide-react';
import type { BirthdayContentConfig } from '../../config/birthdayContent';
import { interpolateRecipientCopy } from '../../core/experienceState';
import { computeStudyScrollState } from '../../core/scrollChoreography';
import { useScrollChapter } from '../../core/useScrollChapter';
import { Typewriter } from '../Typewriter';

interface Chapter3StudyProps {
  content: BirthdayContentConfig;
  scrollProgressRef: MutableRefObject<number>;
  skipAnimations: boolean;
  reducedMotion: boolean;
  onDiscoverStar?: (id: string) => void;
  onNextChapter: () => void;
}

// Mirrors each gemstone's position on the vertical oval so text always sits cleanly in negative space
const TEXT_PLACEMENT_BY_INDEX: Array<'right' | 'left'> = [
  'right', // Gem 0 (top-left crown)
  'left',  // Gem 1 (upper-right flank)
  'left',  // Gem 2 (lower-right flank)
  'right', // Gem 3 (bottom-left base)
  'right', // Gem 4 (mid-left flank)
];

export function Chapter3Study({
  content,
  scrollProgressRef,
  skipAnimations,
  reducedMotion,
  onDiscoverStar,
  onNextChapter,
}: Chapter3StudyProps) {
  const runwayRef = useRef<HTMLElement | null>(null);
  const stars = content.chapter3.stars;

  const { progress } = useScrollChapter(runwayRef, {
    externalProgressRef: scrollProgressRef,
    initialProgress: 0,
    stateQuantizeStep: 0.01,
  });

  const studyState = computeStudyScrollState(progress, Math.max(1, stars.length));
  const activeStar = stars[studyState.activeIndex] ?? stars[0];

  useEffect(() => {
    if (studyState.phase === 'quality' && activeStar && onDiscoverStar) {
      onDiscoverStar(activeStar.id);
    }
  }, [studyState.phase, activeStar, onDiscoverStar]);

  if (!activeStar) return null;

  const traitNameText = interpolateRecipientCopy(
    activeStar.traitName,
    content.recipientName,
    content.senderName,
    content.birthdayDate
  );

  const messageText = interpolateRecipientCopy(
    activeStar.message,
    content.recipientName,
    content.senderName,
    content.birthdayDate
  );

  const showQualityCopy = studyState.phase === 'quality';
  const showWideOutro = studyState.outroReveal > 0.15;
  const textSide = TEXT_PLACEMENT_BY_INDEX[studyState.activeIndex % TEXT_PLACEMENT_BY_INDEX.length];

  return (
    <section
      ref={runwayRef}
      aria-label="Character Study"
      data-testid="chapter-3-stage"
      className="relative w-full min-h-[640vh] select-none"
    >
      {/* Sticky Minimal Overlay over the Floating Vertical-Oval Sculpted Gemstones */}
      <div className="pointer-events-none sticky top-0 flex h-screen w-full flex-col justify-between px-6 pb-9 pt-6 md:px-12 md:pb-11 md:pt-8">
        {/* Top-Left Title — shines during wide oval intro & outro, fades gently during individual gem studies */}
        <div
          className={`max-w-md pr-36 transition-opacity duration-500 ${
            showQualityCopy ? 'opacity-0' : 'opacity-100'
          }`}
          style={{ textShadow: '0 2px 18px rgba(10, 18, 36, 0.9)' }}
        >
          <p className="font-sans text-[11px] font-medium tracking-[0.14em] text-[#D7BE88]/90">
            Character Study
          </p>
          <h1 className="mt-1 font-study-title text-[28px] font-medium leading-[1.08] tracking-[-0.01em] text-[#EEF2F8] sm:text-[36px]">
            {content.chapter3.headline}
          </h1>
        </div>

        {/* Middle Stage: Dynamic Unobstructed Quality Typography Opposite Each Active Gemstone */}
        <div
          className={`mx-auto my-auto flex w-full max-w-[1340px] flex-1 items-end pb-5 md:items-center md:pb-0 ${
            showQualityCopy && textSide === 'right' ? 'justify-end' : 'justify-start'
          }`}
        >
          {showQualityCopy ? (
            <div
              className="w-full max-w-[420px] transition-opacity duration-400"
              style={{
                opacity: studyState.captionOpacity,
                textShadow: '0 2px 22px rgba(10, 18, 36, 0.96)',
              }}
            >
              <p
                data-testid="study-active-code"
                className="font-sans text-[11px] font-medium tracking-[0.14em] text-[#D7BE88]"
              >
                {activeStar.constellationLabel}
              </p>

              <h2
                data-testid="study-active-trait"
                className="mt-2 font-study-title text-[38px] font-medium leading-[1.06] tracking-[-0.01em] text-[#F2F6FC] sm:text-[50px]"
              >
                {traitNameText}
              </h2>

              <div className="mt-4 h-px w-14 bg-[#D7BE88]/55" aria-hidden="true" />

              <div className="mt-4 min-h-[5rem] font-sans text-[15px] leading-[1.76] text-[#DCE6F3]/95 sm:text-[16px]">
                <Typewriter
                  key={`study-${activeStar.id}-${messageText}`}
                  text={messageText}
                  minSpeedMs={20}
                  maxSpeedMs={32}
                  instant={skipAnimations || reducedMotion}
                  sound={false}
                />
              </div>
            </div>
          ) : studyState.phase === 'wide-intro' ? (
            <div
              className="max-w-[340px] transition-opacity duration-500"
              style={{
                opacity: Math.max(0.2, 1 - studyState.localT * 0.7),
                textShadow: '0 2px 18px rgba(10, 18, 36, 0.92)',
              }}
            >
              <p className="font-sans text-[15px] leading-[1.72] text-[#CBD9EA]/90">
                {content.chapter3.subtitle}
              </p>
            </div>
          ) : null}
        </div>

        {/* Bottom Row: Subtle Depth Rail + Shining-Gem Continuation Cue */}
        <div className="mx-auto flex w-full max-w-[1340px] flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2" aria-hidden="true">
              {stars.map((star, idx) => {
                const isActive = studyState.phase === 'quality' && idx === studyState.activeIndex;
                const isVisited =
                  studyState.isOutroReached ||
                  (studyState.phase === 'quality' && idx < studyState.activeIndex);
                return (
                  <span
                    key={star.id}
                    className="block h-[2px] rounded-full transition-all duration-400"
                    style={{
                      width: isActive ? '24px' : '10px',
                      backgroundColor: isActive
                        ? '#D7BE88'
                        : isVisited
                          ? 'rgba(215, 190, 136, 0.48)'
                          : 'rgba(159, 184, 206, 0.2)',
                    }}
                  />
                );
              })}
            </div>
            <p className="font-sans text-[11px] text-[#9FB8CE]/72">
              {content.chapter3.disclaimer}
            </p>
          </div>

          {showWideOutro ? (
            <div
              data-testid="ch3-outro-cta"
              className="pointer-events-auto flex flex-col items-end gap-2.5 text-right transition-all duration-500"
              style={{
                opacity: studyState.outroReveal,
                transform: `translateY(${(1 - studyState.outroReveal) * 14}px)`,
                textShadow: '0 2px 16px rgba(10, 18, 36, 0.92)',
              }}
            >
              <p className="font-study-title text-[16px] italic text-[#D7BE88]">
                And now, a few wishes...
              </p>
              <button
                type="button"
                data-testid="ch3-continue-btn"
                onClick={onNextChapter}
                className="group inline-flex items-center gap-3 border-b border-[#D7BE88]/70 pb-1.5 font-study-title text-[24px] tracking-wide text-[#F2F6FC] transition-all hover:border-[#F2F6FC] hover:text-[#D7BE88] cursor-pointer"
              >
                <Sparkles className="h-4 w-4 text-[#D7BE88]" aria-hidden="true" />
                <span>Step into the Garden</span>
                <ArrowRight
                  className="h-4 w-4 text-[#D7BE88] transition-transform duration-300 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 font-sans text-[12px] tracking-[0.08em] text-[#D7BE88]/80">
              <span>Scroll along the facets</span>
              <ChevronDown className="h-3.5 w-3.5 animate-bounce" aria-hidden="true" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
