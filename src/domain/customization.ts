import type { PlayerProgress } from './progress';

export type CosmeticBagTheme = 'classic_kraft' | 'bakery_stripe' | 'market_olive';
export const STYLE_PRICES: Record<CosmeticBagTheme, number> = { classic_kraft: 0, bakery_stripe: 30, market_olive: 60 };

export const DAILY_BONUS_COINS = 25;
export const BAG_TEXT_PRICE = 5;

export const BAG_EXTRAS = {
  ocean: { label: 'Ocean blue', group: 'color', price: 12, swatch: '#3a8fb7' },
  rose: { label: 'Berry rose', group: 'color', price: 12, swatch: '#d9688a' },
  stripes: { label: 'Stripes', group: 'pattern', price: 10 },
  dots: { label: 'Polka dots', group: 'pattern', price: 10 },
  apple: { label: '🍎', group: 'sticker', price: 8 },
  star: { label: '⭐', group: 'sticker', price: 8 },
  heart: { label: '💚', group: 'sticker', price: 8 },
} as const;

export type BagExtraId = keyof typeof BAG_EXTRAS;
export type BagExtraGroup = typeof BAG_EXTRAS[BagExtraId]['group'];
export type BagDecoration = Partial<Record<BagExtraGroup, BagExtraId>> & { text: string; customColor?: string };

export const localDay = (today = new Date()) => [
  today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'),
  String(today.getDate()).padStart(2, '0'),
].join('-');

export function cleanPrintText(input: string, max: number) {
  return Array.from(input.trim().replace(/\s+/g, ' ')).slice(0, max).join('');
}

export function canClaimDailyBonus(lastDay: string, today = localDay()) {
  return today > lastDay;
}

/** A full-screen ad follows every second newly completed order. */
export function interstitialDue(completed: number) {
  return completed > 0 && completed % 2 === 0;
}

export function applyBagExtra(current: PlayerProgress, id: BagExtraId): PlayerProgress {
  const { group, price } = BAG_EXTRAS[id];
  const owned = current.ownedExtras.includes(id);
  if (!owned && current.coins < price) return current;
  return {
    ...current,
    coins: current.coins - (owned ? 0 : price),
    ownedExtras: owned ? current.ownedExtras : [...current.ownedExtras, id],
    bagDecoration: { ...current.bagDecoration,
      ...(group === "color" ? { customColor: undefined } : {}),
      [group]: current.bagDecoration[group] === id && (group !== "color" || !current.bagDecoration.customColor) ? undefined : id },
  };
}

export function applyBagText(current: PlayerProgress, input: string): PlayerProgress {
  const text = cleanPrintText(input, 22);
  if (text === current.bagDecoration.text) return current;
  const price = text ? BAG_TEXT_PRICE : 0;
  if (current.coins < price) return current;
  return { ...current, coins: current.coins - price, bagDecoration: { ...current.bagDecoration, text } };
}
export const CUSTOM_COLOR_PRICE = 12;

export function normalizeBagColor(input: string) {
  const value = input.trim().replace(/^#/, '');
  return /^[0-9a-f]{6}$/i.test(value) ? '#' + value.toUpperCase() : null;
}

export function applyCustomBagColor(current: PlayerProgress, input: string): PlayerProgress {
  const customColor = normalizeBagColor(input);
  if (!customColor || customColor === current.bagDecoration.customColor
    || current.coins < CUSTOM_COLOR_PRICE) return current;
  return { ...current, coins: current.coins - CUSTOM_COLOR_PRICE,
    bagDecoration: { ...current.bagDecoration, customColor } };
}

export function mixBagColor(hex: string, target: number, amount: number) {
  const rgb = [1, 3, 5].map((index) =>
    Math.round(parseInt(hex.slice(index, index + 2), 16) * (1 - amount) + target * amount));
  return '#' + rgb.map((channel) => channel.toString(16).padStart(2, '0')).join('');
}

export function applyUnlockTheme(current: PlayerProgress, theme: CosmeticBagTheme, rewardUnlock = false): PlayerProgress {
  const owned = current.unlockedThemes.includes(theme);
  const price = rewardUnlock || owned ? 0 : STYLE_PRICES[theme];
  if (current.coins < price) return current;
  return { ...current, coins: current.coins - price, activeTheme: theme,
    unlockedThemes: owned ? current.unlockedThemes : [...current.unlockedThemes, theme] };
}
