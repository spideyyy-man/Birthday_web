import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_BIRTHDAY_CONTENT } from '../config/birthdayContent';
import { mergeBirthdayContent } from './personalizationCodec';
import { msUntilUnlock, unlockTime } from './giftLock';

const NOW = new Date(2026, 11, 12, 15, 30); // 12 Dec 2026, 15:30 local

describe('giftLock', () => {
  it('unlocks at local midnight of the opening day', () => {
    assert.deepEqual(unlockTime('2026-12-13'), new Date(2026, 11, 13, 0, 0, 0));
  });

  it('rejects dates that do not exist or are not dates', () => {
    assert.equal(unlockTime('2026-02-30'), null);
    assert.equal(unlockTime('soon'), null);
    assert.equal(unlockTime(''), null);
    assert.equal(unlockTime(undefined), null);
  });

  it('is open when the date is today, in the past, or missing', () => {
    assert.ok(msUntilUnlock('2026-12-12', NOW) <= 0);
    assert.ok(msUntilUnlock('2025-01-01', NOW) <= 0);
    assert.ok(msUntilUnlock(undefined, NOW) <= 0);
    assert.ok(msUntilUnlock('not a date', NOW) <= 0);
  });

  it('is locked until a future date', () => {
    assert.equal(msUntilUnlock('2026-12-13', NOW), 8.5 * 60 * 60 * 1000);
  });

  it('merge keeps a valid opensOn and drops an invalid one', () => {
    assert.equal(mergeBirthdayContent({ opensOn: '2027-03-14' }).opensOn, '2027-03-14');
    assert.equal(mergeBirthdayContent({ opensOn: '2027-13-40' }).opensOn, DEFAULT_BIRTHDAY_CONTENT.opensOn);
    assert.equal(mergeBirthdayContent({ opensOn: 42 }).opensOn, DEFAULT_BIRTHDAY_CONTENT.opensOn);
  });
});
