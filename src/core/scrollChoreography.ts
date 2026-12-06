/**
 * Pure scroll-to-choreography mapping functions for all scroll-driven chapters.
 * Decoupled from React and Three.js so every cinematic sequence is deterministic,
 * smooth, and verified via unit tests.
 */

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Converts window scroll geometry into a normalized [0, 1] chapter progress value.
 */
export function computeNormalizedScrollProgress(
  scrollY: number,
  containerTop: number,
  containerHeight: number,
  viewportHeight: number
): number {
  const scrollableDistance = Math.max(1, containerHeight - viewportHeight);
  return clamp01((scrollY - containerTop) / scrollableDistance);
}

export interface EvidenceScrollState {
  /** True during the initial wide 3/4 spatial overview before zooming into memory 0 */
  isWideIntro: boolean;
  /** 0..1 blend from wide spatial gallery into the memory sequence */
  introBlend: number;
  /** Active memory index (0 .. count - 1) */
  activeIndex: number;
  /** Local progress within the active memory slot [0, 1] */
  localT: number;
  /** Continuous floating index across memories (0 .. count - 1) with eased dwell plateaus */
  continuousIndex: number;
  /** Smooth [0, 1] visibility for the active memory's dynamic typography */
  captionOpacity: number;
  /** True once visitor reaches the final archive outro zone (reveals explicit archive trigger) */
  isOutroReached: boolean;
  /** Smooth [0, 1] opacity/presence for the outro trigger */
  outroProgress: number;
}

/**
 * Maps scroll [0, 1] across floating 3D Evidence memories at a comfortable, unhurried pace:
 * - [0.00, 0.09]: Wide three-quarter spatial view showing multiple memories at depth
 * - [0.09, 0.88]: Sequential memories 0..count-1 with generous reading dwell plateaus
 * - [0.88, 1.00]: Gentle archival settle revealing the physical archive continuation cue
 */
export function computeEvidenceScrollState(
  progress: number,
  count: number
): EvidenceScrollState {
  const p = clamp01(progress);
  const safeCount = Math.max(1, count);
  const introEnd = 0.09;
  const galleryEnd = 0.88;

  const isWideIntro = p < introEnd;
  const introBlend = smoothstep(0.0, introEnd, p);

  const gallerySpan = Math.max(0.001, galleryEnd - introEnd);
  const galleryNorm = clamp01((p - introEnd) / gallerySpan);

  // Give each memory slot a generous center plateau so reading feels deliberate
  const slotSpan = 1 / safeCount;
  const rawSlot = Math.min(safeCount - 1, Math.floor(galleryNorm * safeCount));
  const slotLocal = clamp01((galleryNorm - rawSlot * slotSpan) / slotSpan);

  // Smooth step between slots happens in the final 28% of each slot so the middle 60% dwells calmly
  const stepAdvance = smoothstep(0.72, 1.0, slotLocal);
  const continuousIndex = Math.min(safeCount - 1, rawSlot + stepAdvance);
  const activeIndex = Math.min(safeCount - 1, Math.round(continuousIndex));

  // Generous reading plateau: stays at 1.0 across ~82% of each stop and cross-fades cleanly only at the handoff seam
  const distFromActive = Math.abs(continuousIndex - activeIndex);
  const plateauFade = 1 - smoothstep(0.32, 0.48, distFromActive);
  const captionOpacity = isWideIntro
    ? 0
    : plateauFade * (1 - smoothstep(0.87, 0.94, p) * 0.35);

  const outroProgress = smoothstep(0.86, 0.96, p);
  const isOutroReached = p >= galleryEnd;

  return {
    isWideIntro,
    introBlend,
    activeIndex,
    localT: slotLocal,
    continuousIndex,
    captionOpacity: clamp01(captionOpacity),
    isOutroReached,
    outroProgress,
  };
}

export type StudyScrollPhase = 'wide-intro' | 'quality' | 'wide-outro';

export interface StudyScrollState {
  phase: StudyScrollPhase;
  activeIndex: number;
  localT: number;
  continuousIndex: number;
  /** 0..1 visibility for active quality typography during its calm reading plateau */
  captionOpacity: number;
  /** 0..1 blend toward wide full-vertical-oval overview at the end */
  outroReveal: number;
  isOutroReached: boolean;
}

