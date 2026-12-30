import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL?.endsWith('.ts') && specifier.startsWith('.')) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});

const { LEVELS, PER_SHOP } = await import('../src/domain/levels.ts');
const { ANSWERS } = await import('../src/domain/answers.ts');
const { ITEMS } = await import('../src/domain/items.ts');
const { check, landing, hintFor, isFree, takeOut } = await import('../src/domain/rules.ts');
const { getOrder, customerOf, isFair, luck } = await import('../src/domain/endless.ts');

// Every order: the stored answer drops legally, finishes safely, and hints alone finish the order.
function prove({ number, level, answer }) {
  const placed = [];
  assert.equal(answer.length, level.items.length, `order ${number}: answer length`);
  for (const [i, bag, col, row, rot] of answer) {
    assert.equal(landing(level, placed, i, bag, col, !!rot), row, `order ${number}: ${level.items[i]} lands elsewhere`);
    placed.push({ i, bag, col, row, rot: !!rot });
  }
  assert(check(level, placed).ok, `order ${number}: answer is not safe`);
  if (level.moves) assert(level.moves >= level.items.length, `order ${number}: too few moves`);
  const hinted = [];
  while (hinted.length < level.items.length) {
    const hint = hintFor(level, answer, hinted);
    assert(hint && hint.i >= 0, `order ${number}: no hint`);
    hinted.push(hint);
  }
  assert(check(level, hinted).ok, `order ${number}: hints do not finish it`);
}

// From a badly packed bag, doing only what the hint says must still finish the order.
for (let number = 1; number <= LEVELS.length; number++) {
  const { level, answer } = getOrder(number);
  let placed = [], steps = 0;
  for (let i = 0; i < 3; i++) { // pack the first three items as far left as they go
    for (let col = 0; col < level.cols; col++) {
      const row = landing(level, placed, i, 0, col, false);
      if (row >= 0) { placed.push({ i, bag: 0, col, row, rot: false }); break; }
    }
  }
  while (placed.length < level.items.length || !check(level, placed).ok) {
    assert(++steps < 40, `order ${number}: hints go round in circles`);
    const now = check(level, placed), broken = now.crushed.length || now.soapy.length || now.hot.length || now.stuck.length;
    const next = broken ? undefined : hintFor(level, answer, placed);
    if (next) { placed = [...placed, next]; continue; }
    const out = takeOut(level, answer, placed);
    assert(out && isFree(level, placed, out), `order ${number}: nothing to take out`);
    placed = placed.filter((p) => p !== out);
  }
}

// Someone who only avoids mistakes the bag already shows wins every shop order now and then.
for (const [k, level] of LEVELS.entries()) {
  let seed = k + 1;
  const random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  assert(isFair(level, random, 1, 1500), `order ${k + 1}: careful play never wins`);
}

assert.equal(LEVELS.length, PER_SHOP * 3);
assert.equal(ANSWERS.length, LEVELS.length);
for (let shop = 0; shop < 3; shop++) {
  const people = LEVELS.slice(shop * PER_SHOP, (shop + 1) * PER_SHOP).map((level) => level.who);
  assert.equal(new Set(people).size, PER_SHOP, `shop ${shop}: a customer comes twice`);
}
assert.equal(new Set(LEVELS.map((level) => level.story)).size, LEVELS.length, 'two orders share a story');
for (let number = 1; number <= LEVELS.length; number++) prove(getOrder(number));
const signatures = new Set();
for (let number = LEVELS.length + 1; number <= 1045; number++) {
  const order = getOrder(number);
  prove(order);
  if (number <= 145) signatures.add([...order.level.items].sort().join());
}
assert(signatures.size >= 80, `only ${signatures.size} different orders in 100`);
const again = JSON.stringify(getOrder(500));
for (let number = 501; number < 530; number++) getOrder(number); // push it out of the cache
assert.equal(JSON.stringify(getOrder(500)), again, 'an order changed');
for (let number = 46; number <= 645; number++) {
  assert.equal(customerOf(number).who, getOrder(number).level.who);
  assert.notEqual(customerOf(number).who, customerOf(number - 1).who, `order ${number}: same customer twice in a row`);
  assert(getOrder(number).level.story.length <= 125, `order ${number}: story does not fit`);
}
let seed = 7;
const random = () => (seed = seed * 48271 % 2147483647) / 2147483647;
const chances = Array.from({ length: 150 }, (_, i) => luck(getOrder(46 + i).level, random, 100));
assert(chances.filter((chance) => chance > 0.4).length <= 3, 'too many orders pack themselves');

