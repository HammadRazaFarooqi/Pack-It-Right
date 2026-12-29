import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, BackHandler, StatusBar, View } from 'react-native';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { applyBagExtra, applyBagText, applyCustomBagColor, applyUnlockTheme, canClaimDailyBonus, DAILY_BONUS_COINS, interstitialDue, localDay } from './src/domain/customization';
import { getOrder } from './src/domain/endless';
import type { Order } from './src/domain/endless';
import { PER_SHOP } from './src/domain/levels';
import { applyWin, DEFAULT_PROGRESS, ORDER_SET, orderToPlay, starsMissing } from './src/domain/progress';
import type { OrderSave, PlayerProgress } from './src/domain/progress';
import { BagStudio } from './src/components/BagStudio';
import { GameScreen } from './src/components/GameScreen';
import { HomeBanner } from './src/components/HomeBanner';
import { HomeScreen } from './src/components/HomeScreen';
import { LaunchLoading, LOADING_MS, StoreOpening } from './src/components/LaunchScreens';
import { SettingsModal } from './src/components/SettingsModal';
import { OrderMap } from './src/components/OrderMap';
import { ShopOpening } from './src/components/ShopOpening';
import { WinScreen } from './src/components/WinScreen';
import type { Win } from './src/components/WinScreen';
import { pageOf, shopFor, SHOPS } from './src/components/art/shops';
import { showCheckoutInterstitial, showRewarded } from './src/services/ads';
import type { RewardResult } from './src/services/ads';
import { soundEngine } from './src/services/feedback';
import { loadOrder, loadProgress, saveOrder, saveProgress } from './src/services/storage';

void SplashScreen.preventAutoHideAsync().catch(() => {});

/** The shop is named once the player knows the game. */
const NAME_AFTER = 3;

type Screen =
  | { name: 'home' | 'map' }
  | { name: 'opening' | 'game'; order: Order; save: OrderSave | null; id: number }
  | { name: 'win'; order: Order; win: Win }
  | { name: 'naming'; next: number };

export default function App() {
  return <SafeAreaProvider><Game /></SafeAreaProvider>;
}

