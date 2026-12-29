import { Alert, TurboModuleRegistry } from 'react-native';
import type * as GoogleMobileAds from 'react-native-google-mobile-ads';

// Expo Go has no AdMob native SDK. The rest of the game runs normally there.
export const adsSdk: typeof GoogleMobileAds | null = TurboModuleRegistry.get('RNGoogleMobileAdsModule')
  ? require('react-native-google-mobile-ads') as typeof GoogleMobileAds : null;
export const testAdOptions = { requestNonPersonalizedAdsOnly: true };

export type RewardResult = 'earned' | 'closed' | 'unavailable';

// Only while developing in Expo Go: a message stands in for the ad, so its place in the game can be tried.
const pretend = (text: string, skip?: string) => new Promise<boolean>((resolve) => {
  Alert.alert('Test: an ad plays here', text, [
    ...(skip ? [{ text: skip, onPress: () => resolve(false) }] : []),
    { text: 'Done', onPress: () => resolve(true) },
  ], { cancelable: false });
});

let initialized: Promise<boolean> | undefined;
let rewardAd: GoogleMobileAds.RewardedAd | undefined;
let interstitialAd: GoogleMobileAds.InterstitialAd | undefined;
let showing = false;

export function initializeAds() {
  const sdk = adsSdk;
  if (!sdk) return Promise.resolve(false);
  initialized ??= sdk.default().initialize().then(() => {
    rewardAd = sdk.RewardedAd.createForAdRequest(sdk.TestIds.REWARDED, testAdOptions);
    interstitialAd = sdk.InterstitialAd.createForAdRequest(sdk.TestIds.INTERSTITIAL, testAdOptions);
    rewardAd.load();
    interstitialAd.load();
    return true;
  }).catch(() => {
    initialized = undefined;
    return false;
  });
  return initialized;
}

let waitingForReward = false;

function waitForRewardLoad(ad: GoogleMobileAds.RewardedAd, sdk: typeof GoogleMobileAds) {
  if (ad.loaded) return Promise.resolve(true);
  return new Promise<boolean>((resolve) => {
    const finish = (ready: boolean) => {
      clearTimeout(timeout);
      unsubscribeLoaded();
      unsubscribeError();
      resolve(ready);
    };
    const unsubscribeLoaded = ad.addAdEventListener(sdk.RewardedAdEventType.LOADED, () => finish(true));
    const unsubscribeError = ad.addAdEventListener(sdk.AdEventType.ERROR, () => finish(false));
    const timeout = setTimeout(() => finish(false), 8000);
    try { ad.load(); } catch { finish(false); }
  });
}

export async function showRewarded(): Promise<RewardResult> {
  if (!adsSdk && __DEV__) return await pretend('Rewarded video. The installed app shows the real one.', 'Close early') ? 'earned' : 'closed';
  if (!(await initializeAds()) || !adsSdk || !rewardAd || showing) return 'unavailable';
  const sdk = adsSdk;
  const ad = rewardAd;
  if (waitingForReward) return 'unavailable';
  waitingForReward = true;
  let loaded: boolean;
  try { loaded = await waitForRewardLoad(ad, sdk); }
  finally { waitingForReward = false; }
  if (!loaded || showing) return 'unavailable';
  showing = true;
  return new Promise((resolve) => {
    let earned = false;
    let settled = false;
    const finish = (result: RewardResult) => {
      if (settled) return;
      settled = true;
      unsubscribeReward();
      unsubscribeClose();
      unsubscribeError();
      showing = false;
      resolve(result);
      ad.load();
    };
    const unsubscribeReward = ad.addAdEventListener(sdk.RewardedAdEventType.EARNED_REWARD, () => { earned = true; });
    const unsubscribeClose = ad.addAdEventListener(sdk.AdEventType.CLOSED, () => finish(earned ? 'earned' : 'closed'));
    const unsubscribeError = ad.addAdEventListener(sdk.AdEventType.ERROR, () => finish(earned ? 'earned' : 'unavailable'));
    try {
      void ad.show().catch(() => finish(earned ? 'earned' : 'unavailable'));
    } catch {
      finish('unavailable');
    }
  });
}

/** Shows the full-screen ad. False when none was ready, so the caller can try again after the next order. */
export async function showCheckoutInterstitial(): Promise<boolean> {
  if (!adsSdk && __DEV__) return pretend('Full-screen ad. The installed app shows the real one.');
  if (!interstitialAd) void initializeAds(); // for the next time: Next customer never waits for an ad to load
  if (!adsSdk || !interstitialAd || showing) return false;
  const sdk = adsSdk;
  const ad = interstitialAd;
  if (!ad.loaded) {
    ad.load();
    return false;
  }
  showing = true;
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (shown: boolean) => {
      if (settled) return;
      settled = true;
      unsubscribeClose();
      unsubscribeError();
      showing = false;
      resolve(shown);
      ad.load();
    };
    const unsubscribeClose = ad.addAdEventListener(sdk.AdEventType.CLOSED, () => finish(true));
    const unsubscribeError = ad.addAdEventListener(sdk.AdEventType.ERROR, () => finish(false));
    try {
      void ad.show().catch(() => finish(false));
    } catch {
      finish(false);
    }
  });
}
