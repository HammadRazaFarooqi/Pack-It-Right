import { BAG_CATALOG } from './catalog';
import type { OrderPackingState, OrderSpec } from './types';

const prices: Record<string, number> = {
  milk_carton: 349, egg_carton: 429, bread_loaf: 279, apples_bag: 399,
  cereal_box: 459, pasta_box: 199, soup_can: 159, juice_bottle: 329,
  watermelon_box: 649, cracker_box: 249, yogurt_pack: 379, olive_oil: 749,
  ice_cream: 499, frozen_peas: 289,
};

export const formatPrice = (cents: number) => `$${(cents / 100).toFixed(2)}`;
export const bagPrice = (id: string) => BAG_CATALOG[id].cost * 25;
export const groceryPrice = (id: string) => prices[id];

export const STYLE_PRICES = { classic_kraft: 0, bakery_stripe: 30, market_olive: 60 };

export function scannedItems(state: OrderPackingState): string[] {
  // Older saves had no scanner. Retain everything already packed.
  return state.scannedItemIds ?? state.bags.flatMap((bag) => bag.items.map((item) => item.instanceId));
}

export function scanNext(order: OrderSpec, state: OrderPackingState, instanceId: string) {
  const scanned = scannedItems(state);
  const next = order.items.find((item) => !scanned.includes(item.instanceId));
  if (next?.instanceId !== instanceId) return state;
  return { ...state, scannedItemIds: [...scanned, instanceId] };
}

export function getReceipt(order: OrderSpec, state: OrderPackingState) {
  const scanned = new Set(scannedItems(state));
  const items = order.items.filter((item) => scanned.has(item.instanceId));
  const bags = state.bags.filter((bag) => bag.items.length > 0);
  const subtotal = items.reduce((sum, item) => sum + groceryPrice(item.specId), 0);
  const fees = bags.reduce((sum, bag) => sum + bagPrice(bag.specId), 0);
  const target = Math.min(...order.solutions.map((solution) =>
    solution.bagSpecIds.reduce((sum, id) => sum + bagPrice(id), 0),
  ));
  return { items, bags, subtotal, fees, target, total: subtotal + fees,
    reward: fees <= target ? 15 : 5, ready: items.length === order.items.length };
}

export function checkoutCoinDelta(reward: number, previousReward: number, archived: boolean) {
  return archived ? 0 : Math.max(0, reward - previousReward);
}
