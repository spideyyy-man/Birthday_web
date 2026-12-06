import { SCENE_THEMES, type SceneId } from '../config/themeTokens';

interface FallbackBackdropProps {
  sceneId: SceneId;
}

const BACKDROP_STYLES: Record<SceneId, string> = {
  1: 'bg-[radial-gradient(circle_at_35%_32%,#542D35_0%,#2C1E20_50%,#211A1B_100%)]',
  2: 'bg-[radial-gradient(circle_at_50%_34%,#39434A_0%,#29303A_52%,#20232B_100%)]',
  3: 'bg-[radial-gradient(circle_at_60%_38%,#192B49_0%,#14223C_54%,#101A30_100%)]',
  4: 'bg-[linear-gradient(180deg,#28213F_0%,#49365D_48%,#76547D_84%,#3A294C_100%)]',
  letter:
    'bg-[linear-gradient(180deg,#382A40_0%,#764A5B_34%,#C98D83_66%,#E9A58E_88%,#D6A45E_100%)]',
  5: 'bg-[radial-gradient(circle_at_50%_28%,#542334_0%,#26171E_54%,#171419_100%)]',
};

export function FallbackBackdrop({ sceneId }: FallbackBackdropProps) {
  const theme = SCENE_THEMES[sceneId];
  const strokeColor = theme.accent;

  return (
    <div
      className={`fixed inset-0 z-0 transition-colors duration-700 ${BACKDROP_STYLES[sceneId]}`}
      data-testid="scene-viewport"
      data-scene={String(sceneId)}
      data-rendered-scene={String(sceneId)}
      data-scene-ready="true"
      data-webgl-mode="fallback-2d"
      aria-hidden="true"
    >
      <svg
        className="h-full w-full opacity-20"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <radialGradient id="sceneAura" cx="50%" cy="42%" r="50%">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.34" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="720" cy="380" r="360" fill="url(#sceneAura)" />
        <line x1="96" y1="120" x2="1344" y2="120" stroke={strokeColor} strokeOpacity="0.16" />
        <line x1="96" y1="780" x2="1344" y2="780" stroke={strokeColor} strokeOpacity="0.16" />
      </svg>
    </div>
  );
}
