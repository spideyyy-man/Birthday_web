import {
  DEFAULT_BIRTHDAY_CONTENT,
  type BirthdayContentConfig,
  type EvidenceItem,
  type PersonalityStar,
  type WishGift,
} from '../config/birthdayContent';

const SHARE_HASH_PREFIX = 'gift=';
const MAX_SAFE_SHARE_URL_LENGTH = 7800;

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

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(encoded: string): Uint8Array {
  const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  if (typeof atob === 'function') {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  return new Uint8Array(Buffer.from(padded, 'base64'));
}

/**
 * Produces a compact diff object containing ONLY modified fields compared to defaults.
 * Omits local `data:image/` uploads from URL payloads (reporting `hasLocalUploads: true`)
 * so shareable URLs remain compact and reliable across messengers and browsers.
 */
export function computeShareableDiff(
  content: BirthdayContentConfig,
  base: BirthdayContentConfig = DEFAULT_BIRTHDAY_CONTENT
): { diff: Record<string, unknown>; hasLocalUploads: boolean; hasChanges: boolean } {
  const diff: Record<string, unknown> = {};
  let hasLocalUploads = false;

  const topKeys: Array<keyof BirthdayContentConfig> = [
    'organisationName',
    'websiteTitle',
    'recipientName',
    'senderName',
    'birthdayDate',
    'caseNumber',
  ];
  for (const k of topKeys) {
    if (content[k] !== base[k]) {
      diff[k] = content[k];
    }
  }

  const ch1Diff: Record<string, unknown> = {};
  if (content.chapter1.headline !== base.chapter1.headline) {
    ch1Diff.headline = content.chapter1.headline;
  }
  if (content.chapter1.ctaLabel !== base.chapter1.ctaLabel) {
    ch1Diff.ctaLabel = content.chapter1.ctaLabel;
  }
  if (
    content.chapter1.sentences.length !== base.chapter1.sentences.length ||
    content.chapter1.sentences.some((s, i) => s !== base.chapter1.sentences[i])
  ) {
    ch1Diff.sentences = content.chapter1.sentences;
  }
  if (Object.keys(ch1Diff).length > 0) diff.chapter1 = ch1Diff;

  const ch2Diff: Record<string, unknown> = {};
  if (content.chapter2.headline !== base.chapter2.headline) {
    ch2Diff.headline = content.chapter2.headline;
  }
  const itemDiffs: Array<Record<string, unknown>> = [];
  let anyItemChanged = false;
  content.chapter2.items.forEach((item, idx) => {
    const baseItem = base.chapter2.items[idx];
    if (!baseItem) return;
    const entry: Record<string, unknown> = { id: item.id };
    let changed = false;
    if (item.title !== baseItem.title) {
      entry.title = item.title;
      changed = true;
    }
    if (item.description !== baseItem.description) {
      entry.description = item.description;
      changed = true;
    }
    if (item.personalMessage !== baseItem.personalMessage) {
      entry.personalMessage = item.personalMessage;
      changed = true;
    }
    if (item.imageUrl !== baseItem.imageUrl) {
      if (item.imageUrl?.startsWith('data:')) {
        hasLocalUploads = true;
      } else {
        entry.imageUrl = item.imageUrl ?? '';
        changed = true;
      }
    }
    if (changed) anyItemChanged = true;
    itemDiffs.push(entry);
  });
  if (anyItemChanged) ch2Diff.items = itemDiffs;
  if (Object.keys(ch2Diff).length > 0) diff.chapter2 = ch2Diff;

  const ch3Diff: Record<string, unknown> = {};
  if (content.chapter3.headline !== base.chapter3.headline) {
    ch3Diff.headline = content.chapter3.headline;
  }
  const starDiffs: Array<Record<string, unknown>> = [];
  let anyStarChanged = false;
  content.chapter3.stars.forEach((star, idx) => {
    const baseStar = base.chapter3.stars[idx];
    if (!baseStar) return;
    const entry: Record<string, unknown> = { id: star.id };
    let changed = false;
    if (star.traitName !== baseStar.traitName) {
      entry.traitName = star.traitName;
      changed = true;
    }
    if (star.message !== baseStar.message) {
      entry.message = star.message;
      changed = true;
    }
    if (changed) anyStarChanged = true;
    starDiffs.push(entry);
  });
  if (anyStarChanged) ch3Diff.stars = starDiffs;
  if (Object.keys(ch3Diff).length > 0) diff.chapter3 = ch3Diff;

  const ch4Diff: Record<string, unknown> = {};
  if (content.chapter4.headline !== base.chapter4.headline) {
    ch4Diff.headline = content.chapter4.headline;
  }
  if (content.chapter4.letterSalutation !== base.chapter4.letterSalutation) {
    ch4Diff.letterSalutation = content.chapter4.letterSalutation;
  }
  if (content.chapter4.letterBody !== base.chapter4.letterBody) {
    ch4Diff.letterBody = content.chapter4.letterBody;
  }
  if (content.chapter4.letterSignOff !== base.chapter4.letterSignOff) {
    ch4Diff.letterSignOff = content.chapter4.letterSignOff;
  }
  const wishDiffs: Array<Record<string, unknown>> = [];
  let anyWishChanged = false;
  content.chapter4.wishes.forEach((wish, idx) => {
    const baseWish = base.chapter4.wishes[idx];
    if (!baseWish) return;
    const entry: Record<string, unknown> = { id: wish.id };
    let changed = false;
    if (wish.title !== baseWish.title) {
      entry.title = wish.title;
      changed = true;
    }
    if (wish.wishText !== baseWish.wishText) {
      entry.wishText = wish.wishText;
      changed = true;
    }
    if (wish.boxColor !== baseWish.boxColor) {
      entry.boxColor = wish.boxColor;
      changed = true;
    }
    if (wish.ribbonColor !== baseWish.ribbonColor) {
      entry.ribbonColor = wish.ribbonColor;
      changed = true;
    }
    if (changed) anyWishChanged = true;
    wishDiffs.push(entry);
  });
  if (anyWishChanged) ch4Diff.wishes = wishDiffs;
  if (Object.keys(ch4Diff).length > 0) diff.chapter4 = ch4Diff;

  const ch5Diff: Record<string, unknown> = {};
  if (content.chapter5.discoveryPrompt !== base.chapter5.discoveryPrompt) {
    ch5Diff.discoveryPrompt = content.chapter5.discoveryPrompt;
  }
  if (content.chapter5.headline !== base.chapter5.headline) {
    ch5Diff.headline = content.chapter5.headline;
  }
  if (content.chapter5.finalMessage !== base.chapter5.finalMessage) {
    ch5Diff.finalMessage = content.chapter5.finalMessage;
  }
  if (content.chapter5.closingText !== base.chapter5.closingText) {
    ch5Diff.closingText = content.chapter5.closingText;
  }
  if (
    clampCandleCount(content.chapter5.candleCount) !==
    clampCandleCount(base.chapter5.candleCount)
  ) {
    ch5Diff.candleCount = clampCandleCount(content.chapter5.candleCount);
  }
  if (Object.keys(ch5Diff).length > 0) diff.chapter5 = ch5Diff;

  return {
    diff,
    hasLocalUploads,
    hasChanges: Object.keys(diff).length > 0,
  };
}

export function encodeSharePayload(
  content: BirthdayContentConfig,
  base: BirthdayContentConfig = DEFAULT_BIRTHDAY_CONTENT
): { encoded: string; hasLocalUploads: boolean; hasChanges: boolean } {
  const { diff, hasLocalUploads, hasChanges } = computeShareableDiff(content, base);
  if (!hasChanges) {
    return { encoded: '', hasLocalUploads, hasChanges: false };
  }
  const bytes = new TextEncoder().encode(JSON.stringify(diff));
  return {
    encoded: bytesToBase64Url(bytes),
    hasLocalUploads,
    hasChanges: true,
  };
}

export function decodeSharePayload(
  encoded: string,
  base: BirthdayContentConfig = DEFAULT_BIRTHDAY_CONTENT
): BirthdayContentConfig | null {
  const trimmed = encoded.trim();
  if (!trimmed) return null;
  try {
    const bytes = base64UrlToBytes(trimmed);
    const json = new TextDecoder().decode(bytes);
    const parsed: unknown = JSON.parse(json);
    if (!isPlainRecord(parsed)) return null;
    return mergeBirthdayContent(parsed, base);
  } catch {
    return null;
  }
}

export function buildShareableGiftUrl(
  baseOriginAndPath: string,
  content: BirthdayContentConfig,
  options: { recipientMode: boolean }
): { url: string; hasLocalUploads: boolean; hasChanges: boolean; isTooLong: boolean } {
  const cleanBase = baseOriginAndPath.split('#')[0].split('?')[0];
  const { encoded, hasLocalUploads, hasChanges } = encodeSharePayload(content);
  const query = options.recipientMode ? '?mode=gift' : '';
  const hash = encoded ? `#${SHARE_HASH_PREFIX}${encoded}` : '';
  const url = `${cleanBase}${query}${hash}`;
  return {
    url,
    hasLocalUploads,
    hasChanges,
    isTooLong: url.length > MAX_SAFE_SHARE_URL_LENGTH,
  };
}

export function parseGiftFromLocation(
  search: string,
  hash: string,
  base: BirthdayContentConfig = DEFAULT_BIRTHDAY_CONTENT
): { content: BirthdayContentConfig | null; recipientMode: boolean } {
  const params = new URLSearchParams(search);
  const recipientMode = params.get('mode') === 'gift' || params.get('gift') === '1';

  const cleanHash = hash.startsWith('#') ? hash.slice(1) : hash;
  let content: BirthdayContentConfig | null = null;
  if (cleanHash.startsWith(SHARE_HASH_PREFIX)) {
    const encoded = cleanHash.slice(SHARE_HASH_PREFIX.length);
    content = decodeSharePayload(encoded, base);
  }

  return { content, recipientMode };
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
