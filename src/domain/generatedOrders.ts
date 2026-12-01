import { BAG_CATALOG, GROCERY_CATALOG } from './catalog';
import { CAMPAIGN_ORDERS } from './levels';
import type { AuthoredPlacement, BagInstance, OrderSpec, PlacedItem } from './types';
import { getFootprint, validateBag } from './validator';

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

// Keep this algorithm and its catalog inputs stable for saved v1 orders.
function generateOrder(number: number): OrderSpec {
  let seed = (number ^ Math.imul(Math.floor(number / 4294967296), 0x9e3779b9)
    ^ 0x6bdc521e) >>> 0;
  seed = Math.imul(seed ^ (seed >>> 16), 0x21f0aaad);
  seed = Math.imul(seed ^ (seed >>> 15), 0x735a2d97);
  seed ^= seed >>> 15;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const depth = number - CAMPAIGN_ORDERS.length;
  const chilled = random() < 0.4;
  const paper = random() < 0.5 ? 'kraft_standard' : 'kraft_generous';
  const mixed = depth >= 4 && random() < 0.58;
  const bagSpecIds = mixed ? [paper, chilled ? 'insulated_bag' : 'kraft_small']
    : [chilled ? 'insulated_bag' : paper];
  const id = `generated_v1_${number}`;
  const placements: AuthoredPlacement[] = [];
  const items: OrderSpec['items'] = [];
  const usedGroceries = new Set<string>();

  bagSpecIds.forEach((specId, bagIndex) => {
    const spec = BAG_CATALOG[specId];
    const bag: BagInstance = { bagInstanceId: `proof_${bagIndex}`, specId, items: [] };
    const bagStart = items.length;
    const groceries = shuffle(Object.values(GROCERY_CATALOG), random);
    const target = Math.min(7, 4 + Math.floor(depth / 5)) - (mixed ? 1 : 0);

    const pack = (grocery: typeof groceries[number]) => {
      const instanceId = `${id}_${items.length}`;
      const candidates: PlacedItem[] = [];
      for (const orientation of grocery.allowedOrientations) {
        const footprint = getFootprint(grocery.id, orientation);
        for (let row = 0; row <= spec.height - footprint.height; row++) {
          for (let col = 0; col <= spec.width - footprint.width; col++) {
            candidates.push({ instanceId, specId: grocery.id, orientation, col, row });
          }
        }
      }
      const fitting = shuffle(candidates, random).find((candidate) =>
        validateBag({ ...bag, items: [...bag.items, candidate] }).isValid,
      );
      if (fitting) {
        bag.items.push(fitting);
        items.push({ instanceId, specId: grocery.id });
        placements.push({
          specId: fitting.specId, bagIndex, col: fitting.col,
          row: fitting.row, orientation: fitting.orientation,
        });
        usedGroceries.add(grocery.id);
      }
    };

    if (spec.bagType === 'insulated') {
      const coldItem = groceries.find((grocery) => grocery.requiresInsulated);
      if (coldItem) pack(coldItem);
    }
    for (const grocery of groceries) {
      if (bag.items.length >= target) break;
      if (usedGroceries.has(grocery.id) || grocery.requiresInsulated) continue;
      if (bag.items.length < 3 && grocery.weight > 2) continue;
      pack(grocery);
    }
    for (const grocery of groceries) {
      if (bag.items.length >= target) break;
      if (usedGroceries.has(grocery.id) || grocery.requiresInsulated) continue;
      pack(grocery);
    }

    if (bag.items.length < 3) {
      for (const item of bag.items) usedGroceries.delete(item.specId);
      items.length = bagStart;
      placements.length = bagStart;
      bag.items = [];
      // Three cans fit any paper bag. In a cooler, reserve two columns for frozen peas.
      const fallback = spec.bagType === 'insulated'
        ? ['frozen_peas', 'soup_can', 'soup_can']
        : ['soup_can', 'soup_can', 'soup_can'];
      for (const [col, groceryId] of fallback.entries()) {
        const instanceId = `${id}_${items.length}`;
        items.push({ instanceId, specId: groceryId });
        placements.push({ specId: groceryId, bagIndex, col, row: 0, orientation: 'upright' });
        usedGroceries.add(groceryId);
      }
    }
  });

  const scoringMode = mixed ? 'points' : 'bags';
  const targetValue = mixed ? bagSpecIds.reduce((sum, id) => sum + BAG_CATALOG[id].cost, 0) : 1;
  return {
    id,
    number,
    title: mixed ? 'Split Checkout' : chilled ? 'Chilled Groceries' : 'Market Basket',
    subtitle: chilled ? 'Keep frozen groceries in a cooler bag.' : 'Stack groceries safely and mind the weight limit.',
    masteryLabel: mixed ? `Finish with ${targetValue} bag points or fewer` : 'Finish safely with 1 bag',
    allowedBagSpecIds: bagSpecIds,
    initialBagSpecId: bagSpecIds[0],
    maxBagsAllowed: bagSpecIds.length + 1,
    scoringMode,
    targetValue,
    items: shuffle(items, random),
    solutions: [{ name: 'Packing guide', bagSpecIds, placements }],
  };
}

