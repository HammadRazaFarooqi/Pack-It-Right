import { getBagSpec, getGrocerySpec } from './catalog';
import { Fraction } from './types';
import type {
  BagInstance,
  BagValidationResult,
  Footprint,
  ItemValidationStatus,
  OrderPackingState,
  OrderSpec,
  OrderValidationResult,
  Orientation,
  PlacedItem,
  PlacementPreviewResult,
  ValidationIssue,
} from './types';

export function getFootprint(specId: string, orientation: Orientation): Footprint {
  const spec = getGrocerySpec(specId);
  if (orientation === 'rotated' && spec.footprints.rotated) {
    return spec.footprints.rotated;
  }
  return spec.footprints.upright;
}

export function getOccupiedCells(
  item: Pick<PlacedItem, 'specId' | 'col' | 'row' | 'orientation'>,
): Array<{ col: number; row: number }> {
  const fp = getFootprint(item.specId, item.orientation);
  const cells: Array<{ col: number; row: number }> = [];
  for (let dc = 0; dc < fp.width; dc++) {
    for (let dr = 0; dr < fp.height; dr++) {
      cells.push({ col: item.col + dc, row: item.row + dr });
    }
  }
  return cells;
}

export function getBaseContactOffsets(specId: string, orientation: Orientation): number[] {
  const fp = getFootprint(specId, orientation);
  if (fp.baseContactOffsets && fp.baseContactOffsets.length > 0) {
    return fp.baseContactOffsets;
  }
  return Array.from({ length: fp.width }, (_, i) => i);
}

/**
 * Checks whether dragging/placing an item at (col, row, orientation) into `bag`
 * hits an immediate placement blocker (out of bounds, overlap, forbidden orientation)
 * or produces fixable arrangement warnings (unsupported, unbalanced, overloaded, bag overweight, insulated).
 */
export function checkPlacement(
  bag: BagInstance,
  candidate: PlacedItem,
): PlacementPreviewResult {
  const bagSpec = getBagSpec(bag.specId);
  const itemSpec = getGrocerySpec(candidate.specId);
  const occupiedCells = getOccupiedCells(candidate);

  // 1. Forbidden orientation
  if (!itemSpec.allowedOrientations.includes(candidate.orientation)) {
    return {
      canCommit: false,
      wouldHaveArrangementIssue: true,
      immediateBlocker: {
        kind: 'forbidden_orientation',
        severity: 'blocker',
        message: `Keep ${itemSpec.name} upright.`,
        bagInstanceId: bag.bagInstanceId,
        itemInstanceId: candidate.instanceId,
        affectedCells: occupiedCells,
      },
      arrangementWarnings: [],
      occupiedCells,
    };
  }

  // 2. Bounds check
  for (const cell of occupiedCells) {
    if (
      cell.col < 0 ||
      cell.col >= bagSpec.width ||
      cell.row < 0 ||
      cell.row >= bagSpec.height
    ) {
      return {
        canCommit: false,
        wouldHaveArrangementIssue: true,
        immediateBlocker: {
          kind: 'out_of_bounds',
          severity: 'blocker',
          message: `Doesn't fit inside ${bagSpec.shortName}.`,
          bagInstanceId: bag.bagInstanceId,
          itemInstanceId: candidate.instanceId,
          affectedCells: occupiedCells,
        },
        arrangementWarnings: [],
        occupiedCells,
      };
    }
  }

  // 3. Overlap check against all OTHER items currently in bag
  const otherItems = bag.items.filter((i) => i.instanceId !== candidate.instanceId);
  const occupiedMap = new Map<string, PlacedItem>();
  for (const other of otherItems) {
    for (const c of getOccupiedCells(other)) {
      occupiedMap.set(`${c.col},${c.row}`, other);
    }
  }

  for (const cell of occupiedCells) {
    const existing = occupiedMap.get(`${cell.col},${cell.row}`);
    if (existing) {
      return {
        canCommit: false,
        wouldHaveArrangementIssue: true,
        immediateBlocker: {
          kind: 'overlap',
          severity: 'blocker',
          message: `Space is taken by ${getGrocerySpec(existing.specId).shortName}.`,
          bagInstanceId: bag.bagInstanceId,
          itemInstanceId: candidate.instanceId,
          affectedCells: [cell],
        },
        arrangementWarnings: [],
        occupiedCells,
      };
    }
  }

  // 4. Hypothetically place and run shared bag validator to detect arrangement issues
  const simulatedBag: BagInstance = {
    ...bag,
    items: [...otherItems, candidate],
  };
  const bagValidation = validateBag(simulatedBag);
  const itemStatus = bagValidation.itemStatuses[candidate.instanceId];
  const warnings: ValidationIssue[] = [...(itemStatus?.issues ?? [])];

  // Also detect if placing this item overloaded an item beneath it or pushed bag overweight!
  for (const other of otherItems) {
    const status = bagValidation.itemStatuses[other.instanceId];
    if (status && status.overloaded) {
      warnings.push(...status.issues.filter((iss) => iss.kind === 'overloaded'));
    }
  }
  if (bagValidation.overweight) {
    warnings.push(...bagValidation.issues.filter((iss) => iss.kind === 'bag_overweight'));
  }

  // Deduplicate warnings by message
  const seen = new Set<string>();
  const uniqueWarnings = warnings.filter((w) => {
    if (seen.has(w.message)) return false;
    seen.add(w.message);
    return true;
  });

  return {
    canCommit: true,
    wouldHaveArrangementIssue: uniqueWarnings.length > 0,
    immediateBlocker: null,
    arrangementWarnings: uniqueWarnings,
    occupiedCells,
  };
}

