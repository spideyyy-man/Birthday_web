import type { BirthdayContentConfig } from '../config/birthdayContent';
import { mergeBirthdayContent } from './personalizationCodec';

/** Talks to the Supabase project that stores sent gifts (see supabase/migrations). */
export type GiftApiConfig = { url: string; key: string; fetchImpl?: typeof fetch };

export class GiftApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GiftApiError';
  }
}

const BUCKET = 'gift-photos';
const PHOTO_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const OFFLINE = "Couldn't reach the gift server. Check your connection and try again.";

export function giftApiConfigFromEnv(): GiftApiConfig | null {
  const url = import.meta.env?.VITE_SUPABASE_URL;
  const key = import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY;
  return url && key ? { url: url.replace(/\/$/, ''), key } : null;
}

export function isValidGiftId(id: string): boolean {
  return /^[A-Za-z0-9]{10}$/.test(id);
}

export function giftLink(origin: string, id: string): string {
  return `${origin.replace(/\/$/, '')}/?g=${id}`;
}

async function call(cfg: GiftApiConfig, path: string, init: RequestInit): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('apikey', cfg.key); // publishable keys are not JWTs: never send them as a Bearer token
  try {
    return await (cfg.fetchImpl ?? fetch)(`${cfg.url}${path}`, { ...init, headers });
  } catch {
    throw new GiftApiError(OFFLINE);
  }
}

async function errorBody(res: Response): Promise<{ code?: string; message?: string }> {
  try {
    return (await res.json()) as { code?: string; message?: string };
  } catch {
    return {};
  }
}

function dataUrlToBytes(dataUrl: string): { type: string; bytes: Uint8Array<ArrayBuffer> } | null {
  const match = /^data:([^;,]+);base64,(.*)$/s.exec(dataUrl);
  if (!match) return null;
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return { type: match[1], bytes };
}

async function uploadPhoto(cfg: GiftApiConfig, dataUrl: string, photoNumber: number): Promise<string> {
  const decoded = dataUrlToBytes(dataUrl);
  const ext = decoded && PHOTO_TYPES[decoded.type];
  if (!decoded || !ext) {
    throw new GiftApiError(`Photo ${photoNumber} must be a JPEG, PNG or WebP image.`);
  }
  const path = `${crypto.randomUUID()}.${ext}`;
  const res = await call(cfg, `/storage/v1/object/${BUCKET}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': decoded.type },
    body: decoded.bytes,
  });
  if (!res.ok) {
    const { message } = await errorBody(res);
    throw new GiftApiError(`Couldn't upload photo ${photoNumber}${message ? `: ${message}` : '.'}`);
  }
  return `${cfg.url}/storage/v1/object/public/${BUCKET}/${path}`;
}

/** Uploads photos that only exist in this browser, then stores the gift and returns its short id. */
export async function sendGift(cfg: GiftApiConfig, content: BirthdayContentConfig): Promise<{ id: string }> {
  const items = [];
  for (const [index, item] of content.chapter2.items.entries()) {
    items.push(
      item.imageUrl?.startsWith('data:')
        ? { ...item, imageUrl: await uploadPhoto(cfg, item.imageUrl, index + 1) }
        : item
    );
  }
  const payload: BirthdayContentConfig = { ...content, chapter2: { ...content.chapter2, items } };

  const res = await call(cfg, '/rest/v1/rpc/create_gift', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: payload }),
  });
  if (!res.ok) {
    const { code } = await errorBody(res);
    throw new GiftApiError(
      code === '23514'
        ? 'This gift is too long to save. Shorten the letter or some messages and try again.'
        : `Couldn't save the gift (error ${res.status}). Please try again.`
    );
  }
  const id: unknown = await res.json();
  if (typeof id !== 'string' || !isValidGiftId(id)) {
    throw new GiftApiError("The gift server sent an unexpected answer. Please try again.");
  }
  return { id };
}

/** Returns the gift, null when the link is malformed or unknown; throws GiftApiError when the server can't be reached. */
export async function fetchGift(cfg: GiftApiConfig, id: string): Promise<BirthdayContentConfig | null> {
  if (!isValidGiftId(id)) return null;
  const res = await call(cfg, '/rest/v1/rpc/get_gift', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ gift_id: id }),
  });
  if (!res.ok) {
    throw new GiftApiError(`Couldn't load this gift (error ${res.status}). Please try again.`);
  }
  const raw: unknown = await res.json();
  return raw === null ? null : mergeBirthdayContent(raw);
}
