import type { ChapterId, SceneId } from '../config/themeTokens';

export type GiftLifecyclePhase = 'idle' | 'opening' | 'reveal' | 'closing';

export interface GiftInteractionMachine {
  activeGiftId: string | null;
  phase: GiftLifecyclePhase;
  queuedGiftId: string | null;
  completedGiftIds: string[];
}

export interface ExperienceProgress {
  activeScene: SceneId;
  activeChapter: ChapterId;
  completedChapters: ChapterId[];
  inspectedEvidenceIds: string[];
  discoveredStarIds: string[];
  starConnectionOrder: string[];
  openedWishIds: string[];
  sealedLetterOpened: boolean;
  extinguishedCandles: boolean[];
  celebrationTriggered: boolean;
}

export function sceneToNavChapter(scene: SceneId): ChapterId {
  return scene === 'letter' ? 5 : scene;
}

export function createInitialProgress(
  candleCount = 5,
  startChapter: ChapterId = 1,
  startScene?: SceneId
): ExperienceProgress {
  const activeScene: SceneId = startScene ?? startChapter;
  const activeChapter: ChapterId = sceneToNavChapter(activeScene);
  return {
    activeScene,
    activeChapter,
    completedChapters: [],
    inspectedEvidenceIds: [],
    discoveredStarIds: [],
    starConnectionOrder: [],
    openedWishIds: [],
    sealedLetterOpened: false,
    extinguishedCandles: Array.from({ length: candleCount }, () => false),
    celebrationTriggered: false,
  };
}

export function createInitialGiftMachine(initialCompleted: string[] = []): GiftInteractionMachine {
  return {
    activeGiftId: null,
    phase: 'idle',
    queuedGiftId: null,
    completedGiftIds: [...initialCompleted],
  };
}

/**
 * Pure state transitions for Chapter 4 Gift Lifecycle:
 * Guarantees ONLY ONE gift may be open at a time and queues a newly clicked gift
 * cleanly behind the current gift's closing animation.
 */
export function requestGiftSelection(
  machine: GiftInteractionMachine,
  giftId: string
): GiftInteractionMachine {
  // Clicking the currently revealed gift closes it cleanly
  if (machine.activeGiftId === giftId) {
    if (machine.phase === 'reveal' || machine.phase === 'opening') {
      return {
        ...machine,
        phase: 'closing',
        queuedGiftId: null,
      };
    }
    return machine;
  }

  // No active gift: immediately begin opening
  if (machine.activeGiftId === null || machine.phase === 'idle') {
    return {
      ...machine,
      activeGiftId: giftId,
      phase: 'opening',
      queuedGiftId: null,
    };
  }

  // Another gift is currently open or opening: close it first and queue the new one
  return {
    ...machine,
    phase: 'closing',
    queuedGiftId: giftId,
  };
}

export function requestGiftClose(machine: GiftInteractionMachine): GiftInteractionMachine {
  if (!machine.activeGiftId || machine.phase === 'idle' || machine.phase === 'closing') {
    return machine;
  }
  return {
    ...machine,
    phase: 'closing',
    queuedGiftId: null,
  };
}

export function advanceGiftPhase(machine: GiftInteractionMachine): GiftInteractionMachine {
  if (machine.phase === 'opening' && machine.activeGiftId) {
    const completed = machine.completedGiftIds.includes(machine.activeGiftId)
      ? machine.completedGiftIds
      : [...machine.completedGiftIds, machine.activeGiftId];
    return {
      ...machine,
      phase: 'reveal',
      completedGiftIds: completed,
    };
  }

  if (machine.phase === 'closing') {
    if (machine.queuedGiftId) {
      return {
        ...machine,
        activeGiftId: machine.queuedGiftId,
        phase: 'opening',
        queuedGiftId: null,
      };
    }
    return {
      ...machine,
      activeGiftId: null,
      phase: 'idle',
      queuedGiftId: null,
    };
  }

  return machine;
}

export function markChapterCompleted(
  state: ExperienceProgress,
  chapter: ChapterId
): ExperienceProgress {
  if (state.completedChapters.includes(chapter)) {
    return state;
  }
  return {
    ...state,
    completedChapters: [...state.completedChapters, chapter],
  };
}

export function clampChapter(value: number): ChapterId {
  if (value <= 1) return 1;
  if (value >= 5) return 5;
  return Math.round(value) as ChapterId;
}

export function getNextChapter(current: ChapterId): ChapterId | null {
  if (current >= 5) return null;
  return (current + 1) as ChapterId;
}

export function getPrevChapter(current: ChapterId): ChapterId | null {
  if (current <= 1) return null;
  return (current - 1) as ChapterId;
}

export function recordEvidenceInspection(
  state: ExperienceProgress,
  evidenceId: string
): ExperienceProgress {
  if (state.inspectedEvidenceIds.includes(evidenceId)) {
    return state;
  }
  return {
    ...state,
    inspectedEvidenceIds: [...state.inspectedEvidenceIds, evidenceId],
  };
}

