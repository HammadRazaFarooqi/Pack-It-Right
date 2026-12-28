import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseProgress, repairSave } from '../domain/progress';
import type { OrderSave, PlayerProgress } from '../domain/progress';

const PROGRESS_KEY = 'pack_it_right_progress_v1';
// 1.0.0 kept its half-packed order under _v1; those orders no longer exist.
const ORDER_KEY = 'pack_it_right_active_order_v2';
let writes = Promise.resolve();

const queue = (write: () => Promise<void>) => {
  writes = writes.then(write).catch(() => {});
  return writes;
};

export async function loadProgress(): Promise<PlayerProgress> {
  return parseProgress(await AsyncStorage.getItem(PROGRESS_KEY).catch(() => null));
}

export const saveProgress = (progress: PlayerProgress) =>
  queue(() => AsyncStorage.setItem(PROGRESS_KEY, JSON.stringify(progress)));

export async function loadOrder(): Promise<OrderSave | null> {
  return repairSave(await AsyncStorage.getItem(ORDER_KEY).catch(() => null));
}

export const saveOrder = (save: OrderSave | null) =>
  queue(() => save ? AsyncStorage.setItem(ORDER_KEY, JSON.stringify(save)) : AsyncStorage.removeItem(ORDER_KEY));
