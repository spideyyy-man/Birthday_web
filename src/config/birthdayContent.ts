/**
 * CENTRALIZED CONTENT CONFIGURATION
 * ---------------------------------------------------------------------------
 * Single source of truth connected directly to PersonalizeDrawer and every
 * 3D and UI chapter. Updating recipientName, evidence entries, character study
 * orbs, wishes, letter, or finale copy reflects live across all environments.
 */

export interface PhotoAttribution {
  photographer: string;
  photographerUrl?: string;
  source: string;
  sourceUrl?: string;
  photoPageUrl?: string;
}

export interface EvidenceItem {
  id: string;
  evidenceNumber: string;
  title: string;
  category: string;
  contentType: 'photograph' | 'memory' | 'inside-joke' | 'note' | 'moment';
  imageUrl?: string;
  fallbackImageUrl?: string;
  imagePlaceholderNote?: string;
  photoAttribution?: PhotoAttribution;
  dateLabel: string;
  description: string;
  personalMessage: string;
}

export interface PersonalityStar {
  id: string;
  code: string;
  traitName: string;
  constellationLabel: string;
  message: string;
  /** Distinct restrained hue for the 3D orb */
  orbColor: string;
  /** 3D position in the planetarium sphere */
  position: [number, number, number];
}

export interface FictionalStatistic {
  id: string;
  value: string;
  label: string;
  footnote: string;
}

export interface WishGift {
  id: string;
  number: string;
  title: string;
  ribbonColor: string;
  boxColor: string;
  wishText: string;
  /** 3D position along the dreamy pastel world */
  position: [number, number, number];
}

export interface BirthdayContentConfig {
  organisationName: string;
  websiteTitle: string;
  recipientName: string;
  senderName: string;
  birthdayDate: string;
  /** Optional YYYY-MM-DD: the gift stays locked behind a countdown until local midnight of this day. */
  opensOn?: string;
  caseNumber: string;
  classification: string;
  status: string;

  chapter1: {
    headline: string;
    supportingText: string;
    /** Sequential storytelling sentences typed onto the physical typewriter paper */
    sentences: string[];
    envelopeNote: string;
    dossierSubjectNote: string;
    ctaLabel: string;
  };

  chapter2: {
    headline: string;
    subtitle: string;
    items: EvidenceItem[];
  };

  chapter3: {
    headline: string;
    subtitle: string;
    disclaimer: string;
    statistics: FictionalStatistic[];
    stars: PersonalityStar[];
  };

  chapter4: {
    headline: string;
    subtitle: string;
    wishes: WishGift[];
    letterButtonLabel: string;
    letterSalutation: string;
    letterBody: string;
    letterSignOff: string;
  };

  chapter5: {
    headline: string;
    discoveryPrompt: string;
    candleCount: number;
    instructionText: string;
    finalMessage: string;
    closingText: string;
    musicTitle: string;
  };
}