// Stock larger orders in independently validated batches. Keep v1 available for in-progress saves.
function expandOrder(base: OrderSpec): OrderSpec {
  const extraBags = Math.min(3, Math.floor((base.number - CAMPAIGN_ORDERS.length) / 8));
  if (!extraBags) return base;

  const id = `generated_v2_${base.number}`;
  const guide = base.solutions[0];
  const bagSpecIds = [...guide.bagSpecIds];
  const placements = [...guide.placements];
  const items = base.items.map((item) => ({ ...item, instanceId: item.instanceId.replace(base.id, id) }));
  const layouts = [
    ['milk_carton', 'pasta_box', 'egg_carton'],
    ['juice_bottle', 'apples_bag', 'bread_loaf'],
    ['soup_can', 'cereal_box', 'cracker_box'],
    ['olive_oil', 'pasta_box', 'yogurt_pack'],
  ];
  for (let index = 0; index < extraBags; index++) {
    const bagIndex = bagSpecIds.length;
    bagSpecIds.push('kraft_standard');
    const batch = layouts[(base.number + index) % layouts.length];
    batch.forEach((specId, column) => {
      items.push({ instanceId: `${id}_extra_${index}_${column}`, specId });
      placements.push({
        specId, bagIndex, col: column === 0 ? 0 : 1,
        row: column === 2 ? 1 : 0,
        orientation: column === 1 && specId === 'cereal_box' ? 'rotated' : 'upright',
      });
    });
  }
  const allowedBagSpecIds = [...new Set([...base.allowedBagSpecIds, 'kraft_standard'])];
  const targetValue = bagSpecIds.reduce((total, specId) => total + BAG_CATALOG[specId].cost, 0);
  return {
    ...base, id, title: extraBags >= 2 ? 'Big Market Haul' : 'Stock-Up Checkout',
    subtitle: base.subtitle, masteryLabel: `Finish with ${targetValue} bag points or fewer`,
    scoringMode: 'points', targetValue, items, allowedBagSpecIds,
    maxBagsAllowed: bagSpecIds.length + 1,
    solutions: [{ name: 'Packing guide', bagSpecIds, placements }],
  };
}

export function getCampaignOrder(number: number, savedId?: string): OrderSpec {
  const authored = CAMPAIGN_ORDERS[number - 1];
  if (authored) return authored;
  const base = generateOrder(number);
  return savedId === base.id ? base : expandOrder(base);
}

export function getCampaignOrderNumber(id: string): number | null {
  const authored = CAMPAIGN_ORDERS.find((order) => order.id === id);
  if (authored) return authored.number;
  const match = /^generated_v[12]_([1-9]\d*)$/.exec(id);
  const number = Number(match?.[1]);
  return Number.isSafeInteger(number) && number > CAMPAIGN_ORDERS.length ? number : null;
}