// Each rule breaks when it should.
const level = (items, extra = {}) => ({ cols: 2, rows: 3, items, ...extra });
const at = (i, col, row, bag = 0) => ({ i, bag, col, row, rot: false });
assert.deepEqual(check(level(['eggs', 'apples']), [at(0, 0, 0), at(1, 0, 1)]).crushed, [0]);
assert(check(level(['apples', 'eggs']), [at(0, 0, 0), at(1, 0, 1)]).ok);
assert.deepEqual(check(level(['soap', 'juice']), [at(0, 0, 0), at(1, 1, 0)]).soapy, [1]);
assert.deepEqual(check(level(['tub', 'can']), [at(0, 0, 0), at(1, 1, 0)]).warm, [0]);
assert.deepEqual(check(level(['tub', 'coffee']), [at(0, 0, 0), at(1, 1, 0)]).hot, [0]);
assert(check(level(['tub', 'ice']), [at(0, 0, 0), at(1, 1, 0)]).ok);
assert.deepEqual(check(level(['dino', 'ball']), [at(0, 0, 0), at(1, 0, 1)]).stuck, [0]);
assert.deepEqual(check(level(['dino'], { rows: 1 }), [at(0, 0, 0)]).stuck, [0], 'an egg on the top row has no room');
assert.deepEqual(check(level(['melon', 'can'], { limit: 6 }), [at(0, 0, 0), at(1, 0, 1)]).heavy, [0]);
assert(check(level(['melon', 'can', 'balloon'], { limit: 6 }), [at(0, 0, 0), at(1, 0, 1), at(2, 1, 1)]).ok);
assert.equal(check(level(['juice', 'chips'], { wish: { top: 'juice' } }), [at(0, 0, 0), at(1, 0, 1)]).wish, false);
assert.equal(check(level(['can', 'juice'], { wish: { beside: ['can', 'juice'] } }), [at(0, 0, 0), at(1, 1, 0)]).wish, true);
assert.equal(isFree(level(['can', 'chips']), [at(0, 0, 0), at(1, 0, 1)], at(0, 0, 0)), false);
assert(Object.values(ITEMS).every((item) => item.w * item.h <= 2));

const { DEFAULT_PROGRESS, applyWin, parseProgress, repairSave, isOpen, lastOrderShown, orderToPlay, starsMissing, starsNeeded } = await import('../src/domain/progress.ts');
const { applyBagExtra, applyBagText, applyCustomBagColor, applyUnlockTheme, normalizeBagColor, canClaimDailyBonus, cleanPrintText, interstitialDue } =
  await import('../src/domain/customization.ts');

// Stars, coins and the interstitial counter.
const once = applyWin(DEFAULT_PROGRESS, 1, 1);
assert.equal(once.gain, 30);
assert.equal(once.progress.coins, 30);
assert.equal(once.progress.completedCheckouts, 1);
const better = applyWin(once.progress, 1, 0);
assert.equal(better.gain, 15);
assert.equal(better.progress.completedCheckouts, 1, 'a replay must not count towards ads');
assert.equal(applyWin(better.progress, 1, 5).gain, 0);
assert.equal(applyWin(better.progress, 1, 5).progress.stars[0], 3);
// Stars open each group of fifteen, and sixty finished orders open the next sixty.
const run = (count, value) => Array(count).fill(value);
assert.deepEqual([1, 15, 16, 31, 46, 61].map(starsNeeded), [0, 0, 38, 76, 114, 152]);
assert.deepEqual([isOpen([], 1), isOpen([], 2), isOpen([1], 2), isOpen([1], 3)], [true, false, true, false]);
assert.equal(starsMissing(run(15, 1)), 23);
assert.equal(isOpen(run(15, 1), 16), false);
assert.equal(orderToPlay(run(15, 1), 15), 1);
assert.equal(orderToPlay(run(15, 1), 4), 5);
assert.equal(isOpen([...run(8, 3), ...run(7, 2)], 16), true, '38 of 45 is enough');
assert.equal(isOpen([...run(7, 3), ...run(8, 2)], 16), false, '37 of 45 is not');
assert.equal(orderToPlay([...run(8, 3), ...run(7, 2)]), 16);
assert.equal(isOpen([...run(20, 1)], 20), true, 'a packed order never locks again');
assert.deepEqual([[], run(59, 3), run(60, 2), [...run(32, 3), ...run(28, 2)]].map(lastOrderShown), [60, 60, 60, 120]);
// A 1.0.0 save keeps its coins, name, styles and settings, and starts the new orders at 1.
const old = parseProgress(JSON.stringify({ coins: 77, storeName: 'Raza Mart', unlockedOrderNumber: 30, unlockedThemes: ['classic_kraft', 'market_olive'],
  activeTheme: 'market_olive', settings: { musicEnabled: true, gridAssistDefault: true }, orderRecords: { order_1: { safeCleared: true } } }));