/**
 * Shared deterministic validator for a single bag.
 * Validates fit, orientation, support (both halves + >= half rounded up),
 * top-down recursive load DAG via exact Fraction arithmetic, capacity, and insulation.
 */
export function validateBag(bag: BagInstance): BagValidationResult {
  const bagSpec = getBagSpec(bag.specId);
  const issues: ValidationIssue[] = [];
  const itemStatuses: Record<string, ItemValidationStatus> = {};

  if (bag.items.length === 0) {
    return {
      bagInstanceId: bag.bagInstanceId,
      spec: bagSpec,
      totalWeight: 0,
      isEmpty: true,
      overweight: false,
      isValid: true,
      itemStatuses,
      issues,
    };
  }

  // Build cell occupancy lookup
  const cellToItem = new Map<string, PlacedItem>();
  let totalWeight = 0;

  for (const item of bag.items) {
    const spec = getGrocerySpec(item.specId);
    totalWeight += spec.weight;
    itemStatuses[item.instanceId] = {
      itemInstanceId: item.instanceId,
      supported: true,
      balanced: true,
      loadOnTop: Fraction.zero(),
      overloaded: false,
      needsInsulated: false,
      issues: [],
    };

    // Fit & orientation check (defensive against invalid persisted state)
    if (!spec.allowedOrientations.includes(item.orientation)) {
      const iss: ValidationIssue = {
        kind: 'forbidden_orientation',
        severity: 'blocker',
        message: `Keep ${spec.name} upright.`,
        bagInstanceId: bag.bagInstanceId,
        itemInstanceId: item.instanceId,
      };
      issues.push(iss);
      itemStatuses[item.instanceId].issues.push(iss);
    }

    for (const cell of getOccupiedCells(item)) {
      if (
        cell.col < 0 ||
        cell.col >= bagSpec.width ||
        cell.row < 0 ||
        cell.row >= bagSpec.height
      ) {
        const iss: ValidationIssue = {
          kind: 'out_of_bounds',
          severity: 'blocker',
          message: `${spec.shortName} is outside the bag.`,
          bagInstanceId: bag.bagInstanceId,
          itemInstanceId: item.instanceId,
          affectedCells: [cell],
        };
        issues.push(iss);
        itemStatuses[item.instanceId].issues.push(iss);
      }
      const key = `${cell.col},${cell.row}`;
      if (cellToItem.has(key)) {
        const iss: ValidationIssue = {
          kind: 'overlap',
          severity: 'blocker',
          message: `${spec.shortName} overlaps another item.`,
          bagInstanceId: bag.bagInstanceId,
          itemInstanceId: item.instanceId,
          affectedCells: [cell],
        };
        issues.push(iss);
        itemStatuses[item.instanceId].issues.push(iss);
      } else {
        cellToItem.set(key, item);
      }
    }

    // Special bag type rule (Insulated)
    if (spec.requiresInsulated && bagSpec.bagType !== 'insulated') {
      itemStatuses[item.instanceId].needsInsulated = true;
      const iss: ValidationIssue = {
        kind: 'needs_insulated',
        severity: 'issue',
        message: `Keep ${spec.shortName} in an Insulated Bag.`,
        bagInstanceId: bag.bagInstanceId,
        itemInstanceId: item.instanceId,
      };
      issues.push(iss);
      itemStatuses[item.instanceId].issues.push(iss);
    }
  }

  // Bag weight capacity check
  const overweight = totalWeight > bagSpec.maxWeight;
  if (overweight) {
    issues.push({
      kind: 'bag_overweight',
      severity: 'issue',
      message: `${bagSpec.shortName} is over ${bagSpec.maxWeight} lb (${totalWeight} lb).`,
      bagInstanceId: bag.bagInstanceId,
    });
  }

  // Support relationship graph + exact top-down load propagation
  // Sort items descending by row so every item above is processed before items below it.
  const sortedTopDown = [...bag.items].sort((a, b) => b.row - a.row);

  // Track which items directly rest on each supporter (for friendly overload messages)
  const directSupportersOf = new Map<string, Map<string, number>>(); // item -> (supporterId -> cellCount)
  const directDependentsOf = new Map<string, PlacedItem[]>(); // supporterId -> items resting on it

  for (const item of sortedTopDown) {
    const spec = getGrocerySpec(item.specId);
    const status = itemStatuses[item.instanceId];
    const baseOffsets = getBaseContactOffsets(item.specId, item.orientation);

    if (item.row === 0) {
      status.supported = true;
      status.balanced = true;
    } else {
      const supportedOffsets: number[] = [];
      const supporterCounts = new Map<string, number>();

      for (const dx of baseOffsets) {
        const below = cellToItem.get(`${item.col + dx},${item.row - 1}`);
        if (below && below.instanceId !== item.instanceId) {
          supportedOffsets.push(dx);
          supporterCounts.set(below.instanceId, (supporterCounts.get(below.instanceId) ?? 0) + 1);
        }
      }

      directSupportersOf.set(item.instanceId, supporterCounts);
      for (const supId of supporterCounts.keys()) {
        const list = directDependentsOf.get(supId) ?? [];
        list.push(item);
        directDependentsOf.set(supId, list);
      }

      const requiredMin = Math.ceil(baseOffsets.length / 2);
      if (supportedOffsets.length < requiredMin) {
        status.supported = false;
        status.balanced = false;
        const iss: ValidationIssue = {
          kind: 'unsupported',
          severity: 'issue',
          message:
            supportedOffsets.length === 0
              ? `Place ${spec.shortName} on the bag floor or a sturdy item.`
              : `Support ${spec.shortName} from below.`,
          bagInstanceId: bag.bagInstanceId,
          itemInstanceId: item.instanceId,
        };
        issues.push(iss);
        status.issues.push(iss);
      } else if (baseOffsets.length >= 2) {
        // Require at least one supported cell in each half of a multi-cell base
        const minOffset = baseOffsets[0];
        const maxOffset = baseOffsets[baseOffsets.length - 1];
        const span = maxOffset - minOffset + 1;
        const leftLimit = minOffset + Math.floor(span / 2);
        const rightStart = minOffset + Math.ceil(span / 2);

        const hasLeft = supportedOffsets.some((o) => o < leftLimit);
        const hasRight = supportedOffsets.some((o) => o >= rightStart);

        if (!hasLeft || !hasRight) {
          status.balanced = false;
          const iss: ValidationIssue = {
            kind: 'unbalanced',
            severity: 'issue',
            message: `Support both sides of ${spec.shortName}.`,
            bagInstanceId: bag.bagInstanceId,
            itemInstanceId: item.instanceId,
          };
          issues.push(iss);
          status.issues.push(iss);
        }
      }

      // Distribute downward load (item's own weight + accumulated loadOnTop) across supported contact cells
      if (supportedOffsets.length > 0) {
        const totalDownward = new Fraction(spec.weight, 1).add(status.loadOnTop);
        const perContactCell = totalDownward.divInt(supportedOffsets.length);

        for (const [supId, cellCount] of supporterCounts.entries()) {
          const share = new Fraction(perContactCell.num * cellCount, perContactCell.den);
          const supStatus = itemStatuses[supId];
          if (supStatus) {
            supStatus.loadOnTop = supStatus.loadOnTop.add(share);
          }
        }
      }
    }

    // Check this item's own maxCarryLoad after all items above it have pushed their load down!
    if (status.loadOnTop.gtInt(spec.maxCarryLoad)) {
      status.overloaded = true;
      const dependents = directDependentsOf.get(item.instanceId) ?? [];
      const topItemName =
        dependents.length === 1
          ? getGrocerySpec(dependents[0].specId).shortName
          : 'that weight';
      const msg =
        spec.maxCarryLoad === 0
          ? `${spec.shortName} can't carry ${topItemName}.`
          : `${spec.shortName} holds max ${spec.maxCarryLoad} lb (${status.loadOnTop.format()} lb on top).`;
      const iss: ValidationIssue = {
        kind: 'overloaded',
        severity: 'issue',
        message: msg,
        bagInstanceId: bag.bagInstanceId,
        itemInstanceId: item.instanceId,
      };
      issues.push(iss);
      status.issues.push(iss);
    }
  }

  return {
    bagInstanceId: bag.bagInstanceId,
    spec: bagSpec,
    totalWeight,
    isEmpty: false,
    overweight,
    isValid: issues.length === 0,
    itemStatuses,
    issues,
  };
}

