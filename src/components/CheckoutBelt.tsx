import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { Barcode, Check } from 'lucide-react-native';
import { formatPrice, groceryPrice } from '../domain/checkout';
import { getGrocerySpec } from '../domain/catalog';
import type { OrderItemEntry } from '../domain/types';
import { GroceryArt } from './art/GroceryArt';

interface Props {
  item?: OrderItemEntry;
  scanned: number;
  total: number;
  disabled: boolean;
  reducedMotion: boolean;
  onScan: (id: string) => void;
}

export const CheckoutBelt = React.memo(function CheckoutBelt({
  item, scanned, total, disabled, reducedMotion, onScan,
}: Props) {
  const entry = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!item || reducedMotion) {
      entry.setValue(1);
      return;
    }
    entry.setValue(0);
    const animation = Animated.timing(entry, {
      toValue: 1, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [entry, item, reducedMotion]);

  const name = item ? getGrocerySpec(item.specId).shortName : '';
  const position = entry.interpolate({ inputRange: [0, 1], outputRange: [-82, 0] });

  return (
    <View style={styles.belt}>
      <View pointerEvents="none" style={styles.treads}>
        {Array.from({ length: 34 }, (_, index) => <View key={index} style={styles.tread} />)}
      </View>
      {item ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Scan ${name}`}
          disabled={disabled} onPress={() => onScan(item.instanceId)} style={styles.control}>
          <View style={styles.itemTrack} pointerEvents="none">
            <Animated.View style={[styles.package, { transform: [{ translateX: position }] }]}>
              <GroceryArt specId={item.specId} width={49} height={38} showShadow={false} />
            </Animated.View>
          </View>
          <View style={styles.readout}>
            <Text style={styles.name} numberOfLines={1}>{name}</Text>
            <Text style={styles.price}>{formatPrice(groceryPrice(item.specId))}</Text>
          </View>
          <View style={styles.scan}>
            <Barcode size={18} color="#edffef" />
            <Text style={styles.scanText}>Scan · {scanned}/{total}</Text>
          </View>
        </Pressable>
      ) : (
        <View style={styles.done}>
          <Check size={15} color="#93d8a3" />
          <Text style={styles.price}>{total}/{total} scanned</Text>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  belt: { overflow: 'hidden', backgroundColor: '#252e2d', borderTopWidth: 2, borderColor: '#141d19' },
  treads: { ...StyleSheet.absoluteFill, flexDirection: 'row', gap: 15, opacity: 0.34 },
  tread: { width: 9, height: '100%', backgroundColor: '#44534f', transform: [{ skewX: '-14deg' }] },
  control: { flexDirection: 'row', alignItems: 'center', minHeight: 54, paddingHorizontal: 12, gap: 8 },
  itemTrack: { width: 61, height: 44, overflow: 'hidden', justifyContent: 'center' },
  package: { width: 52, height: 40, alignItems: 'center', justifyContent: 'center' },
  readout: { flex: 1 },
  name: { color: '#fff7df', fontSize: 14, fontWeight: '800' },
  price: { color: '#c8dfcc', fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  scan: { flexDirection: 'row', gap: 6, alignItems: 'center', borderRadius: 8, borderBottomWidth: 2,
    borderColor: '#154522', backgroundColor: '#316842', paddingHorizontal: 12, minHeight: 38 },
  scanText: { color: '#edffef', fontWeight: '800', fontSize: 13 },
  done: { minHeight: 28, flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 13 },
});
