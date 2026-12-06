import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEvidenceScrollState,
  computeGiftScrollState,
  computeLetterChoreography,
  computeNormalizedScrollProgress,
  computeStudyScrollState,
} from './scrollChoreography';

test('normalized scroll progress clamps cleanly between 0 and 1', () => {
  assert.equal(computeNormalizedScrollProgress(0, 0, 4000, 1000), 0);
  assert.equal(computeNormalizedScrollProgress(1500, 0, 4000, 1000), 0.5);
  assert.equal(computeNormalizedScrollProgress(3000, 0, 4000, 1000), 1);
  assert.equal(computeNormalizedScrollProgress(5000, 0, 4000, 1000), 1);
  assert.equal(computeNormalizedScrollProgress(-200, 0, 4000, 1000), 0);
});

test('evidence scroll choreography starts wide, advances sequentially with dwell, and reveals outro without overflowing', () => {
  const start = computeEvidenceScrollState(0, 4);
  assert.equal(start.isWideIntro, true);
  assert.equal(start.activeIndex, 0);
  assert.equal(start.isOutroReached, false);

  const mem1 = computeEvidenceScrollState(0.20, 4);
  assert.equal(mem1.isWideIntro, false);
  assert.equal(mem1.activeIndex, 0);
  assert.ok(mem1.captionOpacity > 0.8);

  const mid = computeEvidenceScrollState(0.58, 4);
  assert.equal(mid.activeIndex, 2);
  assert.equal(mid.isOutroReached, false);

  const end = computeEvidenceScrollState(0.95, 4);
  assert.equal(end.activeIndex, 3);
  assert.equal(end.isOutroReached, true);
  assert.ok(end.outroProgress > 0.8);
});

test('character study scroll moves from wide full-oval intro through all qualities to wide-outro', () => {
  const intro = computeStudyScrollState(0.03, 5);
  assert.equal(intro.phase, 'wide-intro');
  assert.equal(intro.activeIndex, 0);
  assert.equal(intro.captionOpacity, 0);

  const third = computeStudyScrollState(0.48, 5);
  assert.equal(third.phase, 'quality');
  assert.equal(third.activeIndex, 2);
  assert.equal(third.isOutroReached, false);
  assert.ok(third.captionOpacity > 0.8);

  const outro = computeStudyScrollState(0.94, 5);
  assert.equal(outro.phase, 'wide-outro');
  assert.equal(outro.isOutroReached, true);
  assert.ok(outro.outroReveal > 0.5);
});

test('gift scroll choreography begins wide then opens ribbon, lid, light, and paper in physical order', () => {
  // Initial wide twilight garden shot
  const wide = computeGiftScrollState(0.02, 4);
  assert.equal(wide.isWideIntro, true);
  assert.equal(wide.activeIndex, 0);
  assert.equal(wide.lidOpen, 0);
  assert.equal(wide.paperRise, 0);

  // First gift ribbon loosening before paper rises
  const ribbonStage = computeGiftScrollState(0.10, 4);
  assert.equal(ribbonStage.isWideIntro, false);
  assert.equal(ribbonStage.activeIndex, 0);
  assert.ok(ribbonStage.ribbonLoosen > 0.5);
  assert.equal(ribbonStage.paperUnfold, 0);

  // First gift unfolded reading dwell plateau
  const readStage = computeGiftScrollState(0.22, 4);
  assert.equal(readStage.activeIndex, 0);
  assert.equal(readStage.lidOpen, 1);
  assert.equal(readStage.paperRise, 1);
  assert.equal(readStage.paperUnfold, 1);
  assert.equal(readStage.textReveal, 1);
  assert.deepEqual(readStage.openedIndices, [0]);

  // Final outro after all 4 gifts
  const outro = computeGiftScrollState(0.96, 4);
  assert.equal(outro.isOutroReached, true);
  assert.deepEqual(outro.openedIndices, [0, 1, 2, 3]);
});

test('letter choreography progresses through emotional intro, seal glow, flap open, unfold, and reading', () => {
  assert.equal(computeLetterChoreography(0.08).stage, 'opening-1');
  assert.equal(computeLetterChoreography(0.24).stage, 'opening-2');
  assert.equal(computeLetterChoreography(0.42).stage, 'envelope-enter');

  const glow = computeLetterChoreography(0.54);
  assert.equal(glow.stage, 'seal-glow');
  assert.ok(glow.sealGlow > 0.3);
  assert.equal(glow.flapOpen, 0);

  const flap = computeLetterChoreography(0.68);
  assert.equal(flap.stage, 'flap-open');
  assert.ok(flap.sealBreak > 0.8);
  assert.ok(flap.flapOpen > 0.2);

  const reading = computeLetterChoreography(0.94);
  assert.equal(reading.stage, 'reading');
  assert.equal(reading.isReading, true);
  assert.equal(reading.paperUnfold, 1);
});
