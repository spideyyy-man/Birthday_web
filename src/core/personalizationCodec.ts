import {
  DEFAULT_BIRTHDAY_CONTENT,
  type BirthdayContentConfig,
  type EvidenceItem,
  type PersonalityStar,
  type WishGift,
} from '../config/birthdayContent';
import { unlockTime } from './giftLock';

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function asSafeImageUrl(value: unknown, fallback?: string): string | undefined {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return fallback;
}

function asHexColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

export function clampCandleCount(value: unknown, fallback = 5): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(3, Math.min(7, Math.round(num)));
}

/**
 * Safely deep-merges any partial/decoded/imported configuration onto a complete base config,
 * preserving 3D spatial metadata, sanitizing URLs/colors, and clamping candle count to 3..7.
 */
export function mergeBirthdayContent(
  partial: unknown,
  base: BirthdayContentConfig = DEFAULT_BIRTHDAY_CONTENT
): BirthdayContentConfig {
  if (!isPlainRecord(partial)) {
    return base;
  }

  const ch1 = isPlainRecord(partial.chapter1) ? partial.chapter1 : {};
  const ch2 = isPlainRecord(partial.chapter2) ? partial.chapter2 : {};
  const ch3 = isPlainRecord(partial.chapter3) ? partial.chapter3 : {};
  const ch4 = isPlainRecord(partial.chapter4) ? partial.chapter4 : {};
  const ch5 = isPlainRecord(partial.chapter5) ? partial.chapter5 : {};

  const rawSentences = Array.isArray(ch1.sentences)
    ? ch1.sentences.filter((s): s is string => typeof s === 'string')
    : [];

  const mergedItems: EvidenceItem[] = base.chapter2.items.map((baseItem, idx) => {
    const rawList = Array.isArray(ch2.items) ? ch2.items : [];
    const candidate =
      rawList.find((it) => isPlainRecord(it) && it.id === baseItem.id) ?? rawList[idx];
    if (!isPlainRecord(candidate)) return { ...baseItem };
    const nextUrl = asSafeImageUrl(candidate.imageUrl, baseItem.imageUrl);
    const customPhoto = nextUrl !== baseItem.imageUrl;
    return {
      ...baseItem,
      evidenceNumber: asString(candidate.evidenceNumber, baseItem.evidenceNumber),
      title: asString(candidate.title, baseItem.title),
      category: asString(candidate.category, baseItem.category),
      dateLabel: asString(candidate.dateLabel, baseItem.dateLabel),
      description: asString(candidate.description, baseItem.description),
      personalMessage: asString(candidate.personalMessage, baseItem.personalMessage),
      imageUrl: nextUrl,
      imagePlaceholderNote: customPhoto
        ? asString(candidate.imagePlaceholderNote, 'Custom photograph')
        : baseItem.imagePlaceholderNote,
      photoAttribution: customPhoto ? undefined : baseItem.photoAttribution,
    };
  });

  const mergedStars: PersonalityStar[] = base.chapter3.stars.map((baseStar, idx) => {
    const rawList = Array.isArray(ch3.stars) ? ch3.stars : [];
    const candidate =
      rawList.find((st) => isPlainRecord(st) && st.id === baseStar.id) ?? rawList[idx];
    if (!isPlainRecord(candidate)) return { ...baseStar };
    return {
      ...baseStar,
      code: asString(candidate.code, baseStar.code),
      traitName: asString(candidate.traitName, baseStar.traitName),
      constellationLabel: asString(candidate.constellationLabel, baseStar.constellationLabel),
      message: asString(candidate.message, baseStar.message),
      orbColor: asHexColor(candidate.orbColor, baseStar.orbColor),
    };
  });

  const mergedWishes: WishGift[] = base.chapter4.wishes.map((baseWish, idx) => {
    const rawList = Array.isArray(ch4.wishes) ? ch4.wishes : [];
    const candidate =
      rawList.find((w) => isPlainRecord(w) && w.id === baseWish.id) ?? rawList[idx];
    if (!isPlainRecord(candidate)) return { ...baseWish };
    return {
      ...baseWish,
      title: asString(candidate.title, baseWish.title),
      wishText: asString(candidate.wishText, baseWish.wishText),
      boxColor: asHexColor(candidate.boxColor, baseWish.boxColor),
      ribbonColor: asHexColor(candidate.ribbonColor, baseWish.ribbonColor),
    };
  });

  return {
    ...base,
    organisationName: asString(partial.organisationName, base.organisationName),
    websiteTitle: asString(partial.websiteTitle, base.websiteTitle),
    recipientName: asString(partial.recipientName, base.recipientName),
    senderName: asString(partial.senderName, base.senderName),
    birthdayDate: asString(partial.birthdayDate, base.birthdayDate),
    opensOn: typeof partial.opensOn === 'string' && unlockTime(partial.opensOn) ? partial.opensOn : base.opensOn,
    caseNumber: asString(partial.caseNumber, base.caseNumber),
    classification: asString(partial.classification, base.classification),
    status: asString(partial.status, base.status),
    chapter1: {
      ...base.chapter1,
      headline: asString(ch1.headline, base.chapter1.headline),
      supportingText: asString(ch1.supportingText, base.chapter1.supportingText),
      sentences: rawSentences.length > 0 ? rawSentences : [...base.chapter1.sentences],
      ctaLabel: asString(ch1.ctaLabel, base.chapter1.ctaLabel),
    },
    chapter2: {
      ...base.chapter2,
      headline: asString(ch2.headline, base.chapter2.headline),
      subtitle: asString(ch2.subtitle, base.chapter2.subtitle),
      items: mergedItems,
    },
    chapter3: {
      ...base.chapter3,
      headline: asString(ch3.headline, base.chapter3.headline),
      subtitle: asString(ch3.subtitle, base.chapter3.subtitle),
      disclaimer: asString(ch3.disclaimer, base.chapter3.disclaimer),
      stars: mergedStars,
    },
    chapter4: {
      ...base.chapter4,
      headline: asString(ch4.headline, base.chapter4.headline),
      subtitle: asString(ch4.subtitle, base.chapter4.subtitle),
      wishes: mergedWishes,
      letterButtonLabel: asString(ch4.letterButtonLabel, base.chapter4.letterButtonLabel),
      letterSalutation: asString(ch4.letterSalutation, base.chapter4.letterSalutation),
      letterBody: asString(ch4.letterBody, base.chapter4.letterBody),
      letterSignOff: asString(ch4.letterSignOff, base.chapter4.letterSignOff),
    },
    chapter5: {
      ...base.chapter5,
      headline: asString(ch5.headline, base.chapter5.headline),
      discoveryPrompt: asString(ch5.discoveryPrompt, base.chapter5.discoveryPrompt),
      candleCount: clampCandleCount(ch5.candleCount, base.chapter5.candleCount),
      instructionText: asString(ch5.instructionText, base.chapter5.instructionText),
      finalMessage: asString(ch5.finalMessage, base.chapter5.finalMessage),
      closingText: asString(ch5.closingText, base.chapter5.closingText),
    },
  };
}

