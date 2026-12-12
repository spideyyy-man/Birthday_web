import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_BIRTHDAY_CONTENT } from '../config/birthdayContent';
import {
  clampCandleCount,
  estimateContentBytes,
  mergeBirthdayContent,
  parseImportedJsonConfig,
} from './personalizationCodec';

describe('personalizationCodec', () => {
  it('clamps candleCount cleanly into 3..7 with fallback for invalid inputs', () => {
    assert.equal(clampCandleCount(1), 3);
    assert.equal(clampCandleCount(3), 3);
    assert.equal(clampCandleCount(5), 5);
    assert.equal(clampCandleCount(7), 7);
    assert.equal(clampCandleCount(12), 7);
    assert.equal(clampCandleCount('6'), 6);
    assert.equal(clampCandleCount(4.6), 5);
    assert.equal(clampCandleCount('not-a-number', 5), 5);
    assert.equal(clampCandleCount(undefined, 4), 4);
  });

  it('merges partial config while preserving 3D spatial metadata and sanitizing unsafe URLs and colors', () => {
    const baseItem0 = DEFAULT_BIRTHDAY_CONTENT.chapter2.items[0];
    const baseStar0 = DEFAULT_BIRTHDAY_CONTENT.chapter3.stars[0];
    const baseWish0 = DEFAULT_BIRTHDAY_CONTENT.chapter4.wishes[0];

    const merged = mergeBirthdayContent({
      recipientName: 'Maya',
      organisationName: 'Bureau of Joy',
      chapter2: {
        items: [
          {
            id: baseItem0.id,
            title: 'Sunset Rooftop',
            imageUrl: 'javascript:alert(1)',
          },
          {
            id: DEFAULT_BIRTHDAY_CONTENT.chapter2.items[1].id,
            imageUrl: 'https://images.unsplash.com/photo-12345',
          },
        ],
      },
      chapter3: {
        stars: [
          {
            id: baseStar0.id,
            traitName: 'Quiet Courage',
            orbColor: 'not-a-hex',
          },
        ],
      },
      chapter4: {
        wishes: [
          {
            id: baseWish0.id,
            boxColor: '#123456',
            ribbonColor: 'red',
          },
        ],
      },
      chapter5: {
        candleCount: 99,
      },
    });

    assert.equal(merged.recipientName, 'Maya');
    assert.equal(merged.organisationName, 'Bureau of Joy');
    // Unsafe URL falls back to base imageUrl and keeps attribution
    assert.equal(merged.chapter2.items[0].title, 'Sunset Rooftop');
    assert.equal(merged.chapter2.items[0].imageUrl, baseItem0.imageUrl);
    // Valid HTTPS URL overrides imageUrl and clears stock attribution
    assert.equal(merged.chapter2.items[1].imageUrl, 'https://images.unsplash.com/photo-12345');
    assert.equal(merged.chapter2.items[1].photoAttribution, undefined);
    // 3D position preserved on stars and invalid hex falls back
    assert.deepEqual(merged.chapter3.stars[0].position, baseStar0.position);
    assert.equal(merged.chapter3.stars[0].traitName, 'Quiet Courage');
    assert.equal(merged.chapter3.stars[0].orbColor, baseStar0.orbColor);
    // Valid hex accepted, invalid hex rejected, 3D position preserved on wishes
    assert.equal(merged.chapter4.wishes[0].boxColor, '#123456');
    assert.equal(merged.chapter4.wishes[0].ribbonColor, baseWish0.ribbonColor);
    assert.deepEqual(merged.chapter4.wishes[0].position, baseWish0.position);
    // Candle count clamped
    assert.equal(merged.chapter5.candleCount, 7);
  });

  it('validates imported JSON configs and returns clear errors on malformed input', () => {
    const emptyRes = parseImportedJsonConfig('   ');
    assert.equal(emptyRes.ok, false);

    const arrayRes = parseImportedJsonConfig('[1, 2, 3]');
    assert.equal(arrayRes.ok, false);

    const badJsonRes = parseImportedJsonConfig('{not valid');
    assert.equal(badJsonRes.ok, false);

    const validRes = parseImportedJsonConfig(
      JSON.stringify({
        recipientName: 'Noah',
        chapter1: { headline: 'Case File: Noah' },
        chapter5: { candleCount: 4 },
      })
    );
    assert.equal(validRes.ok, true);
    if (validRes.ok) {
      assert.equal(validRes.content.recipientName, 'Noah');
      assert.equal(validRes.content.chapter1.headline, 'Case File: Noah');
      assert.equal(validRes.content.chapter5.candleCount, 4);
      // Unspecified fields retain defaults
      assert.equal(validRes.content.senderName, DEFAULT_BIRTHDAY_CONTENT.senderName);
    }

    assert.ok(estimateContentBytes(DEFAULT_BIRTHDAY_CONTENT) > 500);
  });
});