/**
 * Maps scroll [0, 1] across Chapter 3 Character Study (vertical oval of independent gemstones):
 * - [0.00, 0.10]: Wide front-facing three-quarter shot framing the entire vertical oval uncropped
 * - [0.10, 0.86]: Smooth glide along the invisible vertical oval through each gemstone with dwell
 * - [0.86, 1.00]: Gentle pullback revealing the entire vertical oval catching light together
 */
export function computeStudyScrollState(
  progress: number,
  count: number
): StudyScrollState {
  const p = clamp01(progress);
  const safeCount = Math.max(1, count);
  const introEnd = 0.10;
  const qualitiesEnd = 0.86;

  if (p < introEnd) {
    return {
      phase: 'wide-intro',
      activeIndex: 0,
      localT: clamp01(p / introEnd),
      continuousIndex: 0,
      captionOpacity: 0,
      outroReveal: 0,
      isOutroReached: false,
    };
  }

  const qualitiesSpan = qualitiesEnd - introEnd;
  const qNorm = clamp01((p - introEnd) / qualitiesSpan);
  const slotSize = 1 / safeCount;
  const rawIndex = Math.min(safeCount - 1, Math.floor(qNorm * safeCount));
  const localT = clamp01((qNorm - rawIndex * slotSize) / slotSize);

  const stepAdvance = smoothstep(0.74, 1.0, localT);
  const continuousIndex = Math.min(safeCount - 1, rawIndex + stepAdvance);
  const activeIndex = Math.min(safeCount - 1, Math.round(continuousIndex));

  const distFromActive = Math.abs(continuousIndex - activeIndex);
  const plateauFade = 1 - smoothstep(0.32, 0.48, distFromActive);
  const outroReveal = smoothstep(qualitiesEnd, 0.97, p);
  const isOutroReached = p >= qualitiesEnd;

  return {
    phase: isOutroReached ? 'wide-outro' : 'quality',
    activeIndex,
    localT,
    continuousIndex,
    captionOpacity: isOutroReached ? 0 : clamp01(plateauFade),
    outroReveal,
    isOutroReached,
  };
}

export interface GiftScrollChoreography {
  /** True during the initial wide Twilight Garden view showing multiple gifts at depth */
  isWideIntro: boolean;
  /** 0..1 blend out of initial wide shot into Gift 0 */
  introBlend: number;
  /** Which gift is currently focal (0 .. count - 1) */
  activeIndex: number;
  /** Local progress [0, 1] inside the active gift's scroll segment */
  localT: number;
  /** 0..1 ribbon reacts & loosens */
  ribbonLoosen: number;
  /** 0..1 lid / box panels open via each gift's distinct mechanism */
  lidOpen: number;
  /** 0..1 warm interior light illuminates cavity */
  interiorLight: number;
  /** 0..1 physical paper rises from box */
  paperRise: number;
  /** 0..1 physical paper unfolds flat */
  paperUnfold: number;
  /** 0..1 wish typography visibility during reading plateau */
  textReveal: number;
  /** 0..1 quiet garden outro after final gift */
  outroProgress: number;
  isOutroReached: boolean;
  /** Indices of gifts that have been fully opened along the scroll journey */
  openedIndices: number[];
}

/**
 * Maps scroll [0, 1] sequentially through the 4 Twilight Garden gifts with unhurried pacing:
 * - [0.00, 0.06]: Wide natural-angle establishing view showing multiple gifts & garden depth
 * - [0.06, 0.89]: Sequential physical openings with distinct dwell reading plateaus
 * - [0.89, 1.00]: Quiet twilight garden reveal with glowing letter emblem trigger
 */
