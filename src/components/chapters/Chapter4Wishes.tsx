import { useEffect, useRef, type MutableRefObject } from 'react';
import { ArrowRight, ChevronDown, Mail } from 'lucide-react';
import type { BirthdayContentConfig } from '../../config/birthdayContent';
import { interpolateRecipientCopy } from '../../core/experienceState';
import { computeGiftScrollState } from '../../core/scrollChoreography';
import { useScrollChapter } from '../../core/useScrollChapter';
import { audioManager } from '../../core/audioManager';
import { Typewriter } from '../Typewriter';

interface Chapter4WishesProps {
  content: BirthdayContentConfig;
  scrollProgressRef: MutableRefObject<number>;
  skipAnimations: boolean;
  reducedMotion: boolean;
  onRecordOpenedWish?: (id: string) => void;
  onOpenLetterScene: () => void;
}

export function Chapter4Wishes({
  content,
  scrollProgressRef,
  skipAnimations,
  reducedMotion,
  onRecordOpenedWish,
  onOpenLetterScene,
}: Chapter4WishesProps) {
  const runwayRef = useRef<HTMLElement | null>(null);
  const wishes = content.chapter4.wishes;

  const { progress } = useScrollChapter(runwayRef, {
    externalProgressRef: scrollProgressRef,
    initialProgress: 0,
    stateQuantizeStep: 0.008,
  });

  const giftState = computeGiftScrollState(progress, Math.max(1, wishes.length));
  const activeWish = wishes[giftState.activeIndex] ?? wishes[0];

  const playedIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    giftState.openedIndices.forEach((idx) => {
      const wish = wishes[idx];
      if (!wish) return;
      if (onRecordOpenedWish) {
        onRecordOpenedWish(wish.id);
      }
      if (!playedIdsRef.current.has(wish.id)) {
        playedIdsRef.current.add(wish.id);
        audioManager.playGiftOpen();
      }
    });
  }, [giftState.openedIndices, wishes, onRecordOpenedWish]);

  if (!activeWish) return null;

  const activeWishText = interpolateRecipientCopy(
    activeWish.wishText,
    content.recipientName,
    content.senderName,
    content.birthdayDate
  );

  const paperVisible =
    !giftState.isWideIntro && !giftState.isOutroReached && giftState.paperRise > 0.08;
  const paperOpacity = Math.min(1, giftState.textReveal) * (1 - giftState.outroProgress);
  const paperScaleY = 0.44 + giftState.paperUnfold * 0.56;
  const paperTranslateY = (1 - giftState.paperRise) * 40;

  return (
    <section
      ref={runwayRef}
      aria-label="The Garden of Possibilities"
      data-testid="chapter-4-stage"
      className="relative w-full min-h-[720vh] select-none"
    >
      {/* Sticky Full-Viewport Twilight Garden Overlay */}
      <div className="pointer-events-none sticky top-0 flex h-screen w-full flex-col justify-between px-5 pb-7 pt-5 sm:px-8 sm:pb-9 sm:pt-6 md:px-12 md:pb-11 md:pt-8">
        {/* Top-Left Literary Serif Title — clean single heading without duplicate eyebrow */}
        <div
          className="max-w-lg pr-28 sm:pr-36"
          style={{
            textShadow:
              '0 2px 12px rgba(20, 12, 34, 0.96), 0 6px 26px rgba(20, 12, 34, 0.84)',
          }}
        >
          <p className="font-sans text-[10px] font-medium uppercase tracking-[0.18em] text-[#E8B978] sm:text-[11px]">
            Wishes for {content.recipientName}
          </p>
          <h1 className="mt-1 font-wish-serif text-[24px] font-normal leading-[1.1] tracking-[-0.01em] text-[#FFF4E2] sm:text-[32px] md:text-[38px]">
            {content.chapter4.headline}
          </h1>
        </div>

        {/* Middle Stage: Unfolding Peach Cream Paper Synchronized with Active 3D Gift Opening */}
        <div className="mx-auto my-auto flex w-full max-w-[1340px] flex-1 items-end justify-center pb-3 md:items-center md:justify-end md:pb-0">
          {paperVisible ? (
            <div
              data-testid="wish-paper-reveal"
              className="wish-paper-sheet w-full max-w-[440px] border border-[#E8B978]/45 px-5 py-4 text-[#28213F] shadow-[0_26px_64px_rgba(16,10,28,0.56)] sm:px-8 sm:py-7"
              style={{
                opacity: paperOpacity,
                transform: reducedMotion
                  ? 'none'
                  : `translate3d(0, ${paperTranslateY.toFixed(1)}px, 0) scaleY(${paperScaleY.toFixed(3)})`,
                transformOrigin: '50% 100%',
              }}
            >
              <p className="font-sans text-[10.5px] font-semibold tracking-[0.14em] text-[#5B3A68] sm:text-[11px]">
                For {content.recipientName}
              </p>

              <h2
                data-testid="wish-active-title"
                className="mt-1 font-wish-serif text-[22px] font-medium leading-[1.15] tracking-tight text-[#231B38] sm:mt-1.5 sm:text-[32px]"
              >
                {activeWish.title}
              </h2>

              <div className="my-3 h-px w-14 bg-[#5B3A68]/35 sm:my-4" aria-hidden="true" />

              <div className="min-h-[3.5rem] font-wish-serif text-[15.5px] italic leading-[1.64] text-[#2F2142] sm:min-h-[4.25rem] sm:text-[18px] sm:leading-[1.7]">
                <Typewriter
                  key={`wish-${activeWish.id}-${activeWishText}`}
                  text={activeWishText}
                  minSpeedMs={18}
                  maxSpeedMs={28}
                  instant={skipAnimations || reducedMotion}
                  sound={false}
                />
              </div>
            </div>
          ) : !giftState.isWideIntro && !giftState.isOutroReached ? (
            <div
              className="w-fit px-5 py-2 text-center md:text-right"
              style={{
                textShadow:
                  '0 2px 12px rgba(18, 10, 32, 0.96), 0 6px 26px rgba(18, 10, 32, 0.84)',
              }}
            >
              <p className="font-wish-serif text-[24px] italic text-[#FFF4E2] sm:text-[28px]">
                {activeWish.title}
              </p>
            </div>
          ) : null}
        </div>

        {/* Bottom Row: Quiet Progress Rail + Glowing Letter Continuation Trigger */}
        <div className="mx-auto flex w-full max-w-[1340px] flex-wrap items-end justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-2" aria-hidden="true">
            {wishes.map((wish, idx) => {
              const isActive =
                !giftState.isWideIntro &&
                idx === giftState.activeIndex &&
                !giftState.isOutroReached;
              const isOpened = giftState.openedIndices.includes(idx) || giftState.isOutroReached;
              return (
                <span
                  key={wish.id}
                  className="block h-[2px] rounded-full transition-all duration-400"
                  style={{
                    width: isActive ? '24px' : '10px',
                    backgroundColor: isActive
                      ? '#E8B978'
                      : isOpened
                        ? 'rgba(213, 143, 145, 0.72)'
                        : 'rgba(244, 220, 193, 0.22)',
                  }}
                />
              );
            })}
          </div>

          {giftState.outroProgress > 0.15 ? (
            <div
              data-testid="wishes-all-explored-prompt"
              className="pointer-events-auto flex flex-col items-end gap-2 text-right transition-all duration-500"
              style={{
                opacity: giftState.outroProgress,
                transform: `translateY(${(1 - giftState.outroProgress) * 14}px)`,
                textShadow: '0 2px 18px rgba(22, 15, 38, 0.94)',
              }}
            >
              <p className="font-wish-serif text-[16px] italic text-[#E8B978] sm:text-[17px]">
                One last thing...
              </p>
              <button
                type="button"
                data-testid="ch4-read-letter-btn"
                onClick={onOpenLetterScene}
                className="group inline-flex items-center gap-3 rounded-full border border-[#E8B978]/65 bg-[#28213F]/88 px-5 py-2.5 font-wish-serif text-[17px] text-[#F4DCC1] shadow-[0_14px_38px_rgba(16,10,28,0.58)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#F4DCC1] hover:bg-[#3A2C55] sm:px-6 sm:py-3 sm:text-[19px] cursor-pointer"
              >
                <Mail className="h-4 w-4 text-[#E8B978]" aria-hidden="true" />
                <span>{content.chapter4.letterButtonLabel || 'Read the Letter'}</span>
                <ArrowRight
                  className="h-4 w-4 text-[#E8B978] transition-transform duration-300 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </button>
            </div>
          ) : (
            <div
              className="flex items-center gap-1.5 font-sans text-[11px] font-medium tracking-[0.06em] text-[#F9DFB0] sm:gap-2 sm:text-[12px]"
              style={{ textShadow: '0 2px 12px rgba(18, 10, 32, 0.96)' }}
            >
              <span>Scroll along the garden path</span>
              <ChevronDown className="h-3.5 w-3.5 animate-bounce text-[#F5CB86]" aria-hidden="true" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