export function parseImportedJsonConfig(
  rawJson: string,
  base: BirthdayContentConfig = DEFAULT_BIRTHDAY_CONTENT
): { ok: true; content: BirthdayContentConfig } | { ok: false; error: string } {
  const trimmed = rawJson.trim();
  if (!trimmed) {
    return { ok: false, error: 'Paste a gift JSON configuration or choose a .json file.' };
  }
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (!isPlainRecord(parsed)) {
      return { ok: false, error: 'Configuration must be a valid JSON object.' };
    }
    return { ok: true, content: mergeBirthdayContent(parsed, base) };
  } catch {
    return { ok: false, error: 'Could not read JSON — please check the format and try again.' };
  }
}

export function estimateContentBytes(content: BirthdayContentConfig): number {
  try {
    return new TextEncoder().encode(JSON.stringify(content)).length;
  } catch {
    return JSON.stringify(content).length;
  }
}

/**
 * Compresses an uploaded image file cleanly in the browser to a max 1200px JPEG
 * so 4 custom phone photographs fit comfortably inside localStorage without failing silently.
 */
export async function compressImageFile(
  file: File,
  maxDimension = 1200,
  quality = 0.82
): Promise<{ dataUrl: string; width: number; height: number; approxKb: number }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode uploaded image'));
      el.src = objectUrl;
    });

    const srcW = img.naturalWidth || img.width || 1;
    const srcH = img.naturalHeight || img.height || 1;
    const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    const approxKb = Math.max(1, Math.round((dataUrl.length * 3) / 4 / 1024));
    return { dataUrl, width: targetW, height: targetH, approxKb };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