export const DEFAULT_BIRTHDAY_CONTENT: BirthdayContentConfig = {
  organisationName: 'Government of Unnecessary Affection',
  websiteTitle: 'The Department of Making You Smile',
  recipientName: 'Haaroon',
  senderName: '',
  birthdayDate: '',
  caseNumber: 'CASE NO. 001',
  classification: 'RIDICULOUSLY IMPORTANT',
  status: 'APPROVED',

  chapter1: {
    headline: 'An investigation into why you are so... you.',
    supportingText:
      'Some people make ordinary days feel extraordinary. Some leave a little light wherever they go. We followed the evidence to its only possible conclusion: [Recipient Name] is clearly showing off.',
    sentences: [
      'Some people make ordinary days feel extraordinary.',
      'Some leave a little light wherever they go.',
      'We followed the evidence to its only possible conclusion:',
      '[Recipient Name] is clearly showing off.',
    ],
    envelopeNote:
      'Happy Birthday, [Recipient Name]. Yes, we really built an entire unofficial investigation just to remind you how deeply appreciated you are.',
    dossierSubjectNote:
      'Subject [Recipient Name] exhibits effortless warmth, quiet strength, and a suspicious habit of making ordinary days brighter.',
    ctaLabel: 'View the Evidence',
  },

  chapter2: {
    headline: 'Evidence Archive',
    subtitle: 'Scroll gently through the archival vault to inspect each suspended memory.',
    items: [
      {
        id: 'ev-01',
        evidenceNumber: 'EVIDENCE 001',
        title: 'The Laugh That Escaped',
        category: '',
        contentType: 'photograph',
        imageUrl:
          'https://images.pexels.com/photos/7149169/pexels-photo-7149169.jpeg?auto=compress&cs=tinysrgb&w=1080&h=1080&fit=crop',
        fallbackImageUrl: '/src/assets/images/evidence_starry_road_1796326284684.jpg',
        imagePlaceholderNote: 'Candid group of friends laughing together in warm evening light',
        photoAttribution: {
          photographer: 'Kindel Media',
          photographerUrl: 'https://www.pexels.com/@kindel-media',
          source: 'Pexels',
          sourceUrl: 'https://www.pexels.com',
          photoPageUrl: 'https://www.pexels.com/photo/group-of-friends-laughing-together-7149169/',
        },
        dateLabel: '',
        description: 'One ordinary moment. An unreasonable amount of laughter.',
        personalMessage: 'Exhibit A: Completely uncontrollable.',
      },
      {
        id: 'ev-02',
        evidenceNumber: 'EVIDENCE 002',
        title: 'The Little Things',
        category: '',
        contentType: 'photograph',
        imageUrl:
          'https://images.pexels.com/photos/35835479/pexels-photo-35835479.jpeg?auto=compress&cs=tinysrgb&w=1200&h=800&fit=crop',
        fallbackImageUrl: '/src/assets/images/evidence_coffee_table_1796326279751.jpg',
        imagePlaceholderNote: 'Two coffee cups on a sunlit café table',
        photoAttribution: {
          photographer: 'Pexels Contributor',
          source: 'Pexels',
          sourceUrl: 'https://www.pexels.com',
          photoPageUrl:
            'https://www.pexels.com/photo/cozy-cafe-moment-two-cups-of-coffee-on-sunlit-table-35835479/',
        },
        dateLabel: '',
        description: 'Sometimes, the smallest moments become the ones we keep.',
        personalMessage: 'No grand occasion required.',
      },
      {
        id: 'ev-03',
        evidenceNumber: 'EVIDENCE 003',
        title: 'Somewhere Along the Way',
        category: '',
        contentType: 'photograph',
        imageUrl:
          'https://images.pexels.com/photos/7447900/pexels-photo-7447900.jpeg?auto=compress&cs=tinysrgb&w=1200&h=750&fit=crop',
        fallbackImageUrl: '/src/assets/images/evidence_rainy_window_1796326289442.jpg',
        imagePlaceholderNote: 'Friends walking together along a warm evening street',
        photoAttribution: {
          photographer: 'Pexels Contributor',
          source: 'Pexels',
          sourceUrl: 'https://www.pexels.com',
          photoPageUrl:
            'https://www.pexels.com/photo/people-walking-on-street-in-city-in-evening-time-7447900/',
        },
        dateLabel: '',
        description: 'Good company has a way of turning anywhere into somewhere special.',
        personalMessage: 'A perfectly reasonable reason to stay a little longer.',
      },
      {
        id: 'ev-04',
        evidenceNumber: 'EVIDENCE 004',
        title: 'Proof of Good Company',
        category: '',
        contentType: 'photograph',
        imageUrl:
          'https://images.pexels.com/photos/5638815/pexels-photo-5638815.jpeg?auto=compress&cs=tinysrgb&w=1200&h=920&fit=crop',
        fallbackImageUrl: '/src/assets/images/evidence_vinyl_records_1796326269867.jpg',
        imagePlaceholderNote: 'Joyful gathering of friends sharing dinner under warm string lights',
        photoAttribution: {
          photographer: 'Askar Abayev',
          photographerUrl: 'https://www.pexels.com/@askar-abayev',
          source: 'Pexels',
          sourceUrl: 'https://www.pexels.com',
          photoPageUrl:
            'https://www.pexels.com/photo/a-group-of-people-having-dinner-at-the-backyard-5638815/',
        },
        dateLabel: '',
        description: 'The best moments rarely need a perfect plan.',
        personalMessage: 'Case conclusion: More moments like this.',
      },
    ],
  },

  chapter3: {
    headline: 'We tried to understand you. Science gave up.',
    subtitle: 'Scroll through the observatory to trace each documented quality.',
    disclaimer: 'Unofficial observatory findings compiled without peer review.',
    statistics: [
      {
        id: 'stat-1',
        value: '99.4%',
        label: 'Odds of making an ordinary moment noticeably lighter',
        footnote: 'Unofficial estimate',
      },
      {
        id: 'stat-2',
        value: '4,812',
        label: 'Estimated smiles accidentally triggered this year',
        footnote: 'Unofficial estimate',
      },
    ],
    stars: [
      {
        id: 'star-1',
        code: 'CHARACTER STUDY 001',
        traitName: 'Effortless Warmth',
        constellationLabel: 'First Magnitude',
        message: 'People feel a little more at ease around you.',
        orbColor: '#698BC2',
        position: [-2.4, 1.05, -0.35],
      },
      {
        id: 'star-2',
        code: 'CHARACTER STUDY 002',
        traitName: 'Quiet Strength',
        constellationLabel: 'Second Magnitude',
        message: 'You keep moving forward, even when things get difficult.',
        orbColor: '#8A82B8',
        position: [-0.25, 1.65, 0.25],
      },
      {
        id: 'star-3',
        code: 'CHARACTER STUDY 003',
        traitName: 'Curious Mind',
        constellationLabel: 'Third Magnitude',
        message: 'You keep asking questions until things make sense.',
        orbColor: '#9FB8CE',
        position: [2.1, 0.75, -0.5],
      },
      {
        id: 'star-4',
        code: 'CHARACTER STUDY 004',
        traitName: 'The Laughter Effect',
        constellationLabel: 'Fourth Magnitude',
        message: 'You have a talent for making ordinary moments lighter.',
        orbColor: '#C9AE7A',
        position: [1.3, -1.15, 0.45],
      },
      {
        id: 'star-5',
        code: 'CHARACTER STUDY 005',
        traitName: 'Unmistakably [Recipient Name]',
        constellationLabel: 'Fifth Magnitude',
        message: 'There is no convincing substitute for being you.',
        orbColor: '#8B79B6',
        position: [-1.45, -1.05, 0.65],
      },
    ],
  },

  chapter4: {
    headline: 'The Garden of Possibilities',
    subtitle: 'Scroll along the twilight path to unseal each wish.',
    wishes: [
      {
        id: 'wish-1',
        number: '01',
        title: 'Happiness',
        ribbonColor: '#E8B978',
        boxColor: '#5B3A66',
        wishText: 'May ordinary days surprise you with extraordinary reasons to smile.',
        position: [-3.4, -0.1, 2.2],
      },
      {
        id: 'wish-2',
        number: '02',
        title: 'Courage',
        ribbonColor: '#F4DCC1',
        boxColor: '#76547D',
        wishText: 'May you always find the courage to chase what makes you feel alive.',
        position: [-0.9, 0.25, -1.1],
      },
      {
        id: 'wish-3',
        number: '03',
        title: 'Beautiful Opportunities',
        ribbonColor: '#E8B978',
        boxColor: '#9C5C6C',
        wishText: 'May unexpected doors open, and may you be ready to walk through them.',
        position: [1.85, 0.1, -4.4],
      },
      {
        id: 'wish-4',
        number: '04',
        title: 'Wonderful People',
        ribbonColor: '#D58F91',
        boxColor: '#49365D',
        wishText: 'May life surround you with people who appreciate you exactly as you are.',
        position: [4.1, 0.45, -7.7],
      },
    ],
    letterButtonLabel: 'Read the Letter',
    letterSalutation: 'Dear [Recipient Name],',
    letterBody:
      "I could make another investigation, collect more evidence and produce several questionable reports about why you're wonderful.\n\nBut honestly, some things are better left simple.\n\nI hope this year gives you reasons to laugh until your stomach hurts, opportunities that surprise you, and memories you'll never want to forget.\n\nKeep being unapologetically yourself.\n\nHappy Birthday.\n\nAnd yes, you're still under investigation.",
    letterSignOff: '',
  },

  chapter5: {
    headline: 'Happy Birthday, you absolute legend.',
    discoveryPrompt: "Well... we can't finish without one last thing.",
    candleCount: 5,
    instructionText: 'Click each flame — or use your microphone to gently blow.',
    finalMessage:
      "Stay weird. Stay wonderful. And please don't become normal. The world has enough of those.",
    closingText: 'End of investigation. Beginning of another wonderful year.',
    musicTitle: 'Celesta Birthday Variation',
  },
};

