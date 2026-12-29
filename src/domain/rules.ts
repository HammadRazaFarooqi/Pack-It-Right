import { ITEMS } from './items';
import type { ItemId } from './items';
import type { Level } from './levels';

/** One packed item: its index in the order, the bag, and its bottom left cell. Row 0 is the floor. */
export interface Placed { i: number; bag: number; col: number; row: number; rot: boolean }

/** What would go wrong if the bags were lifted now. The lists hold item indexes, except heavy, which holds bags. */
export interface Check {
  crushed: number[]; soapy: number[]; heavy: number[];
  /** Frozen: touching something hot, or touching nothing cold. */
  hot: number[]; warm: number[];
  /** An egg without an empty cell above it. */
  stuck: number[];
  kg: number[]; wish: boolean; safe: boolean; ok: boolean;
}

export const size = (id: ItemId, rot: boolean) => rot ? { w: ITEMS[id].h, h: ITEMS[id].w } : { w: ITEMS[id].w, h: ITEMS[id].h };

// Items drop from above and rest on the highest thing under them. Returns the row, or -1 if it sticks out.
export function landing(level: Level, placed: Placed[], i: number, bag: number, col: number, rot: boolean): number {
  const s = size(level.items[i], rot);
  if (col < 0 || col + s.w > level.cols) return -1;
  let row = 0;
  for (const p of placed) {
    if (p.bag !== bag || p.i === i) continue;
    const q = size(level.items[p.i], p.rot);
    if (p.col < col + s.w && col < p.col + q.w) row = Math.max(row, p.row + q.h);
  }
  return row + s.h <= level.rows ? row : -1;
}
const rests = (level: Level, a: Placed, b: Placed) => { // a sits directly on b: how many columns touch
  const A = size(level.items[a.i], a.rot), B = size(level.items[b.i], b.rot);
  if (a.bag !== b.bag || a.row !== b.row + B.h) return 0;
  return Math.max(0, Math.min(a.col + A.w, b.col + B.w) - Math.max(a.col, b.col));
};
/** Nothing is standing on it, so it can be picked up. */
export const isFree = (level: Level, placed: Placed[], p: Placed) => !placed.some(o => o !== p && rests(level, o, p));

