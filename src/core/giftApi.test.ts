import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_BIRTHDAY_CONTENT, type BirthdayContentConfig } from '../config/birthdayContent';
import { fetchGift, giftLink, GiftApiError, isValidGiftId, sendGift, type GiftApiConfig } from './giftApi';

type Call = { url: string; init: RequestInit };

function fakeFetch(responder: (call: Call) => Response | Promise<Response>) {
  const calls: Call[] = [];
  const impl = (async (input: string | URL | Request, init: RequestInit = {}) => {
    const call = { url: String(input), init };
    calls.push(call);
    return responder(call);
  }) as typeof fetch;
  return { impl, calls };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const URL_BASE = 'https://proj.supabase.co';
const cfg = (fetchImpl: typeof fetch): GiftApiConfig => ({ url: URL_BASE, key: 'sb_publishable_test', fetchImpl });

// 1x1 transparent PNG
const PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

function contentWithUpload(): BirthdayContentConfig {
  const items = DEFAULT_BIRTHDAY_CONTENT.chapter2.items.map((item, i) =>
    i === 0 ? { ...item, imageUrl: PNG_DATA_URL } : item
  );
  return { ...DEFAULT_BIRTHDAY_CONTENT, chapter2: { ...DEFAULT_BIRTHDAY_CONTENT.chapter2, items } };
}

describe('giftApi', () => {
  it('validates gift ids', () => {
    assert.equal(isValidGiftId('AbC123xYz9'), true);
    assert.equal(isValidGiftId('abc'), false);
    assert.equal(isValidGiftId('AbC123xYz!'), false);
  });

  it('builds a short link', () => {
    assert.equal(giftLink('https://site.app/', 'AbC123xYz9'), 'https://site.app/?g=AbC123xYz9');
  });

  it('sendGift uploads data photos then creates gift', async () => {
    const { impl, calls } = fakeFetch(({ url }) =>
      url.includes('/storage/') ? json({ Key: 'gift-photos/x.png' }) : json('AbC123xYz9')
    );
    const result = await sendGift(cfg(impl), contentWithUpload());
    assert.deepEqual(result, { id: 'AbC123xYz9' });
    assert.equal(calls.length, 2);
    assert.match(calls[0].url, /\/storage\/v1\/object\/gift-photos\/[0-9a-f-]{36}\.png$/);
    assert.equal(calls[1].url, `${URL_BASE}/rest/v1/rpc/create_gift`);
    for (const call of calls) {
      const headers = new Headers(call.init.headers);
      assert.equal(headers.get('apikey'), 'sb_publishable_test');
      assert.equal(headers.has('Authorization'), false);
    }
    const sent = JSON.parse(String(calls[1].init.body)).content as BirthdayContentConfig;
    assert.match(sent.chapter2.items[0].imageUrl ?? '', /^https:\/\/proj\.supabase\.co\/storage\/v1\/object\/public\/gift-photos\/.+\.png$/);
  });

  it('sendGift creates nothing when an upload fails', async () => {
    const { impl, calls } = fakeFetch(() => json({ message: 'The object exceeded the maximum allowed size' }, 413));
    await assert.rejects(sendGift(cfg(impl), contentWithUpload()), (err: unknown) => {
      assert.ok(err instanceof GiftApiError);
      assert.match(err.message, /photo/i);
      return true;
    });
    assert.equal(calls.filter((c) => c.url.includes('/rpc/')).length, 0);
  });

  it('sendGift maps the size limit to a readable message', async () => {
    const { impl } = fakeFetch(() => json({ code: '23514', message: 'violates check constraint' }, 400));
    await assert.rejects(sendGift(cfg(impl), DEFAULT_BIRTHDAY_CONTENT), /too long/i);
  });

  it('sendGift reports a network failure', async () => {
    const impl = (async () => {
      throw new TypeError('Failed to fetch');
    }) as typeof fetch;
    await assert.rejects(sendGift(cfg(impl), DEFAULT_BIRTHDAY_CONTENT), /Couldn't reach the gift server/);
  });

  it('fetchGift rejects bad ids without touching the network', async () => {
    const { impl, calls } = fakeFetch(() => json(null));
    assert.equal(await fetchGift(cfg(impl), 'abc'), null);
    assert.equal(calls.length, 0);
  });

  it('fetchGift returns null for an unknown gift', async () => {
    const { impl } = fakeFetch(() => json(null));
    assert.equal(await fetchGift(cfg(impl), 'AbC123xYz9'), null);
  });

  it('fetchGift sanitizes what the server returns', async () => {
    const first = DEFAULT_BIRTHDAY_CONTENT.chapter2.items[0];
    const { impl } = fakeFetch(() =>
      json({ recipientName: 'Ada', chapter2: { items: [{ id: first.id, imageUrl: 'javascript:alert(1)' }] } })
    );
    const gift = await fetchGift(cfg(impl), 'AbC123xYz9');
    assert.equal(gift?.recipientName, 'Ada');
    assert.equal(gift?.chapter2.items[0].imageUrl, first.imageUrl);
  });

  it('fetchGift throws on a server error so the page can offer a retry', async () => {
    const { impl } = fakeFetch(() => json({ message: 'boom' }, 500));
    await assert.rejects(fetchGift(cfg(impl), 'AbC123xYz9'), GiftApiError);
  });
});
