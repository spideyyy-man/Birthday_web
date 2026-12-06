import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { SceneId } from '../config/themeTokens';
import { audioManager } from '../core/audioManager';

interface ChapterContinueButtonProps {
  sceneId: SceneId;
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary';
  direction?: 'forward' | 'backward' | 'none';
  disabled?: boolean;
  className?: string;
  testId?: string;
}

interface ButtonPalette {
  primary: string;
  secondary: string;
}

const SCENE_BUTTON_STYLES: Record<SceneId, ButtonPalette> = {
  // Environment 1: Investigation Room (Antique Brass & Paper Cream over Dark Walnut/Burgundy)
  1: {
    primary:
      'border-[#C29A65] bg-[#C29A65] text-[#211A1B] shadow-[0_10px_28px_rgba(17,11,11,0.45)] hover:bg-[#D4AE7A] hover:border-[#E8DCC7]',
    secondary:
      'border-[#C29A65]/45 bg-[#211A1B]/85 text-[#E8DCC7] hover:border-[#C29A65] hover:bg-[#542D35]/85',
  },
  // Environment 2: Evidence Archive (Warm Amber & Charcoal Blue Nostalgic Vault)
  2: {
    primary:
      'border-[#C4A989] bg-[#C4A989] text-[#20232B] shadow-[0_10px_28px_rgba(12,15,22,0.45)] hover:bg-[#D6BEA0] hover:border-[#F3E9DA]',
    secondary:
      'border-[#C4A989]/38 bg-[#20232B]/84 text-[#F3E9DA] hover:border-[#C4A989] hover:bg-[#39434A]/90',
  },
  // Environment 3: Character Study (Soft Champagne & Muted Lavender on Midnight Navy)
  3: {
    primary:
      'border-[#D7BE88] bg-[#D7BE88] text-[#101A30] shadow-[0_10px_28px_rgba(7,12,26,0.45)] hover:bg-[#E5CFA0] hover:border-[#EEF2F8]',
    secondary:
      'border-[#9FB8CE]/38 bg-[#192B49]/80 text-[#EEF2F8] hover:border-[#D7BE88] hover:text-[#D7BE88]',
  },
  // Environment 4: Good Wishes (Champagne Gold & Peach Cream in Midnight Plum Twilight Garden)
  4: {
    primary:
      'border-[#E8B978] bg-[#E8B978] text-[#28213F] shadow-[0_12px_30px_rgba(17,12,30,0.48)] hover:bg-[#F2CB92] hover:border-[#F4DCC1]',
    secondary:
      'border-[#E8B978]/38 bg-[#28213F]/86 text-[#F4DCC1] hover:border-[#E8B978] hover:bg-[#49365D]/88',
  },
  // Environment 5A: Personal Letter (Honey Amber & Champagne in Golden Hour Revelation)
  letter: {
    primary:
      'border-[#F5DFC0] bg-[#D6A45E] text-[#2D1F34] shadow-[0_12px_32px_rgba(32,18,28,0.46)] hover:bg-[#E6BA78] hover:border-[#FFF4E0]',
    secondary:
      'border-[#F5DFC0]/42 bg-[#382A40]/86 text-[#F5DFC0] hover:border-[#E9A58E] hover:text-[#FFEAD2]',
  },
  // Environment 5B: Birthday Finale (Champagne Gold & Velvet Burgundy on Theatre Black)
  5: {
    primary:
      'border-[#E1BE79] bg-[#E1BE79] text-[#171419] shadow-[0_12px_32px_rgba(10,6,10,0.52)] hover:bg-[#EED092] hover:border-[#F7EBD7]',
    secondary:
      'border-[#E1BE79]/40 bg-[#171419]/85 text-[#F7EBD7] hover:border-[#E1BE79] hover:bg-[#542334]/85',
  },
};

export function ChapterContinueButton({
  sceneId,
  label,
  onClick,
  variant = 'primary',
  direction = 'forward',
  disabled = false,
  className = '',
  testId,
}: ChapterContinueButtonProps) {
  const palette = SCENE_BUTTON_STYLES[sceneId][variant];

  const handleClick = () => {
    if (disabled) return;
    audioManager.playSubtleClick();
    onClick();
  };

  return (
    <button
      type="button"
      data-testid={testId}
      disabled={disabled}
      onClick={handleClick}
      className={`group inline-flex min-h-[44px] items-center justify-center gap-2.5 whitespace-nowrap shrink-0 rounded-md border px-6 py-2.5 text-[12px] font-semibold uppercase tracking-[0.18em] transition-all duration-300 ease-out cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${palette} ${className}`}
    >
      {direction === 'backward' && (
        <ArrowLeft
          className="h-3.5 w-3.5 transition-transform duration-300 ease-out group-hover:-translate-x-1"
          aria-hidden="true"
        />
      )}
      <span className="transition-transform duration-300 ease-out group-hover:translate-x-[1px]">
        {label}
      </span>
      {direction === 'forward' && (
        <ArrowRight
          className="h-3.5 w-3.5 transition-transform duration-300 ease-out group-hover:translate-x-1.5"
          aria-hidden="true"
        />
      )}
    </button>
  );
}