// Has the customer's own wish come true? True when they have none.
function wishMet(level: Level, placed: Placed[]): boolean {
  const w = level.wish; if (!w) return true;
  const box = (id: ItemId) => { const p = placed.find((q) => level.items[q.i] === id); return p && { ...p, ...size(id, p.rot) }; };
  if (w.top) {
    const t = box(w.top);
    return !!t && !placed.some(p => p.bag === t.bag && p.row > t.row && p.col < t.col + t.w && t.col < p.col + size(level.items[p.i], p.rot).w);
  }
  const [a, b] = w.beside.map(box); if (!a || !b || a.bag !== b.bag) return false;
  const x = Math.min(a.col + a.w, b.col + b.w) - Math.max(a.col, b.col), y = Math.min(a.row + a.h, b.row + b.h) - Math.max(a.row, b.row);
  return (x > 0 && y === 0) || (y > 0 && x === 0);
}
export function check(level: Level, placed: Placed[]): Check {
  const load: Record<number, number> = {}, crushed: number[] = [], soapy: number[] = [], kg: number[] = Array(level.bags || 1).fill(0);
  for (const p of placed) { load[p.i] = 0; kg[p.bag] += ITEMS[level.items[p.i]].kg; }
  for (const p of [...placed].sort((a, b) => b.row - a.row)) {
    const total = load[p.i] + Math.max(0, ITEMS[level.items[p.i]].kg);
    const under = placed.map((o) => [o, rests(level, p, o)] as const).filter((x) => x[1]);
    const cols = p.row === 0 ? size(level.items[p.i], p.rot).w : under.reduce((n, x) => n + x[1], 0);
    for (const [o, n] of under) load[o.i] += total * n / cols;
  }
  const boxes = placed.map(p => ({ ...p, ...size(level.items[p.i], p.rot), it: ITEMS[level.items[p.i]] }));
  type Box = (typeof boxes)[number];
  const touch = (a: Box, b: Box) => {
    if (a.bag !== b.bag) return false;
    const x = Math.min(a.col + a.w, b.col + b.w) - Math.max(a.col, b.col), y = Math.min(a.row + a.h, b.row + b.h) - Math.max(a.row, b.row);
    return (x > 0 && y === 0) || (y > 0 && x === 0);
  };
  const hot: number[] = [], warm: number[] = [], stuck: number[] = [];
  for (const a of boxes) {
    if (load[a.i] > a.it.holds + 1e-6 && !a.it.grows) crushed.push(a.i);
    if (level.items[a.i] === 'soap') for (const b of boxes) if (b.it.food && touch(a, b)) soapy.push(b.i);
    if (a.it.frozen) {
      if (boxes.some(b => b.it.hot && touch(a, b))) hot.push(a.i);
      else if (!boxes.some(b => b.it.cold && touch(a, b))) warm.push(a.i);
    }
    if (a.it.grows && (a.row + 1 >= level.rows || boxes.some(b => b.bag === a.bag && a.col >= b.col && a.col < b.col + b.w && a.row + 1 >= b.row && a.row + 1 < b.row + b.h))) stuck.push(a.i);
  }
  const limit = level.limit ?? Infinity, heavy = kg.flatMap((k, b) => k > limit ? [b] : []);
  const safe = !crushed.length && !soapy.length && !heavy.length && !hot.length && !stuck.length, wish = wishMet(level, placed);
  return { crushed, soapy: [...new Set(soapy)], heavy, hot, warm, stuck, kg, wish, safe, ok: safe && wish && !warm.length };
}
// Finds the remaining drops that finish the level safely, or null.
export function solve(level: Level, start: Placed[], cap = 400000): Placed[] | null {
  const seen = new Set<string>(), packs = level.items.filter(id => ITEMS[id].cold).length; let nodes = 0;
  const go = (placed: Placed[]): Placed[] | null => {
    if (placed.length === level.items.length) return check(level, placed).ok ? [] : null;
    const key = placed.map(p => level.items[p.i] + p.bag + p.col + p.row + (p.rot ? 1 : 0)).sort().join();
    if (seen.has(key) || ++nodes > cap) return null;
    seen.add(key);
    const tried = new Set<ItemId>();
    for (let i = 0; i < level.items.length; i++) {
      const id = level.items[i];
      if (placed.some(p => p.i === i) || tried.has(id)) continue;
      tried.add(id);
      for (const rot of ITEMS[id].turns ? [false, true] : [false])
        for (let bag = 0; bag < (level.bags || 1); bag++)
          for (let col = 0; col < level.cols; col++) {
            const row = landing(level, placed, i, bag, col, rot);
            if (row < 0) continue;
            const p: Placed = { i, bag, col, row, rot }, next = [...placed, p], c = check(level, next);
            if (c.crushed.length || c.soapy.length || c.hot.length || c.stuck.length || (c.warm.length && next.filter(q => ITEMS[level.items[q.i]].cold).length === packs) || (level.wish?.top && !c.wish && next.some(q => level.items[q.i] === level.wish?.top))) continue;
            const rest = go(next);
            if (rest) return [p, ...rest];
          }
    }
    return null;
  };
  return go(start);
}

/** The next drop to suggest, or undefined when the bag has to be changed first. */
export function hintFor(level: Level, answer: number[][], placed: Placed[]): Placed | undefined {
  const { rest, wrong } = compare(level, answer, placed);
  if (wrong.length) return solve(level, placed, HINT_CAP)?.[0];
  const next = rest[0];
  if (!next) return undefined;
  return { ...next, i: level.items.findIndex((id, i) => id === level.items[next.i] && !placed.some((p) => p.i === i)) };
}

/** The item to take out of a bag that can no longer be finished: the only one in the way, or else one the known answer has elsewhere. */
export function takeOut(level: Level, answer: number[][], placed: Placed[]): Placed | undefined {
  const free = placed.filter((p) => isFree(level, placed, p)), { wrong } = compare(level, answer, placed);
  const under = (p: Placed): boolean => wrong.includes(p) || placed.some((o) => o !== p && rests(level, p, o) > 0 && under(o));
  const order = [...free.filter(under), ...free.filter((p) => !under(p))];
  return order.find((p) => solve(level, placed.filter((o) => o !== p), HINT_CAP / 4)) ?? order[0];
}

// Keeps the search short enough for a slow phone.
const HINT_CAP = 400;

/** The part of the known answer still to do, and the packed items it has somewhere else. */
function compare(level: Level, answer: number[][], placed: Placed[]) {
  const rest: Placed[] = answer.map(([i, bag, col, row, rot]) => ({ i, bag, col, row, rot: !!rot }));
  const wrong = placed.filter((p) => {
    const k = rest.findIndex((r) => level.items[r.i] === level.items[p.i]
      && r.bag === p.bag && r.col === p.col && r.row === p.row && r.rot === p.rot);
    if (k >= 0) rest.splice(k, 1);
    return k < 0;
  });
  return { rest, wrong };
}
