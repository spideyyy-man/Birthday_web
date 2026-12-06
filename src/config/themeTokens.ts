export type ChapterId = 1 | 2 | 3 | 4 | 5;
export type SceneId = 1 | 2 | 3 | 4 | 'letter' | 5;

export interface SceneTheme {
  id: SceneId;
  navChapter: ChapterId;
  roman: string;
  shortTitle: string;
  fullTitle: string;
  paletteName: string;
  /** Independent environment UI tokens */
  dominantBg: string;
  supportingSurface: string;
  accent: string;
  accentHover: string;
  accentInk: string;
  secondaryAccent: string;
  textPrimary: string;
  textMuted: string;
  borderHairline: string;
  navBg: string;
  isLightTheme: boolean;
  /** 3D WebGL scene tokens */
  sceneBgHex: number;
  fogHex: number;
  fogDensity: number;
  keyLightHex: number;
  fillLightHex: number;
}

export const SCENE_THEMES: Record<SceneId, SceneTheme> = {
  /**
   * ENVIRONMENT 1 — INVESTIGATION ROOM (PRESERVED)
   * Dark Walnut #211A1B · Deep Burgundy #542D35 · Vintage Red #A34F46 · Antique Brass #C29A65 · Paper Cream #E8DCC7
   */
  1: {
    id: 1,
    navChapter: 1,
    roman: 'I',
    shortTitle: 'Investigation',
    fullTitle: 'Chapter I — Investigation Room',
    paletteName: 'Investigation Room',
    dominantBg: '#211A1B',
    supportingSurface: 'rgba(33, 26, 27, 0.88)',
    accent: '#C29A65',
    accentHover: '#D4AE7A',
    accentInk: '#211A1B',
    secondaryAccent: '#A34F46',
    textPrimary: '#E8DCC7',
    textMuted: '#B8A894',
    borderHairline: 'rgba(194, 154, 101, 0.28)',
    navBg: 'rgba(33, 26, 27, 0.86)',
    isLightTheme: false,
    sceneBgHex: 0x1b1214,
    fogHex: 0x1e1115,
    fogDensity: 0.011,
    keyLightHex: 0xffd796,
    fillLightHex: 0x5c2330,
  },

  /**
   * ENVIRONMENT 2 — EVIDENCE ARCHIVE (RICH NOSTALGIC)
   * Charcoal Blue #20232B · Muted Teal #39434A · Dusty Brown #765A55 · Antique Rose #A77D68 · Warm Amber #C4A989
   */
  2: {
    id: 2,
    navChapter: 2,
    roman: 'II',
    shortTitle: 'Evidence',
    fullTitle: 'Chapter II — Evidence Archive',
    paletteName: 'Nostalgic Memory Archive',
    dominantBg: '#20232B',
    supportingSurface: 'rgba(32, 35, 43, 0.86)',
    accent: '#C4A989',
    accentHover: '#D6BEA0',
    accentInk: '#20232B',
    secondaryAccent: '#A77D68',
    textPrimary: '#F3E9DA',
    textMuted: '#C4A989',
    borderHairline: 'rgba(196, 169, 137, 0.28)',
    navBg: 'rgba(32, 35, 43, 0.90)',
    isLightTheme: false,
    sceneBgHex: 0x20232b,
    fogHex: 0x283038,
    fogDensity: 0.014,
    keyLightHex: 0xf7dfc2,
    fillLightHex: 0x596a73,
  },

  /**
   * ENVIRONMENT 3 — CHARACTER STUDY (REALISTIC OBSERVATORY)
   * Midnight Navy #101A30 · Deep Blue #192B49 · Muted Lavender #8A82B8 · Soft Champagne #D7BE88 · Pale Blue #9FB8CE
   */
  3: {
    id: 3,
    navChapter: 3,
    roman: 'III',
    shortTitle: 'Study',
    fullTitle: 'Chapter III — Character Study',
    paletteName: 'Sculptural Gemstones',
    dominantBg: '#101A30',
    supportingSurface: 'rgba(25, 43, 73, 0.78)',
    accent: '#D7BE88',
    accentHover: '#E5CFA0',
    accentInk: '#101A30',
    secondaryAccent: '#8A82B8',
    textPrimary: '#F2F6FC',
    textMuted: '#9FB8CE',
    borderHairline: 'rgba(159, 184, 206, 0.28)',
    navBg: 'rgba(16, 26, 48, 0.90)',
    isLightTheme: false,
    sceneBgHex: 0x101a30,
    fogHex: 0x14223d,
    fogDensity: 0.0085,
    keyLightHex: 0xe8ce94,
    fillLightHex: 0x6f67a3,
  },

  /**
   * ENVIRONMENT 4 — GOOD WISHES (THE GARDEN OF POSSIBILITIES)
   * Midnight Plum #28213F · Royal Violet #49365D · Dusty Mauve #76547D · Warm Coral #D58F91 · Champagne #E8B978 · Peach Cream #F4DCC1
   */
  4: {
    id: 4,
    navChapter: 4,
    roman: 'IV',
    shortTitle: 'Wishes',
    fullTitle: 'Chapter IV — The Garden of Possibilities',
    paletteName: 'The Garden of Possibilities',
    dominantBg: '#28213F',
    supportingSurface: 'rgba(40, 33, 63, 0.86)',
    accent: '#E8B978',
    accentHover: '#F2CB92',
    accentInk: '#28213F',
    secondaryAccent: '#D58F91',
    textPrimary: '#F4DCC1',
    textMuted: '#D9C2CE',
    borderHairline: 'rgba(232, 185, 120, 0.30)',
    navBg: 'rgba(40, 33, 63, 0.90)',
    isLightTheme: false,
    sceneBgHex: 0x28213f,
    fogHex: 0x3b2c52,
    fogDensity: 0.011,
    keyLightHex: 0xf6d4a4,
    fillLightHex: 0x76547d,
  },

  /**
   * ENVIRONMENT 5A — THE HEARTFELT LETTER (THE GOLDEN HOUR REVELATION)
   * Sunset Peach #E9A58E · Rose Gold #C98D83 · Honey Amber #D6A45E · Deep Plum #382A40 · Champagne #F5DFC0 · Soft Coral #DB817F
   */
  letter: {
    id: 'letter',
    navChapter: 5,
    roman: 'V',
    shortTitle: 'Letter',
    fullTitle: 'The Golden Hour Revelation',
    paletteName: 'Golden Hour Revelation',
    dominantBg: '#382A40',
    supportingSurface: 'rgba(56, 42, 64, 0.84)',
    accent: '#D6A45E',
    accentHover: '#E6BA78',
    accentInk: '#382A40',
    secondaryAccent: '#E9A58E',
    textPrimary: '#F5DFC0',
    textMuted: '#E9C1B4',
    borderHairline: 'rgba(245, 223, 192, 0.30)',
    navBg: 'rgba(56, 42, 64, 0.88)',
    isLightTheme: false,
    sceneBgHex: 0x34243c,
    fogHex: 0x462f46,
    fogDensity: 0.009,
    keyLightHex: 0xffd299,
    fillLightHex: 0xc98d83,
  },

  /**
   * ENVIRONMENT 5B — BIRTHDAY FINALE (PRESERVED)
   * Theatre Black #171419 · Velvet Burgundy #542334 · Champagne Gold #E1BE79 · Warm White #F7EBD7 · Rose Gold #B98778
   */
  5: {
    id: 5,
    navChapter: 5,
    roman: 'V',
    shortTitle: 'Finale',
    fullTitle: 'Chapter V — Birthday Finale',
    paletteName: 'Theatrical Gala',
    dominantBg: '#171419',
    supportingSurface: 'rgba(23, 20, 25, 0.90)',
    accent: '#E1BE79',
    accentHover: '#EED092',
    accentInk: '#171419',
    secondaryAccent: '#B98778',
    textPrimary: '#FAF1E1',
    textMuted: '#D4C2AE',
    borderHairline: 'rgba(225, 190, 121, 0.30)',
    navBg: 'rgba(23, 20, 25, 0.92)',
    isLightTheme: false,
    sceneBgHex: 0x120e14,
    fogHex: 0x1a0e15,
    fogDensity: 0.011,
    keyLightHex: 0xffdf99,
    fillLightHex: 0x611f36,
  },
};

export const CHAPTER_THEMES: Record<ChapterId, SceneTheme> = {
  1: SCENE_THEMES[1],
  2: SCENE_THEMES[2],
  3: SCENE_THEMES[3],
  4: SCENE_THEMES[4],
  5: SCENE_THEMES[5],
};

export const CHAPTER_ORDER: ChapterId[] = [1, 2, 3, 4, 5];
