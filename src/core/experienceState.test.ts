import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceGiftPhase,
  areAllWishesExplored,
  clampChapter,
  computeTypewriterDelay,
  createInitialGiftMachine,
  createInitialProgress,
  discoverConstellationStar,
  extinguishCandle,
  extinguishNextLitCandle,
  getConstellationEdges,
  getNextChapter,
  getPrevChapter,
  getRemainingLitCandles,
  interpolateRecipientCopy,
  markChapterCompleted,
  openWishGift,
  parseInitialRoute,
  recordEvidenceInspection,
  requestGiftClose,
  requestGiftSelection,
} from './experienceState';

test('chapter navigation bounds, completion tracking, and clamping work accurately', () => {
  assert.equal(clampChapter(0), 1);
  assert.equal(clampChapter(3), 3);
  assert.equal(clampChapter(99), 5);
  assert.equal(getNextChapter(1), 2);
  assert.equal(getNextChapter(5), null);
  assert.equal(getPrevChapter(1), null);
  assert.equal(getPrevChapter(4), 3);

  let state = createInitialProgress(5);
  state = markChapterCompleted(state, 1);
  state = markChapterCompleted(state, 1);
  state = markChapterCompleted(state, 2);
  assert.deepEqual(state.completedChapters, [1, 2]);
});

test('evidence inspection records unique exhibits without duplicating', () => {
  let state = createInitialProgress(5);
  state = recordEvidenceInspection(state, 'ev-01');
  state = recordEvidenceInspection(state, 'ev-01');
  state = recordEvidenceInspection(state, 'ev-02');
  assert.deepEqual(state.inspectedEvidenceIds, ['ev-01', 'ev-02']);
});

test('constellation star discovery builds deduplicated connection edges', () => {
  let state = createInitialProgress(5);
  state = discoverConstellationStar(state, 'star-1');
  state = discoverConstellationStar(state, 'star-2');
  state = discoverConstellationStar(state, 'star-3');
  state = discoverConstellationStar(state, 'star-2');
  const edges = getConstellationEdges(state.starConnectionOrder);
  assert.deepEqual(state.discoveredStarIds, ['star-1', 'star-2', 'star-3']);
  assert.deepEqual(edges, [
    ['star-1', 'star-2'],
    ['star-2', 'star-3'],
  ]);
});

test('gift interaction lifecycle allows only one open gift and queues switch cleanly', () => {
  let machine = createInitialGiftMachine();
  assert.equal(machine.phase, 'idle');
  assert.equal(machine.activeGiftId, null);

  // Open gift 1
  machine = requestGiftSelection(machine, 'wish-1');
  assert.equal(machine.activeGiftId, 'wish-1');
  assert.equal(machine.phase, 'opening');

  // Finish opening -> reveal & mark completed
  machine = advanceGiftPhase(machine);
  assert.equal(machine.phase, 'reveal');
  assert.deepEqual(machine.completedGiftIds, ['wish-1']);

  // Click gift 2 while gift 1 is open -> closes gift 1 first and queues gift 2
  machine = requestGiftSelection(machine, 'wish-2');
  assert.equal(machine.activeGiftId, 'wish-1');
  assert.equal(machine.phase, 'closing');
  assert.equal(machine.queuedGiftId, 'wish-2');

  // Finish closing -> automatically opens queued gift 2
  machine = advanceGiftPhase(machine);
  assert.equal(machine.activeGiftId, 'wish-2');
  assert.equal(machine.phase, 'opening');
  assert.equal(machine.queuedGiftId, null);

  // Finish opening gift 2 -> reveal
  machine = advanceGiftPhase(machine);
  assert.equal(machine.phase, 'reveal');
  assert.deepEqual(machine.completedGiftIds, ['wish-1', 'wish-2']);

  // Explicit close -> idle
  machine = requestGiftClose(machine);
  assert.equal(machine.phase, 'closing');
  machine = advanceGiftPhase(machine);
  assert.equal(machine.phase, 'idle');
  assert.equal(machine.activeGiftId, null);
});

test('wish gallery unlocks letter only after every wish is explored', () => {
  let state = createInitialProgress(5);
  state = openWishGift(state, 'wish-1');
  state = openWishGift(state, 'wish-2');
  assert.equal(areAllWishesExplored(state.openedWishIds, 4), false);
  state = openWishGift(state, 'wish-3');
  state = openWishGift(state, 'wish-4');
  assert.equal(areAllWishesExplored(state.openedWishIds, 4), true);
});

test('candle extinguishing triggers birthday celebration once all candles are out', () => {
  let state = createInitialProgress(3);
  assert.equal(getRemainingLitCandles(state.extinguishedCandles), 3);
  assert.equal(state.celebrationTriggered, false);

  state = extinguishCandle(state, 1);
  assert.equal(getRemainingLitCandles(state.extinguishedCandles), 2);
  assert.equal(state.celebrationTriggered, false);

  const step1 = extinguishNextLitCandle(state);
  assert.equal(step1.extinguishedIndex, 0);
  state = step1.nextState;
  assert.equal(getRemainingLitCandles(state.extinguishedCandles), 1);
  assert.equal(state.celebrationTriggered, false);

  const step2 = extinguishNextLitCandle(state);
  assert.equal(step2.extinguishedIndex, 2);
  state = step2.nextState;
  assert.equal(getRemainingLitCandles(state.extinguishedCandles), 0);
  assert.equal(state.celebrationTriggered, true);
});

test('typewriter delay adds natural pauses for punctuation and spaces', () => {
  const text = 'Hello, world. Ready?';
  const letterDelay = computeTypewriterDelay(text, 0, 36, 54, 0.5);
  const commaDelay = computeTypewriterDelay(text, 5, 36, 54, 0.5);
  const periodDelay = computeTypewriterDelay(text, 12, 36, 54, 0.5);
  const spaceDelay = computeTypewriterDelay(text, 6, 36, 54, 0.5);

  assert.equal(letterDelay, 45);
  assert.ok(commaDelay > letterDelay + 90);
  assert.ok(periodDelay > commaDelay + 90);
  assert.ok(spaceDelay < letterDelay);
});

test('URL route parser handles ?autostart=1, ?chapter=N, and ?scene=letter', () => {
  assert.deepEqual(parseInitialRoute(''), {
    chapter: 1,
    scene: 1,
    autostart: false,
    skipAnimations: false,
  });
  assert.deepEqual(parseInitialRoute('?autostart=1&chapter=4'), {
    chapter: 4,
    scene: 4,
    autostart: true,
    skipAnimations: true,
  });
  assert.deepEqual(parseInitialRoute('?scene=letter&skip=1'), {
    chapter: 5,
    scene: 'letter',
    autostart: false,
    skipAnimations: true,
  });
});

test('recipient copy interpolation replaces placeholder tokens cleanly', () => {
  const result = interpolateRecipientCopy(
    'Dear [Recipient Name], from [Your Name] on [Birthday Date]',
    'Alex',
    'Sam',
    'May 10'
  );
  assert.equal(result, 'Dear Alex, from Sam on May 10');
});
