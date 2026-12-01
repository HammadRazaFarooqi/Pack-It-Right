import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Coins, Play, X } from 'lucide-react-native';
import { getBagSpec } from '../domain/catalog';
import { BAG_EXTRAS, BAG_TEXT_PRICE, cleanPrintText } from '../domain/customization';
import type { BagExtraId } from '../domain/customization';
import { STYLE_PRICES } from '../domain/checkout';
import type { CosmeticBagTheme, PlayerProgress } from '../domain/types';
import { BagColorPicker } from './BagColorPicker';
import { ClosedBagPreview } from './art/BagArt';

const stylesForSale = [
  { id: 'classic_kraft', label: 'Classic Kraft', swatch: '#c49a67' },
  { id: 'bakery_stripe', label: 'Bakery Stripe', swatch: '#983c35' },
  { id: 'market_olive', label: 'Market Olive', swatch: '#526642' },
] as const;

const previewBag = getBagSpec('kraft_generous');

interface Props {
  visible: boolean;
  progress: PlayerProgress;
  onSelect: (theme: CosmeticBagTheme) => void;
  adBusy: boolean;
  onRewardStyle: (theme: CosmeticBagTheme) => void;
  onRewardUpgrade: () => void;
  onExtra: (id: BagExtraId) => void;
  onBagText: (text: string) => void;
  onCustomColor: (color: string) => void;
  onStoreNameChange: (name: string) => void;
  onClose: () => void;
}