export function discoverConstellationStar(
  state: ExperienceProgress,
  starId: string
): ExperienceProgress {
  const alreadyDiscovered = state.discoveredStarIds.includes(starId);
  const nextOrder =
    state.starConnectionOrder[state.starConnectionOrder.length - 1] === starId
      ? state.starConnectionOrder
      : [...state.starConnectionOrder, starId];
  return {
    ...state,
    discoveredStarIds: alreadyDiscovered
      ? state.discoveredStarIds
      : [...state.discoveredStarIds, starId],
    starConnectionOrder: nextOrder,
  };
}

export function getConstellationEdges(order: string[]): Array<[string, string]> {
  const edges: Array<[string, string]> = [];
  const seen = new Set<string>();
  for (let i = 1; i < order.length; i++) {
    const a = order[i - 1];
    const b = order[i];
    if (a === b) continue;
    const key = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (!seen.has(key)) {
      seen.add(key);
      edges.push([a, b]);
    }
  }
  return edges;
}

export function openWishGift(
  state: ExperienceProgress,
  wishId: string
): ExperienceProgress {
  if (state.openedWishIds.includes(wishId)) {
    return state;
  }
  return {
    ...state,
    openedWishIds: [...state.openedWishIds, wishId],
  };
}

export function areAllWishesExplored(
  openedWishIds: string[],
  totalWishes: number
): boolean {
  if (totalWishes <= 0) return true;
  return openedWishIds.length >= totalWishes;
}

export function extinguishCandle(
  state: ExperienceProgress,
  index: number
): ExperienceProgress {
  if (index < 0 || index >= state.extinguishedCandles.length) {
    return state;
  }
  if (state.extinguishedCandles[index]) {
    return state;
  }
  const nextCandles = [...state.extinguishedCandles];
  nextCandles[index] = true;
  const allOut = nextCandles.every(Boolean);
  return {
    ...state,
    extinguishedCandles: nextCandles,
    celebrationTriggered: allOut || state.celebrationTriggered,
  };
}

export function extinguishNextLitCandle(state: ExperienceProgress): {
  nextState: ExperienceProgress;
  extinguishedIndex: number;
} {
  const nextIndex = state.extinguishedCandles.findIndex((out) => !out);
  if (nextIndex === -1) {
    return { nextState: state, extinguishedIndex: -1 };
  }
  return {
    nextState: extinguishCandle(state, nextIndex),
    extinguishedIndex: nextIndex,
  };
}

export function getRemainingLitCandles(extinguishedCandles: boolean[]): number {
  return extinguishedCandles.filter((out) => !out).length;
}

/**
 * Computes natural typing delay (in ms) for a given character inside a string,
 * adding expressive pauses at punctuation and line breaks.
 */
export function computeTypewriterDelay(
  text: string,
  index: number,
  baseMinMs = 36,
  baseMaxMs = 50,
  seedFraction = 0.5
): number {
  const clampedSeed = Math.max(0, Math.min(1, seedFraction));
  const base = Math.round(baseMinMs + (baseMaxMs - baseMinMs) * clampedSeed);
  const char = text[index] ?? '';
  const nextChar = text[index + 1] ?? '';

  if (char === '\n') {
    return base + 260;
  }
  if (char === '.' && nextChar === '.') {
    return base + 170;
  }
  if (char === '.' || char === '!' || char === '?') {
    return base + 240;
  }
  if (char === ',' || char === ';' || char === ':') {
    return base + 120;
  }
  if (char === '—' || char === '-') {
    return base + 100;
  }
  if (char === ' ') {
    return Math.max(16, Math.round(base * 0.72));
  }
  return base;
}

export interface InitialRouteOptions {
  chapter: ChapterId;
  scene: SceneId;
  autostart: boolean;
  skipAnimations: boolean;
}

export function parseInitialRoute(search: string): InitialRouteOptions {
  const params = new URLSearchParams(search);
  const autostart = params.get('autostart') === '1';
  const rawScene = params.get('scene');
  const rawChapter = Number(params.get('chapter'));

  let scene: SceneId = 1;
  let chapter: ChapterId = 1;

  if (rawScene === 'letter') {
    scene = 'letter';
    chapter = 5;
  } else if (Number.isFinite(rawChapter) && rawChapter >= 1 && rawChapter <= 5) {
    chapter = clampChapter(rawChapter);
    scene = chapter;
  }

  const skipAnimations = autostart || params.get('skip') === '1';
  return { chapter, scene, autostart, skipAnimations };
}

export function interpolateRecipientCopy(
  template: string,
  recipientName: string,
  senderName: string,
  birthdayDate: string
): string {
  return template
    .replaceAll('[Recipient Name]', recipientName)
    .replaceAll('[Your Name]', senderName)
    .replaceAll('[Birthday Date]', birthdayDate);
}