export function computeGiftScrollState(
  progress: number,
  count: number
): GiftScrollChoreography {
  const p = clamp01(progress);
  const safeCount = Math.max(1, count);
  const introEnd = 0.06;
  const giftsEnd = 0.89;

  const isWideIntro = p < introEnd;
  const introBlend = smoothstep(0.0, introEnd, p);
  const isOutroReached = p >= giftsEnd;
  const outroProgress = smoothstep(giftsEnd, 0.97, p);

  const normalized = clamp01((p - introEnd) / Math.max(0.001, giftsEnd - introEnd));
  const rawIndex = isWideIntro
    ? 0
    : Math.min(safeCount - 1, Math.floor(normalized * safeCount));
  const slotSize = 1 / safeCount;
  const localT = isWideIntro
    ? 0
    : isOutroReached
      ? 1
      : clamp01((normalized - rawIndex * slotSize) / slotSize);

  // Deliberate physical opening timeline with long reading dwell [0.56..0.96]
  const ribbonLoosen = smoothstep(0.06, 0.24, localT);
  const lidOpen = smoothstep(0.18, 0.42, localT);
  const interiorLight = smoothstep(0.24, 0.48, localT);
  const paperRise = smoothstep(0.34, 0.56, localT);
  const paperUnfold = smoothstep(0.46, 0.64, localT);
  const textReveal = smoothstep(0.50, 0.66, localT);

  const openedIndices: number[] = [];
  for (let i = 0; i < safeCount; i++) {
    if (
      (!isWideIntro && i < rawIndex) ||
      (!isWideIntro && i === rawIndex && paperRise > 0.35) ||
      isOutroReached
    ) {
      openedIndices.push(i);
    }
  }

  return {
    isWideIntro,
    introBlend,
    activeIndex: rawIndex,
    localT,
    ribbonLoosen,
    lidOpen,
    interiorLight,
    paperRise,
    paperUnfold,
    textReveal,
    outroProgress,
    isOutroReached,
    openedIndices,
  };
}

export type LetterChoreographyStage =
  | 'opening-1'
  | 'opening-2'
  | 'envelope-enter'
  | 'seal-glow'
  | 'flap-open'
  | 'paper-unfold'
  | 'reading';

export interface LetterScrollState {
  stage: LetterChoreographyStage;
  /** 0..1 envelope prominence on the golden-hour table */
  envelopePresence: number;
  /** 0..1 golden light tracing across wax seal */
  sealGlow: number;
  /** 0..1 wax seal breaking cleanly */
  sealBreak: number;
  /** 0..1 triangular flap hinged open */
  flapOpen: number;
  /** 0..1 inner folded paper sliding out of envelope */
  paperSlide: number;
  /** 0..1 progressive 3-panel paper folds unfolding flat */
  paperUnfold: number;
  /** True once letter is settled and ready for typewriter reading */
  isReading: boolean;
}

/**
 * Maps continuous opening progress [0, 1] across the Golden Hour Letter sequence:
 * 0.00..0.18: Emotional opening line 1 over physical golden-hour table
 * 0.18..0.34: Emotional opening line 2
 * 0.34..0.48: Camera approaches sealed envelope resting on walnut-travertine table
 * 0.48..0.60: Golden light sweeps across wax seal
 * 0.60..0.74: Wax seal breaks + thick folded envelope flap hinges open
 * 0.74..0.88: Inner 3-panel folded stationery slides out + unfolds with shadows
 * 0.88..1.00: Letter settles flat into readable composition -> typewriter begins
 */
export function computeLetterChoreography(progress: number): LetterScrollState {
  const p = clamp01(progress);

  let stage: LetterChoreographyStage;
  if (p < 0.18) stage = 'opening-1';
  else if (p < 0.34) stage = 'opening-2';
  else if (p < 0.48) stage = 'envelope-enter';
  else if (p < 0.60) stage = 'seal-glow';
  else if (p < 0.74) stage = 'flap-open';
  else if (p < 0.88) stage = 'paper-unfold';
  else stage = 'reading';

  return {
    stage,
    envelopePresence: smoothstep(0.32, 0.48, p),
    sealGlow: smoothstep(0.46, 0.60, p),
    sealBreak: smoothstep(0.58, 0.66, p),
    flapOpen: smoothstep(0.62, 0.76, p),
    paperSlide: smoothstep(0.70, 0.82, p),
    paperUnfold: smoothstep(0.76, 0.90, p),
    isReading: p >= 0.88,
  };
}
