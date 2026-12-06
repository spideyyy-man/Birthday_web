import { useEffect, useRef, useState } from 'react';
import { Check, Compass, SlidersHorizontal, Volume2, VolumeX, X } from 'lucide-react';
import {
  SCENE_THEMES,
  type ChapterId,
  type SceneId,
} from '../config/themeTokens';
import { sceneToNavChapter } from '../core/experienceState';

interface NavigationBarProps {
  activeScene: SceneId;
  completedChapters: ChapterId[];
  websiteTitle: string;
  isMuted: boolean;
  hidePersonalize?: boolean;
  onSelectChapter: (chapter: ChapterId) => void;
  onSelectScene?: (scene: SceneId) => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
}

const STORY_STOPS: Array<{ scene: SceneId; label: string; navChapter: ChapterId }> = [
  { scene: 1, label: 'The Investigation', navChapter: 1 },
  { scene: 2, label: 'The Evidence', navChapter: 2 },
  { scene: 3, label: 'Character Study', navChapter: 3 },
  { scene: 4, label: 'The Wishes', navChapter: 4 },
  { scene: 'letter', label: 'The Letter', navChapter: 4 },
  { scene: 5, label: 'Birthday Finale', navChapter: 5 },
];

/**
 * Whisper-minimal floating corner controls — ZERO persistent navbar bar,
 * ZERO chapter progress bar, and ZERO Roman chapter numbering.
 * Keeps audio mute, Personalize drawer, and an optional on-demand story index
 * discreetly tucked into the upper-right corner so every 3D world owns 100% of the frame.
 */
export function NavigationBar({
  activeScene,
  completedChapters,
  isMuted,
  hidePersonalize = false,
  onSelectChapter,
  onSelectScene,
  onToggleMute,
  onOpenSettings,
}: NavigationBarProps) {
  const [indexOpen, setIndexOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const currentTheme = SCENE_THEMES[activeScene];

  useEffect(() => {
    if (!indexOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIndexOpen(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIndexOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, [indexOpen]);

  const handleJump = (stop: (typeof STORY_STOPS)[number]) => {
    setIndexOpen(false);
    if (onSelectScene) {
      onSelectScene(stop.scene);
    } else {
      onSelectChapter(stop.navChapter);
    }
  };

  const controlBg = currentTheme.isLightTheme
    ? 'rgba(56, 42, 64, 0.72)'
    : 'rgba(18, 16, 20, 0.56)';
  const controlText = '#F4EBDD';
  const controlBorder = 'rgba(244, 235, 221, 0.16)';

  return (
    <div
      ref={popoverRef}
      className="fixed right-4 top-4 z-30 flex flex-col items-end gap-2 select-none md:right-6 md:top-5"
      data-testid="corner-controls"
    >
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={isMuted ? 'Enable sound' : 'Mute sound'}
          aria-pressed={!isMuted}
          style={{
            backgroundColor: controlBg,
            borderColor: controlBorder,
            color: controlText,
          }}
          className="inline-flex h-8 w-8 items-center justify-center rounded-full border transition-opacity hover:opacity-100 opacity-75 cursor-pointer"
        >
          {isMuted ? (
            <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Volume2
              className="h-3.5 w-3.5"
              style={{ color: currentTheme.accent }}
              aria-hidden="true"
            />
          )}
        </button>

        {!hidePersonalize && (
          <button
            type="button"
            data-testid="open-personalize-btn"
            onClick={onOpenSettings}
            aria-label="Personalize birthday content"
            style={{
              backgroundColor: controlBg,
              borderColor: controlBorder,
              color: controlText,
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-medium tracking-wide transition-opacity hover:opacity-100 opacity-75 cursor-pointer"
          >
            <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
            <span className="hidden sm:inline">Personalize</span>
          </button>
        )}

        <button
          type="button"
          data-testid="story-index-toggle"
          onClick={() => setIndexOpen((prev) => !prev)}
          aria-label={indexOpen ? 'Close scenes menu' : 'Browse scenes'}
          aria-expanded={indexOpen}
          style={{
            backgroundColor: controlBg,
            borderColor: controlBorder,
            color: controlText,
          }}
          className="inline-flex h-8 w-8 items-center justify-center rounded-full border transition-opacity hover:opacity-100 opacity-75 cursor-pointer"
        >
          {indexOpen ? (
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Discreet on-demand scene index (hidden by default; zero persistent navbar) */}
      {indexOpen && (
        <nav
          aria-label="Story scenes"
          style={{
            backgroundColor: 'rgba(18, 16, 22, 0.94)',
            borderColor: 'rgba(244, 235, 221, 0.16)',
            color: '#F4EBDD',
          }}
          className="w-52 rounded-lg border p-2 shadow-2xl"
        >
          <div className="flex flex-col gap-0.5">
            {STORY_STOPS.map((stop) => {
              const isCurrent = activeScene === stop.scene;
              const isDone =
                completedChapters.includes(stop.navChapter) &&
                sceneToNavChapter(activeScene) !== stop.navChapter;

              return (
                <button
                  key={String(stop.scene)}
                  type="button"
                  data-testid={`scene-jump-${stop.scene}`}
                  onClick={() => handleJump(stop)}
                  aria-current={isCurrent ? 'page' : undefined}
                  style={{
                    color: isCurrent ? currentTheme.accent : 'rgba(244, 235, 221, 0.82)',
                    backgroundColor: isCurrent
                      ? 'rgba(244, 235, 221, 0.07)'
                      : 'transparent',
                  }}
                  className="flex items-center justify-between rounded-md px-3 py-2 text-left text-[12px] font-medium transition-colors hover:bg-white/10 cursor-pointer"
                >
                  <span>{stop.label}</span>
                  {isDone && (
                    <Check
                      className="h-3 w-3 opacity-70"
                      style={{ color: currentTheme.accent }}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
