import React from 'react';
import { Easing, View } from 'react-native';
import type { BagDecoration, CosmeticBagTheme } from '../domain/customization';
import type { ItemId } from '../domain/items';
import { ClosedBag } from './ClosedBag';
import { ItemIcon } from './Kit';
import { Moving } from './Moving';

// Where each item stands behind the bag's front: left edge, width, and height showing above the rim.
const SPOTS = [{ left: 10, w: 56, h: 100, up: 66, turn: '-7deg' }, { left: 92, w: 62, h: 92, up: 52, turn: '8deg' }, { left: 48, w: 66, h: 60, up: 34, turn: '0deg' }];

/** The smiling bag, 160 x 160, with three items in it. With drop, they fall in one after another. */
export function Mascot({ items, theme = 'classic_kraft', decoration = { text: '' }, name = '', drop = false }: {
  items: ItemId[]; theme?: CosmeticBagTheme; decoration?: BagDecoration; name?: string; drop?: boolean;
}) {
  return (
    <View style={{ width: 160, height: 160 }}>
      {items.slice(0, 3).map((id, i) => {
        const spot = SPOTS[i];
        return (
          <Moving key={id} still={!drop} ms={620} delay={120 + i * 330} easing={Easing.bounce} path={{ y: [-520, 0] }}
            style={{ position: 'absolute', left: spot.left, top: -spot.up }}>
            <View style={{ transform: [{ rotate: spot.turn }] }}><ItemIcon id={id} maxW={spot.w} maxH={spot.h} /></View>
          </Moving>
        );
      })}
      <View style={{ position: 'absolute', left: 0, top: 0 }}><ClosedBag theme={theme} decoration={decoration} storeName={name} /></View>
    </View>
  );
}
