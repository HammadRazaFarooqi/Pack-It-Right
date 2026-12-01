import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL?.endsWith('.ts') && specifier.startsWith('./')) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});

const { CAMPAIGN_ORDERS } = await import('../src/domain/levels.ts');
const { getCampaignOrder, getCampaignOrderNumber } =
  await import('../src/domain/generatedOrders.ts');
const { validateOrder, isMasteryAchieved } = await import('../src/domain/validator.ts');

function prove(order, solution) {
  const bags = solution.bagSpecIds.map((specId, index) => ({
    bagInstanceId: String(index), specId, items: [],
  }));
  assert(bags.length <= order.maxBagsAllowed);
  assert(bags.every((bag) => order.allowedBagSpecIds.includes(bag.specId)));
  assert.equal(solution.placements.length, order.items.length);
  const remaining = [...order.items];
  for (const { bagIndex, ...placement } of solution.placements) {
    const index = remaining.findIndex((item) => item.specId === placement.specId);
    assert(index >= 0, `${order.id}: missing grocery ${placement.specId}`);
    const [item] = remaining.splice(index, 1);
    bags[bagIndex].items.push({ ...placement, instanceId: item.instanceId });
  }
  const result = validateOrder(order, {
    orderId: order.id, activeBagId: bags[0].bagInstanceId, counterItemIds: [], bags,
  });
  assert(result.isSafe, `${order.id}: ${result.issues.map((issue) => issue.message).join('; ')}`);
  return isMasteryAchieved(order, result);
}

for (const order of CAMPAIGN_ORDERS) {
  assert(order.solutions.map((solution) => prove(order, solution)).some(Boolean), order.id);
}

const signatures = new Set();
for (let number = 13; number <= 6012; number++) {
  const order = getCampaignOrder(number);
  assert.equal(getCampaignOrderNumber(order.id), number);
  assert(order.items.length >= 3, order.id);
  assert.equal(new Set(order.items.map((item) => item.instanceId)).size, order.items.length);
  assert(prove(order, order.solutions[0]), order.id);
  const signature = JSON.stringify([
    order.allowedBagSpecIds, order.items.map((item) => item.specId).sort(),
  ]);
  if (number <= 112) signatures.add(signature);
  if (number === 1000) assert.deepEqual(order, getCampaignOrder(number));
}
assert(signatures.size >= 75);
for (const id of ['generated_v1_12', 'generated_v1_01', 'generated_v1_9007199254740992', 'unknown']) {
  assert.equal(getCampaignOrderNumber(id), null);
}
const { scanNext, scannedItems, getReceipt, checkoutCoinDelta } = await import('../src/domain/checkout.ts');
const first = getCampaignOrder(1);
const firstId = first.items[0].instanceId;
const secondId = first.items[1].instanceId;
const emptyBag = { bagInstanceId: 'bag_1', specId: first.initialBagSpecId, items: [] };
const initial = {
  orderId: first.id, scannedItemIds: [], activeBagId: 'bag_1',
  counterItemIds: first.items.map((item) => item.instanceId), bags: [emptyBag],
};
assert.equal(scanNext(first, initial, secondId), initial);
const scanned = scanNext(first, initial, firstId);
assert.equal(scanNext(first, scanned, firstId), scanned);
assert.equal(getReceipt(first, scanned).subtotal, 349);
assert.equal(getReceipt(first, scanned).ready, false);
const allScanned = first.items.slice(1).reduce((state, item) => scanNext(first, state, item.instanceId), scanned);
assert.equal(getReceipt(first, allScanned).ready, true);
assert.equal(getReceipt(first, allScanned).fees, 0);
const packedMilk = { ...first.items[0], col: 0, row: 0, orientation: 'upright' };
const bagWithMilk = { ...emptyBag, items: [packedMilk] };
const bagWithEggs = { ...emptyBag, bagInstanceId: 'bag_2', items: [first.items[2]] };
const withExtra = getReceipt(first, { ...allScanned, bags: [bagWithMilk, bagWithEggs] });
assert.equal(withExtra.fees, 50);
assert.equal(withExtra.target, 25);
assert.equal(withExtra.total, 1506);
assert.equal(withExtra.reward, 5);
assert.equal(getReceipt(first, { ...allScanned, bags: [bagWithMilk, emptyBag] }).reward, 15);
assert.deepEqual(scannedItems({ ...initial, scannedItemIds: undefined, bags: [bagWithMilk] }), [firstId]);
assert.equal(checkoutCoinDelta(15, 0, false), 15);
assert.equal(checkoutCoinDelta(15, 15, false), 0);
assert.equal(checkoutCoinDelta(15, 5, false), 10);
assert.equal(checkoutCoinDelta(5, 15, false), 0);
assert.equal(checkoutCoinDelta(15, 0, true), 0);
const { applyBagExtra, applyBagText, applyCustomBagColor, normalizeBagColor, canClaimDailyBonus, cleanPrintText, interstitialDue } =
  await import('../src/domain/customization.ts');
