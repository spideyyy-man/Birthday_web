import { useEffect, useRef, type MutableRefObject } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import type { BirthdayContentConfig } from '../../config/birthdayContent';
import { interpolateRecipientCopy } from '../../core/experienceState';
import { computeEvidenceScrollState } from '../../core/scrollChoreography';
import { useScrollChapter } from '../../core/useScrollChapter';
import { Typewriter } from '../Typewriter';

interface Chapter2EvidenceProps {
  content: BirthdayContentConfig;
  scrollProgressRef: MutableRefObject<number>;
  skipAnimations: boolean;
  reducedMotion: boolean;
  onRecordEvidence?: (id: string) => void;
  onNextChapter: () => void;
}

export function Chapter2Evidence({
  content,
  scrollProgressRef,
  skipAnimations,
  reducedMotion,
  onRecordEvidence,
  onNextChapter,
}: Chapter2EvidenceProps) {
  const runwayRef = useRef<HTMLElement | null>(null);
  const items = content.chapter2.items;

  const { progress } = useScrollChapter(runwayRef, {
    externalProgressRef: scrollProgressRef,
    initialProgress: 0,
    stateQuantizeStep: 0.01,
  });

  const scrollState = computeEvidenceScrollState(progress, Math.max(1, items.length));
  const activeItem = items[scrollState.activeIndex] ?? items[0];

  useEffect(() => {
    if (activeItem && onRecordEvidence) {
      onRecordEvidence(activeItem.id);
    }
  }, [activeItem, onRecordEvidence]);

  if (!activeItem) return null;

  const descriptionText = interpolateRecipientCopy(
    activeItem.description,
    content.recipientName,
    content.senderName,
    content.birthdayDate
  );
  const personalNoteText = interpolateRecipientCopy(
    activeItem.personalMessage,
    content.recipientName,
    content.senderName,
    content.birthdayDate
  );

  // Distinct per-memory typography placement on desktop; unified lower-half staging on mobile portrait
  const layoutIndex = scrollState.activeIndex % 4;
  const stagePositionClass =
    layoutIndex === 0
      ? 'items-end justify-center pb-2 text-center md:items-center md:justify-end md:pb-0 md:text-left'
      : layoutIndex === 1
        ? 'items-end justify-center pb-2 text-center md:pb-4'
        : layoutIndex === 2
          ? 'items-end justify-center pb-2 text-center md:items-center md:justify-start md:pb-0 md:text-left'
          : 'items-end justify-center pb-2 text-center md:items-center md:justify-end md:pb-0 md:text-left';

  const captionContainerClass =
    layoutIndex === 1 ? 'w-full max-w-[640px]' : 'w-full max-w-[470px]';

  const dividerAlignmentClass =
    layoutIndex === 1 ? 'mx-auto' : 'mx-auto md:mx-0';

  return (
    <section
      ref={runwayRef}
      aria-label="Evidence Archive"
      data-testid="chapter-2-stage"
      className="relative w-full min-h-[690vh] select-none"
    >
      {/* Sticky Full-Viewport Editorial Overlay over the Nocturnal Gallery */}
      <div className="pointer-events-none sticky top-0 flex h-screen w-full flex-col justify-between px-5 pb-6 pt-14 sm:px-8 sm:pb-8 sm:pt-6 md:px-12 md:pb-10 md:pt-7">
        {/* Top-Center Borderless Gallery Header — 100% unobstructed on desktop and mobile */}
        <div
          className="mx-auto w-full max-w-[580px] text-center"
          style={{
            textShadow:
              '0 2px 10px rgba(4, 12, 18, 0.98), 0 6px 26px rgba(4, 12, 18, 0.90)',
          }}
        >
          <p className="font-ev-hand text-[19px] font-medium leading-tight tracking-[0.03em] text-[#F0D4A8] sm:text-[22px] md:text-[24px]">
            {content.organisationName}
          </p>
          <h1 className="mt-0.5 font-ev-hand text-[36px] font-semibold leading-[0.98] text-[#FFF8EE] sm:text-[46px] md:text-[54px]">
            {content.chapter2.headline}
          </h1>
        </div>

        {/* Dynamic Per-Item Organic Typography — Handwritten Ink Style Across Every Memory */}
        <div
          className={`mx-auto my-auto flex w-full max-w-[1380px] flex-1 transition-all duration-500 ${stagePositionClass}`}
        >
          {!scrollState.isWideIntro && scrollState.outroProgress < 0.72 && (
            <div
              data-testid="evidence-caption-column"
              className={`${captionContainerClass} px-2 py-2 transition-opacity duration-500 sm:px-3`}
              style={{
                opacity: scrollState.captionOpacity,
                textShadow:
                  '0 2px 10px rgba(4, 11, 16, 0.98), 0 4px 22px rgba(4, 11, 16, 0.94), 0 0 38px rgba(4, 11, 16, 0.84)',
              }}
            >
              <h2
                data-testid="evidence-active-title"
                className="font-ev-hand text-[36px] font-semibold leading-[1.04] text-[#FFF9F0] sm:text-[46px] md:text-[54px]"
              >
                {activeItem.title}
              </h2>

              <div
                className={`mt-2 h-px w-16 bg-[#EBD0A4]/60 sm:mt-3 ${dividerAlignmentClass}`}
                aria-hidden="true"
              />

              <div className="mt-2.5 min-h-[2.75rem] font-ev-hand text-[23px] leading-[1.32] text-[#F7F1E7] sm:mt-3 sm:min-h-[3.25rem] sm:text-[27px] md:text-[29px]">
                <Typewriter
                  key={`ev-desc-${activeItem.id}-${descriptionText}`}
                  text={descriptionText}
                  minSpeedMs={20}
                  maxSpeedMs={32}
                  instant={skipAnimations || reducedMotion}
                  sound={false}
                />
              </div>

              {personalNoteText.trim() && (
                <p
                  data-testid="evidence-active-annotation"
                  className="mt-2 font-ev-hand text-[22px] leading-[1.3] text-[#F5D6B0] sm:mt-2.5 sm:text-[26px]"
                >
                  {personalNoteText}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Bottom Row: Subtle depth whisper -> Natural Borderless Continuation to Character Study */}
        <div className="mx-auto flex w-full max-w-[1380px] items-end justify-between gap-4">
          <div className="flex items-center gap-2" aria-hidden="true">
            {items.map((item, idx) => {
              const isCurrent =
                !scrollState.isWideIntro &&
                idx === scrollState.activeIndex &&
                !scrollState.isOutroReached;
              const isPast =
                (!scrollState.isWideIntro && idx < scrollState.activeIndex) ||
                scrollState.isOutroReached;
              return (
                <span
                  key={item.id}
                  className="block h-[2.5px] rounded-full transition-all duration-400"
                  style={{
                    width: isCurrent ? '26px' : '10px',
                    backgroundColor: isCurrent
                      ? '#F0D4A8'
                      : isPast
                        ? 'rgba(240, 212, 168, 0.55)'
                        : 'rgba(240, 212, 168, 0.24)',
                  }}
                />
              );
            })}
          </div>

          {scrollState.outroProgress > 0.15 ? (
            <div
              data-testid="ch2-outro-cta"
              className="pointer-events-auto flex flex-col items-end gap-1 text-right transition-all duration-500"
              style={{
                opacity: scrollState.outroProgress,
                transform: `translateY(${(1 - scrollState.outroProgress) * 14}px)`,
                textShadow:
                  '0 2px 10px rgba(4, 11, 16, 0.98), 0 6px 24px rgba(4, 11, 16, 0.90)',
              }}
            >
              <p className="font-ev-hand text-[23px] text-[#F0D4A8] sm:text-[27px]">
                There&apos;s more to this person...
              </p>
              <button
                type="button"
                data-testid="ch2-continue-btn"
                onClick={onNextChapter}
                className="group inline-flex items-center gap-2.5 border-b border-[#F0D4A8]/85 pb-0.5 font-ev-hand text-[28px] font-semibold tracking-[0.01em] text-[#FFF8EE] transition-all hover:border-[#FFF8EE] hover:text-[#F0D4A8] sm:gap-3 sm:text-[34px] cursor-pointer"
              >
                <span>Open Character Study</span>
                <ArrowRight
                  className="h-4 w-4 text-[#F0D4A8] transition-transform duration-300 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </button>
            </div>
          ) : (
            <div
              className="flex items-center gap-1.5 font-ev-hand text-[19px] font-medium tracking-[0.02em] text-[#F4DEC0] transition-opacity duration-500 sm:gap-2 sm:text-[22px]"
              style={{
                opacity: Math.max(0.65, 1 - progress * 0.85),
                textShadow: '0 2px 12px rgba(4, 11, 16, 0.96)',
              }}
            >
              <span>Scroll gently through the archive</span>
              <ChevronDown className="h-4 w-4 animate-bounce text-[#F0D4A8]" aria-hidden="true" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
