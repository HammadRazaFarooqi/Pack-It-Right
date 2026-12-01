import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Play, Settings, ShoppingBag, Coins } from 'lucide-react-native';
import { DailyBonus } from './DailyBonus';
import { getBagSpec } from '../domain/catalog';
import { PlayerProgress } from '../domain/types';
import { BagBackLayer, BagFrontLayer } from './art/BagArt';
import { GroceryArt } from './art/GroceryArt';

interface HomeScreenProps {
  progress: PlayerProgress;
  hasMidOrderSave: boolean;
  midOrderNumber: number | null;
  onContinue: () => void;
  bonusAvailable: boolean;
  bonusBusy: boolean;
  onDailyBonus: () => void;
  onOpenStudio: () => void;
  onOpenSettings: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  progress,
  hasMidOrderSave,
  midOrderNumber,
  onContinue,
  bonusAvailable,
  bonusBusy,
  onDailyBonus,
  onOpenStudio,
  onOpenSettings,
}) => {
  const safeCount = progress.archivedSafeClears + Object.values(progress.orderRecords).filter((r) => r.safeCleared).length;
  const smartCount = progress.archivedSmartClears + Object.values(progress.orderRecords).filter((r) => r.smartCleared).length;
  const previewBag = getBagSpec('kraft_generous');

  const continueLabel =
    hasMidOrderSave && midOrderNumber
      ? `Continue Order ${midOrderNumber}`
      : progress.unlockedOrderNumber === 1 && safeCount === 0
      ? 'Start Order 1'
      : `Play Order ${progress.unlockedOrderNumber}`;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
    >
      <View style={styles.bonusRow}>
        <DailyBonus available={bonusAvailable} busy={bonusBusy} reducedMotion={progress.settings.reducedMotion}
          onPress={onDailyBonus} />
      </View>

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.eyebrow}>SUPERMARKET CHECKOUT PUZZLE</Text>
        <Text style={styles.title}>Pack It Right</Text>
        <Text style={styles.subtitle}>
          Grocery Bag Challenge — sturdy items below, fragile items safe on top.
        </Text>
      </View>

      {/* Hero Illustrated Bag Showcase */}
      <View style={styles.showcaseWrap}>
        <View style={{ width: 220, height: 186, position: 'relative' }}>
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <BagBackLayer
              decoration={progress.bagDecoration}
              spec={previewBag}
              gridWidthPx={172}
              gridHeightPx={134}
              theme={progress.activeTheme}
            />
          </View>
          <View style={{ position: 'absolute', left: 26, top: 36, width: 40, height: 80, zIndex: 10 }}>
            <GroceryArt specId="milk_carton" showShadow={false} />
          </View>
          <View style={{ position: 'absolute', left: 72, top: 76, width: 76, height: 38, zIndex: 10 }}>
            <GroceryArt specId="apples_bag" showShadow={false} />
          </View>
          <View style={{ position: 'absolute', left: 72, top: 38, width: 76, height: 38, zIndex: 15 }}>
            <GroceryArt specId="egg_carton" showShadow={false} />
          </View>
          <View style={{ position: 'absolute', left: 118, top: 92, width: 76, height: 38, zIndex: 15 }}>
            <GroceryArt specId="bread_loaf" showShadow={false} />
          </View>
          <View style={[StyleSheet.absoluteFill, { zIndex: 20 }]} pointerEvents="none">
            <BagFrontLayer
              decoration={progress.bagDecoration}
              storeName={progress.storeName}
              spec={previewBag}
              gridWidthPx={172}
              gridHeightPx={134}
              theme={progress.activeTheme}
            />
          </View>
        </View>
        <Text style={styles.medalSummary}>
          {safeCount} Safe Clears · {smartCount} Smart Medals
        </Text>
      </View>

      {/* Navigation Actions */}
      <View style={styles.actionsWrap}>
        <Pressable onPress={onContinue} style={styles.primaryBtn}>
          <Play size={18} color="#ffffff" fill="#ffffff" />
          <Text style={styles.primaryBtnText}>{continueLabel}</Text>
        </Pressable>

        <View style={styles.secondaryRow}>

          <Pressable onPress={onOpenStudio} style={styles.ordersBtn}>
            <ShoppingBag size={16} color="#5c4d3c" />
            <Text style={styles.ordersBtnText}>Bag Studio</Text>
          </Pressable>
        </View>

        <View style={styles.bottomRow}>
          <View style={styles.wallet}>
            <Coins size={15} color="#8b5713" />
            <Text style={styles.walletText}>{progress.coins} store coins</Text>
          </View>

          <Pressable onPress={onOpenSettings} style={styles.settingsBtn}>
            <Settings size={16} color="#4a3b2c" />
            <Text style={styles.settingsBtnText}>Settings</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  bonusRow: { width: "100%", marginBottom: 14 },
  scroll: {
    flex: 1,
    backgroundColor: '#ebe3d4',
  },
  container: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  header: {
    alignItems: 'center',
    paddingTop: 8,
    gap: 6,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#6e5d4b',
  },
  title: {
    fontSize: 34,
    fontWeight: '800',
    color: '#2b241c',
  },
  subtitle: {
    fontSize: 14,
    color: '#5c4d3c',
    textAlign: 'center',
    maxWidth: 290,
  },
  showcaseWrap: {
    alignItems: 'center',
    marginVertical: 16,
  },
  medalSummary: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '600',
    color: '#5c4d3c',
  },
  actionsWrap: {
    width: '100%',
    maxWidth: 340,
    alignSelf: 'center',
    gap: 10,
    paddingBottom: 8,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: '#2f5d3a',
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  ordersBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbbda4',
  },
  ordersBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2b241c',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  wallet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  walletText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#6e5d4b',
  },
  settingsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
  },
  settingsBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4a3b2c',
  },
});