assert.equal(old.coins, 77);
assert.equal(old.storeName, 'Raza Mart');
assert.equal(old.activeTheme, 'market_olive');
assert.equal(old.settings.musicEnabled, true);
assert.deepEqual(old.stars, []);
assert.deepEqual(parseProgress('{broken'), DEFAULT_PROGRESS);
assert.deepEqual(parseProgress(null), DEFAULT_PROGRESS);
// A half-packed order comes back; one that does not fit the order any more is dropped.
const good = { number: 1, items: LEVELS[0].items, placed: [at(1, 0, 0)], rot: {}, used: 1, fails: 0, hints: 2 };
assert.deepEqual(repairSave(JSON.stringify(good)), good);
assert.equal(repairSave(JSON.stringify({ ...good, placed: [at(1, 0, 1)] })), null);
assert.equal(repairSave(JSON.stringify({ ...good, items: ['milk'] })), null);
assert.equal(repairSave(JSON.stringify({ orderId: 'order_1', bags: [] })), null);
assert.equal(repairSave('nonsense'), null);

const wallet = { coins: 20, ownedExtras: [], bagDecoration: { text: '' }, unlockedThemes: ['classic_kraft'], activeTheme: 'classic_kraft' };
assert.equal(applyUnlockTheme(wallet, 'bakery_stripe'), wallet);
assert.equal(applyUnlockTheme(wallet, 'bakery_stripe', true).activeTheme, 'bakery_stripe');
const colored = applyBagExtra(wallet, 'rose');
assert.equal(colored.coins, 8);
assert.equal(colored.bagDecoration.color, 'rose');
assert.equal(applyBagExtra(colored, 'ocean'), colored);
const removedColor = applyBagExtra(colored, 'rose');
assert.equal(removedColor.coins, 8);
assert.equal(removedColor.bagDecoration.color, undefined);
assert.equal(applyBagExtra(removedColor, 'rose').coins, 8);
const printed = applyBagText(colored, '  Local   Market  ');
assert.equal(printed.bagDecoration.text, 'Local Market');
assert.equal(printed.coins, 3);
assert.equal(applyBagText(printed, 'Local Market'), printed);
assert.equal(applyBagText(printed, 'Changed'), printed);
assert.equal(applyBagText(printed, '').coins, 3);
assert.equal(cleanPrintText('🍎⭐x', 2), '🍎⭐');
assert.equal(canClaimDailyBonus('2026-12-01', '2026-12-01'), false);
assert.equal(canClaimDailyBonus('2026-12-01', '2026-11-30'), false);
assert.equal(canClaimDailyBonus('2026-12-01', '2026-12-02'), true);
assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].filter(interstitialDue), [2, 4, 6]);
assert.equal(applyCustomBagColor(wallet, '#nothex'), wallet);
assert.equal(normalizeBagColor(' 2cffee '), '#2CFFEE');
const custom = applyCustomBagColor(wallet, '2cffee');
assert.equal(custom.coins, 8);
assert.equal(custom.bagDecoration.customColor, '#2CFFEE');
assert.equal(applyCustomBagColor(custom, '#2CFFEE'), custom);
assert.equal(applyCustomBagColor(custom, '#000000'), custom);
console.log(`Validated ${LEVELS.length} shop orders, 1,000 endless orders, every packing rule, saves, rewards, bag styles, and ad cadence.`);
