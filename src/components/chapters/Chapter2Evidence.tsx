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

  // Distinct per-memory typography placement matching each 3D photograph's unique spatial framing
  const layoutIndex = scrollState.activeIndex % 4;
  const stagePositionClass =
    layoutIndex === 0
      ? 'items-end justify-end pb-4 md:items-center md:justify-end md:pb-0' // Polaroid left -> text right
      : layoutIndex === 1
        ? 'items-end justify-center pb-5 md:pb-8 text-center' // Wide 35mm upper-center -> text centered below
        : layoutIndex === 2
          ? 'items-end justify-start pb-4 md:items-center md:justify-start md:pb-0' // Vertical strip right -> text left
          : 'items-end justify-end pb-5 md:pb-10'; // Tilted print upper-left -> text lower-right

  const captionContainerClass =
    layoutIndex === 1 ? 'w-full max-w-[640px]' : 'w-full max-w-[430px]';

  return (
    <section
      ref={runwayRef}
      aria-label="Evidence Archive"
      data-testid="chapter-2-stage"
      className="relative w-full min-h-[690vh] select-none"
    >
      {/* Sticky Full-Viewport Editorial Overlay over the Floating 3D Gallery */}
      <div className="pointer-events-none sticky top-0 flex h-screen w-full flex-col justify-between px-6 pb-8 pt-6 md:px-12 md:pb-10 md:pt-8">
        {/* Top-Left Uncluttered Title — zero chapter numbers, zero top-right 02/04 counter */}
        <div
          className="max-w-[460px] pr-36"
          style={{ textShadow: '0 2px 18px rgba(12, 15, 22, 0.88)' }}
        >
          <p className="font-sans text-[11px] font-medium tracking-[0.14em] text-[#C4A989]/90">
            {content.organisationName}
          </p>
          <h1 className="mt-1 font-ev-title text-[30px] leading-[1.06] tracking-[-0.01em] text-[#F3E9DA] md:text-[38px]">
            {content.chapter2.headline}
          </h1>
        </div>

        {/* Dynamic Per-Item Spatial Typography (hidden during wide establishing shot so all photos breathe) */}
        <div
          className={`mx-auto my-auto flex w-full max-w-[1380px] flex-1 transition-all duration-500 ${stagePositionClass}`}
        >
          {!scrollState.isWideIntro && scrollState.outroProgress < 0.72 && (
            <div
              data-testid="evidence-caption-column"
              className={`${captionContainerClass} transition-opacity duration-500`}
              style={{
                opacity: scrollState.captionOpacity,
                textShadow: '0 2px 20px rgba(12, 15, 22, 0.94)',
              }}
            >
              <p
                data-testid="evidence-active-number"
                className="font-sans text-[12px] tracking-[0.12em] text-[#C4A989]"
              >
                {activeItem.evidenceNumber}
              </p>

              <h2
                data-testid="evidence-active-title"
                className="mt-1.5 font-ev-title text-[32px] leading-[1.08] tracking-[-0.01em] text-[#F3E9DA] sm:text-[42px]"
              >
                {activeItem.title}
              </h2>

              <div
                className={`mt-3.5 h-px w-14 bg-[#A77D68]/70 ${layoutIndex === 1 ? 'mx-auto' : ''}`}
                aria-hidden="true"
              />

              <div className="mt-3.5 min-h-[3.75rem] font-sans text-[15px] leading-[1.72] text-[#EADFD0]/95 sm:text-[16px]">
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
                  className="mt-3 font-ev-hand text-[23px] leading-snug text-[#D9BFA6]"
                >
                  {personalNoteText}
                </p>
              )}

              {activeItem.photoAttribution && (
                <p
                  data-testid="evidence-photo-credit"
                  className="mt-3 font-sans text-[10px] tracking-[0.06em] text-[#C4A989]/55"
                >
                  {activeItem.photoAttribution.photographer !== 'Pexels Contributor'
                    ? `Photo by ${activeItem.photoAttribution.photographer} · ${activeItem.photoAttribution.source}`
                    : `Photo via ${activeItem.photoAttribution.source}`}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Bottom Row: Subtle depth whisper -> Diegetic Archive Folio Tab to Character Study */}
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
                  className="block h-[2px] rounded-full transition-all duration-400"
                  style={{
                    width: isCurrent ? '24px' : '10px',
                    backgroundColor: isCurrent
                      ? '#C4A989'
                      : isPast
                        ? 'rgba(196, 169, 137, 0.42)'
                        : 'rgba(196, 169, 137, 0.16)',
                  }}
                />
              );
            })}
          </div>

          {scrollState.outroProgress > 0.15 ? (
            <div
              data-testid="ch2-outro-cta"
              className="pointer-events-auto flex flex-col items-end gap-2.5 text-right transition-all duration-500"
              style={{
                opacity: scrollState.outroProgress,
                transform: `translateY(${(1 - scrollState.outroProgress) * 14}px)`,
                textShadow: '0 2px 14px rgba(12, 15, 22, 0.9)',
              }}
            >
              <p className="font-ev-hand text-[24px] text-[#C4A989]">
                There&apos;s more to this person...
              </p>
              <button
                type="button"
                data-testid="ch2-continue-btn"
                onClick={onNextChapter}
                className="group inline-flex items-center gap-3 border-b border-[#C4A989]/70 pb-1.5 font-ev-title text-[24px] tracking-wide text-[#F3E9DA] transition-all hover:border-[#F3E9DA] hover:text-[#C4A989] cursor-pointer"
              >
                <span>Open Character Study</span>
                <ArrowRight
                  className="h-4 w-4 text-[#C4A989] transition-transform duration-300 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </button>
            </div>
          ) : (
            <div
              className="flex items-center gap-2 font-sans text-[12px] tracking-[0.08em] text-[#C4A989]/80 transition-opacity duration-500"
              style={{ opacity: Math.max(0.2, 1 - progress * 1.4) }}
            >
              <span>Scroll gently through the archive</span>
              <ChevronDown className="h-3.5 w-3.5 animate-bounce" aria-hidden="true" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
