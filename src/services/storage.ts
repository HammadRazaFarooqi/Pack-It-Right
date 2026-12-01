import { checkoutCoinDelta, STYLE_PRICES } from '../domain/checkout';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CosmeticBagTheme,
  OrderPackingState,
  OrderSaveRecord,
  PlayerProgress,
  SettingsState,
} from '../domain/types';

const PROGRESS_KEY = 'pack_it_right_progress_v1';
const ACTIVE_ORDER_KEY = 'pack_it_right_active_order_v1';
let progressWrites = Promise.resolve();
let orderWrites = Promise.resolve();

export const DEFAULT_SETTINGS: SettingsState = {
  effectsEnabled: true,
  musicEnabled: false,
  hapticsEnabled: true,
  reducedMotion: false,
  tapToPlace: false,
  gridAssistDefault: false,
};

export const DEFAULT_PROGRESS: PlayerProgress = {
  coins: 0,
  completedCheckouts: 0,
  dailyBonusDay: '',
  unlockedBagUpgrade: false,
  ownedExtras: [],
  bagDecoration: { text: '' },
  storeName: '',
  unlockedOrderNumber: 1,
  orderRecords: {},
  archivedSafeClears: 0,
  archivedSmartClears: 0,
  unlockedThemes: ['classic_kraft'],
  activeTheme: 'classic_kraft',
  settings: { ...DEFAULT_SETTINGS },
};

export async function loadProgress(): Promise<PlayerProgress> {
  try {
    const raw = await AsyncStorage.getItem(PROGRESS_KEY);
    if (!raw) return JSON.parse(JSON.stringify(DEFAULT_PROGRESS));
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      coins: parsed.coins ?? 0,
      completedCheckouts: parsed.completedCheckouts
        ?? Object.values(parsed.orderRecords ?? {}).filter((record) => (record.checkoutReward ?? 0) > 0).length,
      dailyBonusDay: parsed.dailyBonusDay ?? '',
      unlockedBagUpgrade: parsed.unlockedBagUpgrade ?? false,
      ownedExtras: parsed.ownedExtras ?? [],
      bagDecoration: { ...DEFAULT_PROGRESS.bagDecoration, ...parsed.bagDecoration },
      storeName: parsed.storeName ?? '',
      unlockedOrderNumber: Number.isSafeInteger(parsed.unlockedOrderNumber) && parsed.unlockedOrderNumber! > 0
        ? Math.max(parsed.unlockedOrderNumber!, parsed.orderRecords?.order_12?.safeCleared ? 13 : 1)
        : 1,
      orderRecords: parsed.orderRecords ?? {},
      archivedSafeClears: parsed.archivedSafeClears ?? 0,
      archivedSmartClears: parsed.archivedSmartClears ?? 0,
      unlockedThemes: parsed.unlockedThemes?.length
        ? parsed.unlockedThemes
        : ['classic_kraft'],
      activeTheme: parsed.activeTheme ?? 'classic_kraft',
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return JSON.parse(JSON.stringify(DEFAULT_PROGRESS));
  }
}

export function saveProgress(progress: PlayerProgress, requireWrite = false): Promise<void> {
  const write = progressWrites.then(() => AsyncStorage.setItem(PROGRESS_KEY, JSON.stringify(progress)));
  progressWrites = write.catch(() => {});
  return requireWrite ? write : progressWrites;
}

export function applyOrderCompletion(
  current: PlayerProgress,
  orderId: string,
  orderNumber: number,
  bagsUsed: number,
  bagPoints: number,
  smartCleared: boolean,
  reward: number,
): PlayerProgress {
  const prev: OrderSaveRecord = current.orderRecords[orderId] ?? {
    safeCleared: false,
    smartCleared: false,
    bestBagsUsed: null,
    bestBagPoints: null,
  };

  const previousReward = prev.checkoutReward ?? 0;
  const earned = checkoutCoinDelta(reward, previousReward,
    orderId.startsWith('generated_v') && orderNumber < current.unlockedOrderNumber - 32);
  const nextRecord: OrderSaveRecord = {
    checkoutReward: Math.max(previousReward, reward),
    safeCleared: true,
    smartCleared: prev.smartCleared || smartCleared,
    bestBagsUsed:
      prev.bestBagsUsed === null ? bagsUsed : Math.min(prev.bestBagsUsed, bagsUsed),
    bestBagPoints:
      prev.bestBagPoints === null ? bagPoints : Math.min(prev.bestBagPoints, bagPoints),
  };

  const nextUnlocked = Math.max(current.unlockedOrderNumber, orderNumber + 1);

  const orderRecords = { ...current.orderRecords, [orderId]: nextRecord };
  let { archivedSafeClears, archivedSmartClears } = current;
  const generatedRecordPattern = /^generated_v[12]_([0-9]+)$/;
  for (const [id, record] of Object.entries(orderRecords)) {
    if (generatedRecordPattern.test(id)
      && Number(generatedRecordPattern.exec(id)?.[1]) < nextUnlocked - 32) {
      archivedSafeClears += Number(record.safeCleared);
      archivedSmartClears += Number(record.smartCleared);
      delete orderRecords[id];
    }
  }
  return { ...current, coins: current.coins + earned,
    completedCheckouts: current.completedCheckouts + Number(earned > 0 && previousReward === 0), unlockedOrderNumber: nextUnlocked, orderRecords, archivedSafeClears, archivedSmartClears };
}

export function applyUnlockTheme(
  current: PlayerProgress,
  theme: CosmeticBagTheme,
  rewardUnlock = false,
): PlayerProgress {
  const price = rewardUnlock || current.unlockedThemes.includes(theme) ? 0 : STYLE_PRICES[theme];
  if (current.coins < price) return current;
  const unlockedThemes = current.unlockedThemes.includes(theme)
    ? current.unlockedThemes
    : [...current.unlockedThemes, theme];
  const next: PlayerProgress = {
    ...current,
    unlockedThemes,
    activeTheme: theme,
    coins: current.coins - price,
  };
  return next;
}

export function saveMidOrderState(state: OrderPackingState): Promise<void> {
  orderWrites = orderWrites
    .then(() => AsyncStorage.setItem(ACTIVE_ORDER_KEY, JSON.stringify(state)))
    .catch(() => {});
  return orderWrites;
}

export async function loadAnyMidOrderState(): Promise<OrderPackingState | null> {
  try {
    await orderWrites;
    const raw = await AsyncStorage.getItem(ACTIVE_ORDER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as OrderPackingState;
  } catch {
    return null;
  }
}

export function clearMidOrderState(): Promise<void> {
  orderWrites = orderWrites
    .then(() => AsyncStorage.removeItem(ACTIVE_ORDER_KEY))
    .catch(() => {});
  return orderWrites;
}
