import type { BagDecoration, BagExtraId, CosmeticBagTheme } from './customization';
import { getOrder } from './endless';
import { PER_SHOP } from './levels';
import type { ItemId } from './items';
import { landing } from './rules';
import type { Placed } from './rules';

export interface SettingsState {
  effectsEnabled: boolean;
  musicEnabled: boolean;
  hapticsEnabled: boolean;
  reducedMotion: boolean;
  tapToPlace: boolean;
}

export interface PlayerProgress {
  coins: number;
  /** Best stars per order, 1 to 3. The first entry is order 1. */
  stars: number[];
  /** Orders won for the first time. Every third one may show an interstitial. */
  completedCheckouts: number;
  dailyBonusDay: string;
  ownedExtras: BagExtraId[];
  bagDecoration: BagDecoration;
  storeName: string;
  unlockedThemes: CosmeticBagTheme[];
  activeTheme: CosmeticBagTheme;
  settings: SettingsState;
}

/** An order left half packed. */
export interface OrderSave {
  number: number;
  items: ItemId[];
  placed: Placed[];
  rot: Record<number, boolean>;
  used: number;
  fails: number;
  hints: number;
}

export const HINTS_PER_ORDER = 3;
export const COINS_PER_STAR = 15;

export const DEFAULT_PROGRESS: PlayerProgress = {
  coins: 0,
  stars: [],
  completedCheckouts: 0,
  dailyBonusDay: '',
  ownedExtras: [],
  bagDecoration: { text: '' },
  storeName: '',
  unlockedThemes: ['classic_kraft'],
  activeTheme: 'classic_kraft',
  settings: { effectsEnabled: true, musicEnabled: false, hapticsEnabled: true, reducedMotion: false, tapToPlace: false },
};

/** Reads saved progress. A save from 1.0.0 has no stars: it keeps its coins, styles and settings. */
export function parseProgress(raw: string | null): PlayerProgress {
  const fresh = (): PlayerProgress => JSON.parse(JSON.stringify(DEFAULT_PROGRESS));
  try {
    const saved = raw ? JSON.parse(raw) as Partial<PlayerProgress> | null : null;
    if (!saved || typeof saved !== 'object') return fresh();
    const base = fresh();
    const hasStars = Array.isArray(saved.stars);
    const { settings } = saved;
    return {
      coins: saved.coins ?? 0,
      stars: hasStars ? saved.stars!.map((stars) => Math.min(3, Math.max(0, Number(stars) || 0))) : [],
      completedCheckouts: hasStars ? saved.completedCheckouts ?? 0 : 0,
      dailyBonusDay: saved.dailyBonusDay ?? '',
      ownedExtras: saved.ownedExtras ?? [],
      bagDecoration: { ...base.bagDecoration, ...saved.bagDecoration },
      storeName: saved.storeName ?? '',
      unlockedThemes: saved.unlockedThemes?.length ? saved.unlockedThemes : base.unlockedThemes,
      activeTheme: saved.activeTheme ?? base.activeTheme,
      settings: {
        effectsEnabled: settings?.effectsEnabled ?? true,
        musicEnabled: settings?.musicEnabled ?? false,
        hapticsEnabled: settings?.hapticsEnabled ?? true,
        reducedMotion: settings?.reducedMotion ?? false,
        tapToPlace: settings?.tapToPlace ?? false,
      },
    };
  } catch {
    return fresh();
  }
}

/** Three stars for a first-try lift, one fewer for each failed lift, never below one. Only new stars pay. */
export function applyWin(current: PlayerProgress, number: number, fails: number) {
  const earned = Math.max(1, 3 - fails), best = current.stars[number - 1] ?? 0;
  const gain = Math.max(0, earned - best) * COINS_PER_STAR;
  const stars = Array.from({ length: Math.max(current.stars.length, number) }, (_, i) => current.stars[i] ?? 0);
  stars[number - 1] = Math.max(best, earned);
  const progress: PlayerProgress = {
    ...current, stars, coins: current.coins + gain, completedCheckouts: current.completedCheckouts + Number(best === 0),
  };
  return { progress, earned, gain };
}

/** The first order without a star. It may still be waiting for stars: see starsMissing. */
export function nextOrderNumber(stars: number[]): number {
  const gap = stars.findIndex((value) => !value);
  return (gap < 0 ? stars.length : gap) + 1;
}

/** Orders shown at a time. The next set appears once this one is complete. */
export const ORDER_SET = 60;
/** Each group of fifteen orders asks for this many more stars than the one before. Fifteen orders hold 45, so 7 may be missed. */
export const STARS_PER_GROUP = 38;

export const totalStars = (stars: number[]) => stars.reduce((sum, value) => sum + value, 0);
export const starsNeeded = (number: number) => Math.floor((number - 1) / PER_SHOP) * STARS_PER_GROUP;

/** Stars still missing before the next order opens. */
export const starsMissing = (stars: number[]) => Math.max(0, starsNeeded(nextOrderNumber(stars)) - totalStars(stars));

export function isOpen(stars: number[], number: number): boolean {
  return !!stars[number - 1] || (number === nextOrderNumber(stars) && !starsMissing(stars));
}

/** The order to play next. When stars are missing, one that still has some to give, looking onward from the last one played. */
export function orderToPlay(stars: number[], after = 0): number {
  const next = nextOrderNumber(stars);
  if (!starsMissing(stars)) return next;
  const improvable = stars.flatMap((value, i) => value > 0 && value < 3 ? [i + 1] : []);
  return improvable.find((number) => number > after) ?? improvable[0] ?? next;
}

/** The last order on show: 60, then 120 once the first 60 are complete, and so on. */
export function lastOrderShown(stars: number[]): number {
  const reached = nextOrderNumber(stars) - (starsMissing(stars) ? 1 : 0);
  return Math.max(1, Math.ceil(reached / ORDER_SET)) * ORDER_SET;
}

/** Reads a half-packed order, or null when it no longer matches the order it was saved from. */
export function repairSave(raw: string | null): OrderSave | null {
  try {
    const save = raw ? JSON.parse(raw) as OrderSave | null : null;
    if (!save || !Number.isSafeInteger(save.number) || save.number < 1 || !Array.isArray(save.placed)) return null;
    const { level } = getOrder(save.number);
    if (JSON.stringify(level.items) !== JSON.stringify(save.items)) return null;
    const placed: Placed[] = [];
    for (const p of save.placed) {
      if (!level.items[p.i] || placed.some((q) => q.i === p.i) || p.bag < 0 || p.bag >= (level.bags ?? 1)) return null;
      if (landing(level, placed, p.i, p.bag, p.col, p.rot) !== p.row) return null;
      placed.push(p);
    }
    return save;
  } catch {
    return null;
  }
}
