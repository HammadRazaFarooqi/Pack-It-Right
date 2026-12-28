import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ITEMS } from '../domain/items';
import type { ItemId } from '../domain/items';
import { size } from '../domain/rules';
import { Counter, Wall } from './Backdrop';
import { Art, Copy, FONT, ItemIcon } from './Kit';
import type { StageSize } from './Kit';
import { CELL } from './art/itemArt';
import type { Shop } from './art/shops';

/** The shop, with the customer standing between the wall and the counter. */
export function Backdrops({ shop, size: area, children }: { shop: Shop; size: StageSize; children: React.ReactNode }) {
  return <><Wall shop={shop} size={area} />{children}<Counter size={area} /></>;
}

/** One card on the belt, or the empty space its item left. */
export const BeltItem = memo(function BeltItem({ id, slot, rot, gone, hot, weight }: {
  id: ItemId; slot: { x: number; w: number }; rot: boolean; gone: boolean; hot: boolean; weight: boolean;
}) {
  const at = { position: 'absolute', left: slot.x, top: 667, width: slot.w, height: 66 } as const;
  if (gone) {
    return <Art xml={`<rect x="1.5" y="1.5" width="${slot.w - 3}" height="63" rx="14" fill="none" stroke="#7fc4c2" stroke-width="3" stroke-dasharray="8 7"/>`}
      box={`0 0 ${slot.w} 66`} w={slot.w} h={66} style={at} />;
  }
  const item = ITEMS[id], s = size(id, rot), k = Math.min((slot.w - 8) / (s.w * CELL), 50 / (s.h * CELL));
  return (
    <View pointerEvents="none" accessible accessibilityLabel={item.name} testID={`belt-${id}`} style={[at, styles.card, hot && { backgroundColor: '#ffe37a' }]}>
      <ItemIcon id={id} rot={rot} maxW={s.w * CELL * k} maxH={s.h * CELL * k} />
      {item.turns && <Art xml={TURN} box="0 0 24 24" w={24} h={24} style={{ position: 'absolute', left: -2, top: -6 }} />}
      {weight && <View style={[styles.kg, item.kg < 0 && { backgroundColor: '#1583bd' }]}><Text allowFontScaling={false} style={styles.kgText}>{item.kg}</Text></View>}
    </View>
  );
});

/** What this order asks for, with a tick once it is true. */
export function Goal({ ids, text, done, color }: { ids: ItemId[]; text: string; done: boolean; color: string }) {
  return (
    <View accessible accessibilityLabel={`${ids.map((id) => ITEMS[id].name).join(' and ')} ${text}${done ? ', done' : ''}`} style={[styles.goal, { backgroundColor: color }]}>
      {ids.map((id) => <ItemIcon key={id} id={id} maxW={32} maxH={36} />)}
      <Copy size={15} color="#fff">{text}</Copy>
      <Art xml={done ? '<circle cx="13" cy="13" r="13" fill="#2fae5b"/><path d="M7 13.5l4 4 8 -9" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'
        : '<circle cx="13" cy="13" r="11.5" fill="none" stroke="#8fd0cd" stroke-width="3" stroke-dasharray="6 4"/>'} box="0 0 26 26" w={26} h={26} />
    </View>
  );
}

export function WeightBar({ kg, limit, narrow }: { kg: number; limit: number; narrow: boolean }) {
  const over = kg > limit;
  return (
    <View accessible accessibilityLabel={`Bag weight ${kg} of ${limit}`} style={[styles.weight, { width: narrow ? 116 : 152 }]}>
      <View style={styles.track}><View style={{ width: `${Math.max(0, Math.min(100, kg / limit * 100))}%`, height: '100%', backgroundColor: over ? '#d92d20' : '#2fae5b' }} /></View>
      <Copy size={16} color={over ? '#b01d12' : '#5b3108'}>{kg} / {limit}</Copy>
    </View>
  );
}

const TURN = '<circle cx="12" cy="12" r="11" fill="#1b6fe0"/><path d="M7 13a5 5 0 1 1 3 4M6 8v5h5" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';

const styles = StyleSheet.create({
  card: { borderRadius: 15, backgroundColor: '#fffaf0', alignItems: 'center', justifyContent: 'center' },
  kg: { position: 'absolute', right: -1, top: -8, width: 24, height: 24, borderRadius: 12, backgroundColor: '#5b3108', alignItems: 'center', justifyContent: 'center' },
  kgText: { fontFamily: FONT.black, fontSize: 15, lineHeight: 20, color: '#fff' },
  goal: { height: 48, paddingLeft: 6, paddingRight: 12, borderRadius: 17, flexDirection: 'row', alignItems: 'center', gap: 6 },
  weight: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  track: { flex: 1, height: 16, borderRadius: 8, borderWidth: 3, borderColor: '#c98a45', backgroundColor: '#fff6e6', overflow: 'hidden' },
});
