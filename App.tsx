import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  BackHandler,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { repairOrderItems } from './src/domain/packingState';
import { getCampaignOrder, getCampaignOrderNumber } from './src/domain/generatedOrders';
import {
  CosmeticBagTheme,
  OrderPackingState,
  OrderValidationResult,
  PlayerProgress,
  SettingsState,
} from './src/domain/types';
import { applyBagExtra, applyBagText, applyCustomBagColor, canClaimDailyBonus, DAILY_BONUS_COINS, interstitialDue, localDay } from './src/domain/customization';
import type { BagExtraId } from './src/domain/customization';
import { adsSdk, showCheckoutInterstitial, showRewarded } from './src/services/ads';
import { LaunchLoading, StoreOpening } from './src/components/LaunchScreens';
import { HomeBanner } from './src/components/HomeBanner';
import { getReceipt, checkoutCoinDelta } from './src/domain/checkout';
import { isMasteryAchieved } from './src/domain/validator';
import { GameScreen, createInitialOrderState } from './src/components/GameScreen';
import { HomeScreen } from './src/components/HomeScreen';
import { ResultsOverlay } from './src/components/ResultsOverlay';
import { BagStudio } from './src/components/BagStudio';
import { SettingsModal } from './src/components/SettingsModal';
import { soundEngine } from './src/services/feedback';
import {
  DEFAULT_PROGRESS,
  applyOrderCompletion,
  applyUnlockTheme,
  clearMidOrderState,
  loadAnyMidOrderState,
  loadProgress,
  saveMidOrderState,
  saveProgress,
} from './src/services/storage';

void SplashScreen.preventAutoHideAsync().catch(() => {});

type ScreenMode = 'HOME' | 'CAMPAIGN_PLAY';