const wallet = { coins: 20, ownedExtras: [], bagDecoration: { text: '' } };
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
assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].filter(interstitialDue), [3, 6]);
const legacy = getCampaignOrder(36, 'generated_v1_36');
const larger = getCampaignOrder(36);
assert.equal(legacy.id, 'generated_v1_36');
assert.equal(larger.id, 'generated_v2_36');
assert.equal(larger.items.length, legacy.items.length + 9);
assert(prove(legacy, legacy.solutions[0]));
assert.equal(getCampaignOrderNumber(legacy.id), 36);
assert.equal(getCampaignOrderNumber(larger.id), 36);
assert.equal(applyCustomBagColor(wallet, '#nothex'), wallet);
assert.equal(normalizeBagColor(' 2cffee '), '#2CFFEE');
const custom = applyCustomBagColor(wallet, '2cffee');
assert.equal(custom.coins, 8);
assert.equal(custom.bagDecoration.customColor, '#2CFFEE');
assert.equal(applyCustomBagColor(custom, '#2CFFEE'), custom);
assert.equal(applyCustomBagColor(custom, '#000000'), custom);
const { repairOrderItems, snapAxis } = await import('../src/domain/packingState.ts');
const finalTutorial = getCampaignOrder(12);
const gelato = finalTutorial.items.find((item) => item.instanceId === 'o12_gelato');
assert(gelato);
const cold = { ...gelato, col: 0, row: 0, orientation: 'upright' };
const corrupt = { orderId: finalTutorial.id, activeBagId: 'cooler',
  scannedItemIds: [gelato.instanceId, gelato.instanceId],
  counterItemIds: [gelato.instanceId, gelato.instanceId],
  bags: [{ bagInstanceId: 'cooler', specId: 'insulated_bag', items: [cold, cold] }],
};
const recovered = repairOrderItems(finalTutorial, corrupt);
assert.equal(recovered.bags[0].items.length, 1);
assert.equal(recovered.counterItemIds.length, finalTutorial.items.length - 1);
assert(!recovered.counterItemIds.includes(gelato.instanceId));
assert.deepEqual(recovered.scannedItemIds, [gelato.instanceId]);
assert.equal(repairOrderItems(finalTutorial, recovered), recovered);
const duplicateOnTray = repairOrderItems(finalTutorial, { ...corrupt, bags: [{ ...corrupt.bags[0], items: [] }] });
assert.equal(duplicateOnTray.counterItemIds.filter((id) => id === gelato.instanceId).length, 1);
assert.equal(snapAxis(95, 100, 50, 4, 2), 0);
assert.equal(snapAxis(195, 100, 50, 4, 2), 1);
assert.equal(snapAxis(307, 100, 50, 4, 2), 2);
console.log('Validated 6,000 generated orders, 12 authored orders, and checkout scanning, billing, rewards, cosmetic purchases, and ad cadence.');
