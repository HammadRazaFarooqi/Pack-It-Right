import type { OrderPackingState, OrderSpec } from './types';

export function repairOrderItems(order: OrderSpec, state: OrderPackingState): OrderPackingState {
  const expected = new Map(order.items.map((item) => [item.instanceId, item.specId]));
  const packed = new Set<string>();
  let changed = false;
  const bags = state.bags.map((bag) => {
    const items = bag.items.filter((item) => {
      if (expected.get(item.instanceId) !== item.specId || packed.has(item.instanceId)) return false;
      packed.add(item.instanceId);
      return true;
    });
    if (items.length === bag.items.length) return bag;
    changed = true;
    return { ...bag, items };
  });

  const counter = new Set(state.counterItemIds.filter((id) => expected.has(id) && !packed.has(id)));
  for (const id of expected.keys()) if (!packed.has(id)) counter.add(id);
  const scanned = state.scannedItemIds && new Set([
    ...state.scannedItemIds.filter((id) => expected.has(id)), ...packed,
  ]);
  const counterIds = [...counter];
  const sameCounter = counter.size === state.counterItemIds.length
    && state.counterItemIds.every((id, index) => id === counterIds[index]);
  const scannedIds = scanned && [...scanned];
  const sameScans = !scannedIds || scannedIds.length === state.scannedItemIds?.length
    && state.scannedItemIds.every((id, index) => id === scannedIds[index]);
  if (!changed && sameCounter && sameScans) return state;

  return { ...state, bags, counterItemIds: counterIds, scannedItemIds: scannedIds };
}

export function snapAxis(pointer: number, start: number, cell: number, cells: number, itemCells: number) {
  return Math.max(0, Math.min(cells - itemCells,
    Math.round((pointer - start) / cell - itemCells / 2)));
}