const STORAGE_KEY = 'department_of_making_you_smile_content_v4';

export function loadSavedContent(): BirthdayContentConfig {
  if (typeof window === 'undefined') return DEFAULT_BIRTHDAY_CONTENT;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_BIRTHDAY_CONTENT;
    const parsed = JSON.parse(raw) as Partial<BirthdayContentConfig>;
    return {
      ...DEFAULT_BIRTHDAY_CONTENT,
      ...parsed,
      chapter1: {
        ...DEFAULT_BIRTHDAY_CONTENT.chapter1,
        ...parsed.chapter1,
        sentences: parsed.chapter1?.sentences?.length
          ? parsed.chapter1.sentences
          : DEFAULT_BIRTHDAY_CONTENT.chapter1.sentences,
      },
      chapter2: {
        ...DEFAULT_BIRTHDAY_CONTENT.chapter2,
        ...parsed.chapter2,
        items: parsed.chapter2?.items?.length
          ? parsed.chapter2.items
          : DEFAULT_BIRTHDAY_CONTENT.chapter2.items,
      },
      chapter3: {
        ...DEFAULT_BIRTHDAY_CONTENT.chapter3,
        ...parsed.chapter3,
        statistics: parsed.chapter3?.statistics?.length
          ? parsed.chapter3.statistics
          : DEFAULT_BIRTHDAY_CONTENT.chapter3.statistics,
        stars: parsed.chapter3?.stars?.length
          ? parsed.chapter3.stars
          : DEFAULT_BIRTHDAY_CONTENT.chapter3.stars,
      },
      chapter4: {
        ...DEFAULT_BIRTHDAY_CONTENT.chapter4,
        ...parsed.chapter4,
        wishes: parsed.chapter4?.wishes?.length
          ? parsed.chapter4.wishes
          : DEFAULT_BIRTHDAY_CONTENT.chapter4.wishes,
      },
      chapter5: { ...DEFAULT_BIRTHDAY_CONTENT.chapter5, ...parsed.chapter5 },
    };
  } catch {
    return DEFAULT_BIRTHDAY_CONTENT;
  }
}

export function saveContent(content: BirthdayContentConfig): boolean {
  if (typeof window === 'undefined') return true;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(content));
    return true;
  } catch {
    return false;
  }
}

export function clearSavedContent(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