/**
 * Validates the entire order state (counter + all bags).
 * Empty bags never count toward nonEmptyBagCount or totalBagPoints.
 */
export function validateOrder(
  order: OrderSpec,
  state: OrderPackingState,
): OrderValidationResult {
  const bagResults: Record<string, BagValidationResult> = {};
  const allIssues: ValidationIssue[] = [];

  let nonEmptyBagCount = 0;
  let totalBagPoints = 0;

  // Verify item conservation: every order item exists exactly once across counter or bags
  const expected = new Map(order.items.map((item) => [item.instanceId, item.specId]));
  const seenIds = new Set<string>();
  let itemMismatch = false;
  for (const id of state.counterItemIds) {
    if (seenIds.has(id) || !expected.has(id)) itemMismatch = true;
    seenIds.add(id);
  }
  for (const bag of state.bags) {
    for (const item of bag.items) {
      if (seenIds.has(item.instanceId) || expected.get(item.instanceId) !== item.specId) itemMismatch = true;
      seenIds.add(item.instanceId);
    }
  }
  if (itemMismatch || seenIds.size !== expected.size) {
    allIssues.push({ kind: 'items_remaining', severity: 'blocker', message: 'Some order items need to be restored to the tray.' });
  }

  for (const bag of state.bags) {
    const res = validateBag(bag);
    bagResults[bag.bagInstanceId] = res;
    if (!res.isEmpty) {
      nonEmptyBagCount += 1;
      totalBagPoints += res.spec.cost;
    }
    allIssues.push(...res.issues);
  }

  const counterRemaining = state.counterItemIds.length;
  if (counterRemaining > 0) {
    allIssues.push({
      kind: 'items_remaining',
      severity: 'issue',
      message:
        counterRemaining === 1
          ? '1 item is still on the counter.'
          : `${counterRemaining} items are still on the counter.`,
    });
  }

  const allBagsValid = Object.values(bagResults).every((b) => b.isValid);
  const allItemsAccounted = !itemMismatch && seenIds.size === expected.size;
  const isSafe = counterRemaining === 0 && allItemsAccounted && allBagsValid && nonEmptyBagCount > 0;

  const primaryBlockingMessage =
    allIssues.length > 0 ? allIssues[0].message : null;

  return {
    canSubmit: isSafe,
    isSafe,
    nonEmptyBagCount,
    totalBagPoints,
    counterRemaining,
    bagResults,
    issues: allIssues,
    primaryBlockingMessage,
  };
}

export function isMasteryAchieved(order: OrderSpec, validation: OrderValidationResult): boolean {
  if (!validation.isSafe) return false;
  if (order.scoringMode === 'bags') {
    return validation.nonEmptyBagCount <= order.targetValue;
  }
  return validation.totalBagPoints <= order.targetValue;
}

export function buildImprovementHint(order: OrderSpec, validation: OrderValidationResult): string {
  if (!validation.isSafe) {
    return validation.primaryBlockingMessage ?? 'Adjust items until every bag is safe.';
  }
  if (isMasteryAchieved(order, validation)) {
    return order.scoringMode === 'bags'
      ? `Smart pack! Packed safely in ${validation.nonEmptyBagCount} ${validation.nonEmptyBagCount === 1 ? 'bag' : 'bags'}.`
      : `Smart pack! Cleared in ${validation.totalBagPoints} bag points.`;
  }
  if (order.scoringMode === 'bags') {
    return `Safe pack. Can you fit it all in ${order.targetValue} ${order.targetValue === 1 ? 'bag' : 'bags'}?`;
  }
  return `Safe pack (${validation.totalBagPoints} pts). Can you hit ${order.targetValue} bag points?`;
}
