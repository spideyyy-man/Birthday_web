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
      {/* Sticky Editorial Overlay over the Floating Vertical-Oval Sculpted Gemstones */}
      <div className="pointer-events-none sticky top-0 flex h-screen w-full flex-col justify-between px-5 pb-7 pt-14 sm:px-8 sm:pb-9 sm:pt-6 md:px-12 md:pb-11 md:pt-7">
        {/* Top-Center Humorous Creative 3-Word Heading — stays gracefully present throughout */}
        <div
          className="mx-auto w-full max-w-[640px] text-center transition-all duration-500"
          style={{
            textShadow:
              '0 2px 12px rgba(6, 12, 28, 0.98), 0 6px 26px rgba(6, 12, 28, 0.88)',
          }}
        >
          <div className="flex items-center justify-center gap-3" aria-hidden="true">
            <span className="h-px w-7 bg-[#F0D69A]/50 sm:w-10" />
            <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.24em] text-[#F0D69A] sm:text-[11px]">
              Field Specs · 100% Unofficial
            </p>
            <span className="h-px w-7 bg-[#F0D69A]/50 sm:w-10" />
          </div>

          <h1
            data-testid="study-creative-heading"
            className={`mt-1.5 font-study-title font-medium leading-[1.04] tracking-[-0.01em] text-[#FFFFFF] transition-all duration-500 ${
              showQualityCopy
                ? 'text-[26px] opacity-90 sm:text-[34px] md:text-[38px]'
                : 'text-[34px] opacity-100 sm:text-[44px] md:text-[52px]'
            }`}
          >
            Anatomy of{' '}
            <span className="italic text-[#F4D99B]">{content.recipientName}</span>
          </h1>

          <p
            className={`mx-auto mt-1.5 max-w-md font-study-title text-[15px] italic leading-snug text-[#DCE8F8] transition-all duration-500 sm:text-[18px] ${
              showQualityCopy
                ? 'max-h-0 overflow-hidden opacity-0'
                : 'max-h-16 opacity-95'
            }`}
          >
            {content.chapter3.headline}
          </p>
        </div>

        {/* Middle Stage: Organic Borderless Quality Typography Opposite Each Active Gemstone */}
        <div
          className={`mx-auto my-auto flex w-full max-w-[1340px] flex-1 items-end justify-center pb-3 text-center md:items-center md:pb-0 md:text-left ${
            showQualityCopy && textSide === 'right' ? 'md:justify-end' : 'md:justify-start'
          }`}
        >
          {showQualityCopy ? (
            <div
              className="w-full max-w-[440px] px-2 py-2 transition-opacity duration-400 sm:px-3"
              style={{
                opacity: studyState.captionOpacity,
                textShadow:
                  '0 2px 10px rgba(4, 9, 24, 0.98), 0 4px 22px rgba(4, 9, 24, 0.94), 0 0 38px rgba(4, 9, 24, 0.84)',
              }}
            >
              <h2
                data-testid="study-active-trait"
                className="font-study-title text-[32px] font-medium leading-[1.06] tracking-[-0.01em] text-[#FFFFFF] sm:text-[44px] md:text-[50px]"
              >
                {traitNameText}
              </h2>

              <div className="mx-auto mt-3 h-px w-14 bg-[#F0D69A]/65 sm:mt-4 md:mx-0" aria-hidden="true" />

              <div className="mt-3 min-h-[3.25rem] font-sans text-[15px] leading-[1.68] text-[#EFF5FD] sm:mt-4 sm:min-h-[4rem] sm:text-[16.5px] sm:leading-[1.72]">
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
          ) : null}
        </div>

        {/* Bottom Row: Subtle Depth Rail + Natural Borderless Continuation Cue */}
        <div className="mx-auto flex w-full max-w-[1340px] flex-wrap items-end justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-2" aria-hidden="true">
            {stars.map((star, idx) => {
              const isActive = studyState.phase === 'quality' && idx === studyState.activeIndex;
              const isVisited =
                studyState.isOutroReached ||
                (studyState.phase === 'quality' && idx < studyState.activeIndex);
              return (
                <span
                  key={star.id}
                  className="block h-[2.5px] rounded-full transition-all duration-400"
                  style={{
                    width: isActive ? '26px' : '10px',
                    backgroundColor: isActive
                      ? '#F0D69A'
                      : isVisited
                        ? 'rgba(240, 214, 154, 0.58)'
                        : 'rgba(200, 220, 240, 0.28)',
                  }}
                />
              );
            })}
          </div>

          {showWideOutro ? (
            <div
              data-testid="ch3-outro-cta"
              className="pointer-events-auto flex flex-col items-end gap-1.5 text-right transition-all duration-500"
              style={{
                opacity: studyState.outroReveal,
                transform: `translateY(${(1 - studyState.outroReveal) * 14}px)`,
                textShadow:
                  '0 2px 10px rgba(4, 9, 24, 0.98), 0 6px 24px rgba(4, 9, 24, 0.90)',
              }}
            >
              <p className="font-study-title text-[15px] italic text-[#F0D69A] sm:text-[16px]">
                And now, a few wishes...
              </p>
              <button
                type="button"
                data-testid="ch3-continue-btn"
                onClick={onNextChapter}
                className="group inline-flex items-center gap-2.5 border-b border-[#F0D69A]/85 pb-1 font-study-title text-[21px] tracking-wide text-[#FFFFFF] transition-all hover:border-[#FFFFFF] hover:text-[#F0D69A] sm:gap-3 sm:text-[24px] cursor-pointer"
              >
                <Sparkles className="h-4 w-4 text-[#F0D69A]" aria-hidden="true" />
                <span>Step into the Garden</span>
                <ArrowRight
                  className="h-4 w-4 text-[#F0D69A] transition-transform duration-300 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </button>
            </div>
          ) : (
            <div
              className="flex items-center gap-1.5 font-sans text-[11px] font-medium tracking-[0.06em] text-[#F3DFB0] sm:gap-2 sm:text-[12px]"
              style={{ textShadow: '0 2px 12px rgba(4, 9, 24, 0.96)' }}
            >
              <span>Scroll along the facets</span>
              <ChevronDown className="h-3.5 w-3.5 animate-bounce text-[#F0D69A]" aria-hidden="true" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