function Game() {
  const insets = useSafeAreaInsets();
  const [fontsReady, fontError] = useFonts({
    LilitaOne: require('./assets/fonts/LilitaOne.ttf'),
    NunitoExtraBold: require('./assets/fonts/NunitoExtraBold.ttf'),
    NunitoBlack: require('./assets/fonts/NunitoBlack.ttf'),
  });
  const [progress, setProgress] = useState<PlayerProgress>(DEFAULT_PROGRESS);
  const [loaded, setLoaded] = useState(false);
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [paused, setPaused] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showStudio, setShowStudio] = useState(false);
  const [today, setToday] = useState(localDay);
  const [adBusy, setAdBusy] = useState(false);
  const adLock = useRef(false);
  const adDue = useRef(false);
  const session = useRef(0);
  const splashHidden = useRef(false);
  const savedOrder = useRef<OrderSave | null>(null);

  const play = useCallback((number: number, stars: number[], fresh = false) => {
    const saved = savedOrder.current?.number === number && !fresh ? savedOrder.current : null;
    const page = pageOf(number);
    const opens = !saved && page > 0 && (number - 1) % PER_SHOP === 0 && (page <= SHOPS.length || (number - 1) % ORDER_SET === 0) && !stars[number - 1];
    setPaused(false);
    setScreen({ name: opens ? 'opening' : 'game', order: getOrder(number), save: saved, id: ++session.current });
  }, []);

  useEffect(() => {
    let mounted = true;
    void Promise.all([loadProgress(), loadOrder(), new Promise((resolve) => { setTimeout(resolve, LOADING_MS); })]).then(([saved, order]) => {
      if (!mounted) return;
      savedOrder.current = order;
      setProgress(saved);
      setLoaded(true);
    });
    return () => { mounted = false; };
  }, []);

  useEffect(() => { if (loaded) soundEngine.configure(progress.settings); }, [loaded, progress.settings]);
  useEffect(() => { if (loaded) void saveProgress(progress); }, [loaded, progress]);

  const inGame = screen.name === 'game';
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      soundEngine.setForeground(state === 'active');
      if (state === 'active') setToday(localDay());
      else if (inGame && !adLock.current) setPaused(true); // a hint video also hides the game
    });
    return () => sub.remove();
  }, [inGame]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen.name === 'home') return false;
      if (adLock.current) return true;
      if (inGame) setPaused((was) => !was);
      else setScreen({ name: 'home' });
      return true;
    });
    return () => sub.remove();
  }, [inGame, screen.name]);

  const keepOrder = useCallback((save: OrderSave) => {
    savedOrder.current = save;
    void saveOrder(save);
  }, []);

  const finishOrder = (order: Order, fails: number) => {
    const { progress: next, earned, gain } = applyWin(progress, order.number, fails);
    // An ad that could not be shown yet stays due.
    adDue.current ||= next.completedCheckouts > progress.completedCheckouts && interstitialDue(next.completedCheckouts);
    savedOrder.current = null;
    void saveOrder(null);
    setProgress(next);
    setScreen({ name: 'win', order, win: { earned, gain } });
  };

  const nextOrder = async (played: number) => {
    // Straight on, unless that order is done already or still waits for stars.
    const number = starsMissing(progress.stars) || !progress.stars[played] ? orderToPlay(progress.stars, played) : played + 1;
    if (adLock.current) return;
    adLock.current = true;
    setAdBusy(true);
    try {
      if (adDue.current) {
        adDue.current = !(await showCheckoutInterstitial());
      }
    } finally {
      adLock.current = false;
      setAdBusy(false);
    }
    if (!progress.storeName && number > NAME_AFTER) setScreen({ name: 'naming', next: number });
    else play(number, progress.stars, true);
  };

  const watchVideo = async (): Promise<RewardResult> => {
    if (adLock.current) return 'unavailable';
    adLock.current = true;
    setAdBusy(true);
    try {
      return await showRewarded();
    } catch {
      return 'unavailable';
    } finally {
      adLock.current = false;
      setAdBusy(false);
    }
  };
  const runReward = async (grant: (current: PlayerProgress) => PlayerProgress) => {
    if (adLock.current) return;
    const result = await watchVideo();
    if (result === 'earned') setProgress(grant);
    if (result === 'unavailable') Alert.alert('No video right now', 'Please try again in a moment.');
  };

  const claimDaily = () => {
    const day = localDay();
    setToday(day);
    if (!canClaimDailyBonus(progress.dailyBonusDay, day)) return;
    Alert.alert('Daily bonus', `Watch a video to get ${DAILY_BONUS_COINS} free coins.`, [
      { text: 'Later', style: 'cancel' },
      { text: 'Watch video', onPress: () => void runReward((prev) => canClaimDailyBonus(prev.dailyBonusDay, day)
        ? { ...prev, dailyBonusDay: day, coins: prev.coins + DAILY_BONUS_COINS } : prev) },
    ]);
  };

  const hideSplash = () => {
    if (splashHidden.current) return;
    splashHidden.current = true;
    void SplashScreen.hideAsync().catch(() => {});
  };

  const ready = loaded && (fontsReady || !!fontError);
  // The strips behind the status bar and the navigation bar continue the screen's own colours.
  const shop = shopFor(pageOf('order' in screen ? screen.order.number : savedOrder.current?.number ?? orderToPlay(progress.stars)));
  const [above, below] = !ready ? ['#17a99c', '#17a99c'] : screen.name === 'game' || screen.name === 'home' ? [shop.edge, '#ffd9a0']
    : screen.name === 'opening' ? [shop.edge, shop.deep] : screen.name === 'win' ? ['#17a99c', '#fff6e6']
    : screen.name === 'naming' ? ['#17a99c', '#17a99c'] : ['#12444a', '#12444a'];

  return (
    <View style={{ flex: 1, backgroundColor: above, paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }} onLayout={hideSplash}>
      <StatusBar barStyle="light-content" />
      <View style={{ flex: 1 }}>
        {!ready && <LaunchLoading />}
        {ready && screen.name === 'home' && (
          <>
            <HomeScreen progress={progress} savedNumber={savedOrder.current?.number ?? null}
              bonusAvailable={canClaimDailyBonus(progress.dailyBonusDay, today)} bonusBusy={adBusy} onDailyBonus={claimDaily}
              onPlay={(number) => play(number, progress.stars)} onOrders={() => setScreen({ name: 'map' })} onStudio={() => setShowStudio(true)} onSettings={() => setShowSettings(true)} />
            <HomeBanner />
          </>
        )}
        {ready && screen.name === 'map' && (
          <OrderMap progress={progress} savedNumber={savedOrder.current?.number ?? null}
            onPlay={(number) => play(number, progress.stars)} onHome={() => setScreen({ name: 'home' })} />
        )}
        {ready && screen.name === 'opening' && (
          <ShopOpening page={pageOf(screen.order.number)} who={screen.order.level.who} onOpen={() => setScreen({ ...screen, name: 'game' })} />
        )}
        {ready && screen.name === 'game' && (
          <GameScreen key={screen.id} order={screen.order} save={screen.save} progress={progress} paused={paused} onPause={setPaused}
            onWatchVideo={watchVideo} onSave={keepOrder} onWin={(fails) => finishOrder(screen.order, fails)} onHome={() => setScreen({ name: 'home' })} onSettings={() => setShowSettings(true)} />
        )}
        {ready && screen.name === 'win' && (
          <WinScreen order={screen.order} win={screen.win} progress={progress} busy={adBusy} onNext={() => void nextOrder(screen.order.number)}
            onReplay={() => play(screen.order.number, progress.stars, true)} onHome={() => setScreen({ name: 'home' })} />
        )}
        {ready && screen.name === 'naming' && (
          <StoreOpening onSave={(storeName) => { setProgress((prev) => ({ ...prev, storeName })); play(screen.next, progress.stars, true); }} />
        )}
      </View>
      <View style={{ height: insets.bottom, backgroundColor: below }} />
      <SettingsModal visible={showSettings} settings={progress.settings} onClose={() => setShowSettings(false)}
        onUpdateSettings={(settings) => setProgress((prev) => ({ ...prev, settings }))} />
      <BagStudio visible={showStudio} progress={progress} adBusy={adBusy} onClose={() => setShowStudio(false)}
        onSelect={(theme) => setProgress((prev) => applyUnlockTheme(prev, theme))}
        onRewardStyle={(theme) => void runReward((prev) => applyUnlockTheme(prev, theme, true))}
        onExtra={(id) => setProgress((prev) => applyBagExtra(prev, id))}
        onCustomColor={(color) => setProgress((prev) => applyCustomBagColor(prev, color))}
        onBagText={(text) => setProgress((prev) => applyBagText(prev, text))}
        onStoreNameChange={(storeName) => setProgress((prev) => ({ ...prev, storeName }))} />
    </View>
  );
}