export function BagStudio({ visible, progress, onSelect, adBusy, onRewardStyle, onRewardUpgrade, onExtra, onBagText, onCustomColor, onStoreNameChange, onClose }: Props) {
  const [name, setName] = useState(progress.storeName);
  const [picking, setPicking] = useState(false);
  const [previewColor, setPreviewColor] = useState<string>();
  const [note, setNote] = useState(progress.bagDecoration.text);
  const cleanNote = cleanPrintText(note, 22);
  const costForNote = cleanNote ? BAG_TEXT_PRICE : 0;
  useEffect(() => {
    if (visible) {
      setName(progress.storeName);
      setNote(progress.bagDecoration.text);
    }
  }, [visible, progress.storeName, progress.bagDecoration.text]);

  useEffect(() => { if (!visible) { setPicking(false); setPreviewColor(undefined); } }, [visible]);

  const saveName = () => {
    const cleaned = cleanPrintText(name, 18) || 'Fresh Market';
    setName(cleaned);
    onStoreNameChange(cleaned);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>Bag Studio</Text>
            <View style={styles.balance}>
              <Coins size={17} color="#8b5713" />
              <Text style={styles.balanceText}>{progress.coins}</Text>
            </View>
            <Pressable onPress={onClose} accessibilityLabel="Close Bag Studio" style={styles.close}>
              <X size={20} color="#443422" />
            </Pressable>
          </View>
          <View style={styles.preview} pointerEvents="none">
            <ClosedBagPreview spec={previewBag} theme={progress.activeTheme}
              storeName={name.trim()} decoration={{ ...progress.bagDecoration,
                customColor: previewColor ?? progress.bagDecoration.customColor, text: cleanNote }} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" style={styles.scroll} contentContainerStyle={styles.body}>
            <View>
              <Text style={styles.label}>Store name</Text>
              <View style={styles.nameRow}>
                <TextInput accessibilityLabel="Store name" style={styles.input} value={name}
                  maxLength={18} placeholder="Fresh Market" placeholderTextColor="#786652"
                  onChangeText={setName} onSubmitEditing={saveName} returnKeyType="done" />
                <Pressable style={styles.save} onPress={saveName}>
                  <Text style={styles.saveText}>Save</Text>
                </Pressable>
              </View>
            </View>
            <Text style={styles.label}>Bag collection</Text>
            {stylesForSale.map(({ id, label, swatch }) => {
              const owned = progress.unlockedThemes.includes(id);
              const active = progress.activeTheme === id;
              const price = STYLE_PRICES[id];
              const affordable = owned || progress.coins >= price;
              return (
                <View key={id} style={styles.offerRow}>
                <Pressable disabled={active || !affordable} onPress={() => onSelect(id)}
                  accessibilityRole="button" accessibilityState={{ selected: active, disabled: active || !affordable }}
                  style={[styles.styleRow, styles.bagOffer, active && styles.active, !affordable && styles.unavailable]}>
                  <View style={[styles.swatch, { backgroundColor: swatch }]} />
                  <Text style={styles.styleName}>{label}</Text>
                  <Text style={styles.styleStatus}>{active ? 'Equipped' : owned ? 'Equip' : `${price} coins`}</Text>
                </Pressable>
                {!owned && (
                  <Pressable accessibilityLabel={`Watch ad to unlock ${label}`} disabled={adBusy}
                    style={styles.watch} onPress={() => onRewardStyle(id)}>
                    <Play size={15} color="#28553a" />
                    <Text style={styles.watchText}>Watch</Text>
                  </Pressable>
                )}
                </View>
              );
            })}
            <View style={styles.offerRow}>
              <View style={[styles.styleRow, styles.bagOffer]}>
                <View style={styles.bagText}>
                  <Text style={styles.styleName}>Large bag upgrade</Text>
                  <Text style={styles.styleStatus}>16 lb · available on eligible orders</Text>
                </View>
              </View>
              {progress.unlockedBagUpgrade
                ? <Text style={styles.watchText}>Unlocked</Text>
                : <Pressable accessibilityLabel="Watch ad to unlock large bag"
                    disabled={adBusy} style={styles.watch} onPress={onRewardUpgrade}>
                    <Play size={15} color="#28553a" />
                    <Text style={styles.watchText}>Watch</Text>
                  </Pressable>}
            </View>
            {([['color', 'Bag color'], ['pattern', 'Pattern'], ['sticker', 'Stickers & emojis']] as const).map(([group, label]) => (
              <View key={group}>
                <Text style={styles.label}>{label}</Text>
                <View style={styles.options}>
                  {(Object.keys(BAG_EXTRAS) as BagExtraId[]).filter((id) => BAG_EXTRAS[id].group === group).map((id) => {
                    const extra = BAG_EXTRAS[id];
                    const equipped = progress.bagDecoration[group] === id
                      && (group !== "color" || !progress.bagDecoration.customColor);
                    const owned = progress.ownedExtras.includes(id);
                    return (
                      <Pressable key={id} disabled={!owned && progress.coins < extra.price} onPress={() => onExtra(id)}
                        style={[styles.option, equipped && styles.active,
                          !owned && progress.coins < extra.price && styles.unavailable]}
                        accessibilityState={{ selected: equipped }}>
                        {'swatch' in extra && <View style={[styles.swatch, { backgroundColor: extra.swatch }]} />}
                        <Text style={styles.optionName}>{extra.label}</Text>
                        <Text style={styles.styleStatus}>{equipped ? 'Remove' : owned ? 'Equip' : `${extra.price} coins`}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                {group === 'color' && (picking ? <BagColorPicker value={progress.bagDecoration.customColor}
                  coins={progress.coins} onChange={setPreviewColor}
                  onCancel={() => { setPicking(false); setPreviewColor(undefined); }}
                  onSave={(color) => { onCustomColor(color); setPicking(false); setPreviewColor(undefined); }} />
                  : <Pressable style={styles.styleRow} onPress={() => setPicking(true)}>
                    <Text style={styles.styleName}>Custom color</Text>
                    <Text style={styles.styleStatus}>{progress.bagDecoration.customColor ?? 'Pick any color'}</Text>
                  </Pressable>)}
              </View>
            ))}
            <View>
              <Text style={styles.label}>Extra bag text</Text>
              <View style={styles.nameRow}>
                <TextInput accessibilityLabel="Extra bag text" style={styles.input} value={note}
                  maxLength={22} placeholder="Packed with care" placeholderTextColor="#786652"
                  onChangeText={setNote} returnKeyType="done" />
                <Pressable style={[styles.save, (cleanNote === progress.bagDecoration.text || progress.coins < costForNote) && styles.dim]}
                  disabled={cleanNote === progress.bagDecoration.text || progress.coins < costForNote}
                  onPress={() => onBagText(cleanNote)}>
                  <Text style={styles.saveText}>{cleanNote ? `Print · ${BAG_TEXT_PRICE}` : 'Clear'}</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16, backgroundColor: '#171c19a6' },
  card: { width: '100%', maxWidth: 430, maxHeight: '94%', backgroundColor: '#fff8ec', borderRadius: 16, overflow: 'hidden' },
  header: { padding: 14, flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderColor: '#e4d8c4' },
  title: { flex: 1, fontWeight: '900', fontSize: 22, color: '#263e2d' },
  balance: { flexDirection: 'row', gap: 5, alignItems: 'center', backgroundColor: '#fae9c6', borderRadius: 10, padding: 8 },
  balanceText: { fontWeight: '800', color: '#784b13' },
  close: { padding: 8 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { padding: 14, gap: 9 },
  preview: { alignSelf: 'center', height: 151, width: 198, marginTop: 2 },
  label: { fontWeight: '800', color: '#463624', marginBottom: 5 },
  nameRow: { flexDirection: 'row', gap: 8, marginBottom: 7 },
  input: { flex: 1, minHeight: 44, borderWidth: 1, borderColor: '#d3c5ae', borderRadius: 8, paddingHorizontal: 10, color: '#2f2a20' },
  save: { backgroundColor: '#2f633b', justifyContent: 'center', paddingHorizontal: 14, borderRadius: 8 },
  saveText: { color: '#fffaf0', fontWeight: '800' },
  offerRow: { flexDirection: 'row', gap: 7, alignItems: 'center' },
  bagOffer: { flex: 1 },
  bagText: { flex: 1, gap: 3 },
  watch: { minHeight: 46, alignItems: 'center', justifyContent: 'center', flexDirection: 'row',
    gap: 5, borderRadius: 8, paddingHorizontal: 9, backgroundColor: '#dfebdc' },
  watchText: { fontSize: 12, fontWeight: '800', color: '#28553a' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  option: { gap: 4, alignItems: 'center', minWidth: 76, padding: 7,
    borderRadius: 9, borderWidth: 1, borderColor: '#dccfb9' },
  optionName: { color: '#392c20', fontWeight: '800', fontSize: 12 },
  dim: { opacity: 0.45 },
  styleRow: { flexDirection: 'row', alignItems: 'center', padding: 11, gap: 9,
    borderRadius: 9, minHeight: 46, borderWidth: 1, borderColor: '#dccfb9' },
  active: { backgroundColor: '#e8f0df', borderColor: '#a8bc9c' },
  unavailable: { backgroundColor: '#f4eddf' },
  swatch: { width: 20, height: 20, borderRadius: 5 },
  styleName: { flex: 1, color: '#392c20', fontWeight: '800' },
  styleStatus: { color: '#554333', fontWeight: '600', fontSize: 12 },
});
