import React from 'react';
import { View } from 'react-native';
import { ITEMS } from '../domain/items';
import type { ItemId } from '../domain/items';
import type { Who } from '../domain/levels';
import { awning } from './Backdrop';
import { Art, Chunky, Copy, Stage, Title } from './Kit';
import { CELL, drawBroken, drawDino, drawItem, FROST } from './art/itemArt';
import { person } from './art/peopleArt';
import { SHOPS, shopFor } from './art/shops';

function picture(list: [ItemId, number, number][], ok: boolean): string {
  const cells = [0, 1, 2, 3].map((k) => `<rect x="${k % 2 * CELL + 2}" y="${(k >> 1) * CELL + 2}" width="58" height="58" rx="10" fill="#b87238"/>`).join('');
  return `<rect x="-6" y="-6" width="136" height="136" rx="18" fill="#9a5a26"/>${cells}${list.map(([id, col, row]) =>
    `<g transform="translate(${col * CELL} ${CELL - row * CELL})">${id === 'dino' && ok ? drawDino('happy')
      : ITEMS[id].frozen ? (ok ? drawItem(id, false) + FROST : drawBroken(id, false))
      : drawItem(id, false, id === 'dino' ? 'scared' : 'happy')}</g>`).join('')}`;
}
const mark = (ok: boolean) => `<circle cx="15" cy="15" r="15" fill="${ok ? '#2fae5b' : '#d92d20'}"/><path d="${ok ? 'M8 15.5l5 5 9 -11' : 'M10 10l10 10M20 10L10 20'}" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;

/** Shown once before the first order of a new shop: its rule broken, and its rule kept. */
export function ShopOpening({ page, who, onOpen }: { page: number; who: Who; onOpen: () => void }) {
  const shop = shopFor(page), extra = page >= SHOPS.length, rule = extra ? undefined : shop.rule;
  return (
    <Stage color={shop.deep}>{(area) => (
      <>
        <Art xml={awning(shop, area.side)} box={`${-area.side} 0 ${390 + area.side * 2} 82`} w={390 + area.side * 2} h={82} style={{ position: 'absolute', left: -area.side, top: 0 }} />
        <View style={{ flex: 1, paddingTop: 110, paddingHorizontal: 22, paddingBottom: 22, gap: 14, alignItems: 'center' }}>
          <Copy size={21} color="#fff">{extra ? 'You opened every shop!' : 'New shop!'}</Copy>
          <Title size={46}>{extra ? 'New orders, every day' : shop.name}</Title>
          {rule && <View style={{ flexDirection: 'row', gap: 14, marginTop: 6 }}>
            {[false, true].map((ok) => (
              <View key={String(ok)} style={{ flex: 1, alignItems: 'center', gap: 5, backgroundColor: '#fff6e6', borderRadius: 24, paddingVertical: 12 }}>
                <Art xml={picture(ok ? rule.good : rule.bad, ok)} box="-6 -6 136 136" w={136} h={136} />
                <Art xml={mark(ok)} box="0 0 30 30" w={30} h={30} />
                <Copy size={18}>{rule.labels[Number(ok)]}</Copy>
              </View>
            ))}
          </View>}
          <Copy size={22} color="#fff" style={{ textAlign: 'center' }}>{rule ? rule.text : 'There is always one more customer. Every order after this one is brand new.'}</Copy>
          <View style={{ flex: 1, width: '100%', overflow: 'hidden', alignItems: 'center' }}>
            <Art xml={person(who, 'happy')} box="-40 -40 210 490" w={210} h={490} />
          </View>
          <Chunky label={extra ? 'Next customer' : 'Open the shop'} onPress={onOpen} style={{ alignSelf: 'stretch', marginTop: -14 }} testID="enter" />
        </View>
      </>
    )}</Stage>
  );
}