export default function App() {
  const [progress, setProgress] = useState<PlayerProgress>(DEFAULT_PROGRESS);
  const [isLoaded, setIsLoaded] = useState(false);
  const splashHidden = useRef(false);
  const [today, setToday] = useState(localDay);
  const [adBusy, setAdBusy] = useState(false);
  const adLock = useRef(false);
  const interstitialPending = useRef(false);
  const transitioning = useRef(false);
  const savedMidOrder = useRef<OrderPackingState | null>(null);
  const [screen, setScreen] = useState<ScreenMode>('HOME');
  const [activeOrderIdx, setActiveOrderIdx] = useState<number>(0);
  const [activeInitialState, setActiveInitialState] = useState<OrderPackingState>(() =>
    createInitialOrderState(getCampaignOrder(1)),
  );
  const [completedValidation, setCompletedValidation] =
    useState<OrderValidationResult | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showStudio, setShowStudio] = useState(false);

  // Load persisted progress and mid-order save on mount
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [loadedProg, mid] = await Promise.all([
        loadProgress(),
        loadAnyMidOrderState(),
        new Promise((resolve) => setTimeout(resolve, 500)),
      ]);
      if (!mounted) return;
      setProgress(loadedProg);
      savedMidOrder.current = mid && getCampaignOrderNumber(mid.orderId) !== null ? mid : null;
      setIsLoaded(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Sync audio & haptics settings
  useEffect(() => {
    soundEngine.configure({
      effectsEnabled: progress.settings.effectsEnabled,
      musicEnabled: progress.settings.musicEnabled,
      hapticsEnabled: progress.settings.hapticsEnabled,
    });
  }, [progress.settings]);

  const midOrderNumber = savedMidOrder.current ? getCampaignOrderNumber(savedMidOrder.current.orderId) : null;
  const currentCampaignOrder = useMemo(() => getCampaignOrder(activeOrderIdx + 1, activeInitialState.orderId), [activeOrderIdx, activeInitialState.orderId]);

  // Pause active game if app moves to background
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      soundEngine.setForeground(nextState === 'active');
      if (nextState === 'active') setToday(localDay());
      if (
        nextState !== 'active' &&
        screen === 'CAMPAIGN_PLAY'
      ) {
        setIsPaused(true);
      }
    });
    return () => sub.remove();
  }, [screen]);

  // Android hardware back button handling
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showSettings) {
        setShowSettings(false);
        return true;
      }
      if (screen === 'CAMPAIGN_PLAY') {
        setIsPaused((p) => !p);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [screen, showSettings]);

  useEffect(() => {
    if (isLoaded) void saveProgress(progress);
  }, [isLoaded, progress]);

  const startCampaignOrder = (orderIndex: number, ignoreSaved = false) => {
    const candidate = ignoreSaved ? null : savedMidOrder.current;
    const saved = candidate && getCampaignOrderNumber(candidate.orderId) === orderIndex + 1 ? candidate : null;
    const order = getCampaignOrder(orderIndex + 1, saved?.orderId);
    setActiveOrderIdx(orderIndex);
    const restored = saved ? repairOrderItems(order, saved) : createInitialOrderState(order);
    if (saved && restored !== saved) {
      savedMidOrder.current = restored;
      void saveMidOrderState(restored);
    }
    setActiveInitialState(restored);
    setCompletedValidation(null);
    setIsPaused(false);
    setScreen('CAMPAIGN_PLAY');
  };

  const handleContinueFromHome = () => {
    startCampaignOrder((midOrderNumber ?? progress.unlockedOrderNumber) - 1);
  };

  const handleCampaignCommit = useCallback((nextState: OrderPackingState) => {
    savedMidOrder.current = nextState;
    void saveMidOrderState(nextState);
  }, []);

  const handleCampaignReset = () => {
    const order = currentCampaignOrder;
    clearMidOrderState();
    savedMidOrder.current = null;
    setActiveInitialState(createInitialOrderState(order));
    setCompletedValidation(null);
  };

  const [receipt, setReceipt] = useState<ReturnType<typeof getReceipt> | null>(null);
  const [paidCoins, setPaidCoins] = useState<number | null>(null);
  const paymentStarted = useRef(false);

  const handleReview = (validation: OrderValidationResult, state: OrderPackingState) => {
    const bill = getReceipt(currentCampaignOrder, state);
    if (!validation.canSubmit || !bill.ready) return;
    paymentStarted.current = false;
    interstitialPending.current = false;
    setPaidCoins(null);
    setReceipt(bill);
    setCompletedValidation(validation);
  };

  const handlePay = async () => {
    if (paymentStarted.current || !receipt || !completedValidation) return;
    paymentStarted.current = true;
    const order = currentCampaignOrder;
    const earned = checkoutCoinDelta(receipt.reward, progress.orderRecords[order.id]?.checkoutReward ?? 0,
      order.id.startsWith('generated_v') && order.number < progress.unlockedOrderNumber - 32);
    const next = applyOrderCompletion(progress, order.id, order.number,
      completedValidation.nonEmptyBagCount, completedValidation.totalBagPoints,
      isMasteryAchieved(order, completedValidation), receipt.reward);
    try {
      await saveProgress(next, true);
    } catch {
      paymentStarted.current = false;
      return false;
    }
    interstitialPending.current = next.completedCheckouts > progress.completedCheckouts && interstitialDue(next.completedCheckouts);
    setProgress(next);
    setPaidCoins(earned);
    savedMidOrder.current = null;
    void clearMidOrderState();
    soundEngine.playBagLift(receipt.fees <= receipt.target);
    return true;
  };

  const handleUpdateSettings = (nextSettings: SettingsState) => {
    setProgress((prev) => {
      const next = { ...prev, settings: nextSettings };
      return next;
    });
  };

  const handleSelectTheme = (theme: CosmeticBagTheme) => {
    setProgress((prev) => applyUnlockTheme(prev, theme));
  };

  const runReward = async (grant: (current: PlayerProgress) => PlayerProgress) => {
    if (adLock.current) return;
    if (!adsSdk) {
      Alert.alert('Native test build needed', 'Expo Go can run the game. To load AdMob test ads, open the installed Pack It Right Android build.');
      return;
    }
    adLock.current = true;
    setAdBusy(true);
    try {
      const result = await showRewarded();
      if (result === 'earned') setProgress(grant);
      if (result === 'unavailable') Alert.alert('Ad unavailable', 'Please try again in a moment.');
    } catch {
      Alert.alert('Ad unavailable', 'Please try again in a moment.');
    } finally {
      adLock.current = false;
      setAdBusy(false);
    }
  };

  const claimDaily = () => {
    const day = localDay();
    setToday(day);
    if (!canClaimDailyBonus(progress.dailyBonusDay, day)) return;
    Alert.alert('Daily bonus', `Watch a rewarded ad to earn ${DAILY_BONUS_COINS} store coins.`, [
      { text: 'Later', style: 'cancel' },
      { text: 'Watch ad', onPress: () => void runReward((prev) => canClaimDailyBonus(prev.dailyBonusDay, day)
        ? { ...prev, dailyBonusDay: day, coins: prev.coins + DAILY_BONUS_COINS }
        : prev) },
    ]);
  };

  const openNextOrder = async () => {
    if (transitioning.current) return;
    transitioning.current = true;
    try {
      if (interstitialPending.current) {
        interstitialPending.current = false;
        await showCheckoutInterstitial();
      }
      startCampaignOrder(activeOrderIdx + 1, true);
    } finally {
      transitioning.current = false;
    }
  };

  const hideSplash = () => {
    if (splashHidden.current) return;
    splashHidden.current = true;
    void SplashScreen.hideAsync().catch(() => {});
  };

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isLoaded && progress.storeName ? "dark-content" : "light-content"} />
      <SafeAreaView style={[styles.safeRoot, (!isLoaded || !progress.storeName) && styles.launchRoot]}>
        <View style={styles.shell} onLayout={hideSplash}>
          {!isLoaded && <LaunchLoading />}
          {isLoaded && !progress.storeName && <StoreOpening
            onSave={(storeName) => setProgress((prev) => ({ ...prev, storeName }))} />}
          {isLoaded && !!progress.storeName && screen === 'HOME' && (
            <>
            <HomeScreen
              progress={progress}
              bonusAvailable={canClaimDailyBonus(progress.dailyBonusDay, today)}
              bonusBusy={adBusy}
              onDailyBonus={claimDaily}
              hasMidOrderSave={savedMidOrder.current !== null}
              midOrderNumber={midOrderNumber}
              onContinue={handleContinueFromHome}
              onOpenStudio={() => setShowStudio(true)}
              onOpenSettings={() => setShowSettings(true)}
            />
            <HomeBanner />
            </>
          )}


          {screen === 'CAMPAIGN_PLAY' && (
            <GameScreen
              key={currentCampaignOrder.id}
              order={currentCampaignOrder}
              initialState={activeInitialState}
              settings={progress.settings}
              activeTheme={progress.activeTheme}
              isPaused={isPaused}
              onPauseToggle={setIsPaused}
              onStateCommit={handleCampaignCommit}
              onResetOrder={handleCampaignReset}
              checkoutPaid={paidCoins !== null && completedValidation !== null}
              storeName={progress.storeName}
              bagDecoration={progress.bagDecoration}
              unlockedBagUpgrade={progress.unlockedBagUpgrade}
              onOrderComplete={handleReview}
              onExitHome={() => {
                setIsPaused(false);
                setScreen('HOME');
              }}
              onOpenSettings={() => setShowSettings(true)}
            />
          )}

          {screen === 'CAMPAIGN_PLAY' && completedValidation && receipt && (
            <ResultsOverlay
              visible={true}
              order={currentCampaignOrder}
              validation={completedValidation}
              receipt={receipt}
              paidCoins={paidCoins}
              onPay={handlePay}
              onReviewClose={() => setCompletedValidation(null)}
              onNextOrder={openNextOrder}
              onHome={() => {
                setCompletedValidation(null);
                setScreen('HOME');
              }}
            />
          )}

          <SettingsModal
            visible={showSettings}
            settings={progress.settings}
            onUpdateSettings={handleUpdateSettings}
            onClose={() => setShowSettings(false)}
          />
          <BagStudio
            visible={showStudio}
            progress={progress}
            onSelect={handleSelectTheme}
            adBusy={adBusy}
            onRewardStyle={(theme) => void runReward((prev) => applyUnlockTheme(prev, theme, true))}
            onRewardUpgrade={() => void runReward((prev) => ({ ...prev, unlockedBagUpgrade: true }))}
            onExtra={(id: BagExtraId) => setProgress((prev) => applyBagExtra(prev, id))}
            onCustomColor={(color) => setProgress((prev) => applyCustomBagColor(prev, color))}
            onBagText={(text) => setProgress((prev) => applyBagText(prev, text))}
            onStoreNameChange={(storeName) => setProgress((prev) => ({ ...prev, storeName }))}
            onClose={() => setShowStudio(false)}
          />
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  launchRoot: { backgroundColor: '#052c1d' },
  safeRoot: {
    flex: 1,
    backgroundColor: '#fbf8f2',
  },
  shell: {
    flex: 1,
    backgroundColor: '#fbf8f2',
  },
});
