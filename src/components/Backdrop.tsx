import React, { memo } from 'react';
import { View } from 'react-native';
import { Art, STAGE_H, STAGE_W } from './Kit';
import type { StageSize } from './Kit';
import type { Shop } from './art/shops';

const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);

/** The striped shade along the top. It keeps its pattern into the spare room of wide screens. */
export function awning(shop: Shop, side: number): string {
  const first = Math.floor(-side / 65) - 1, last = Math.ceil((STAGE_W + side) / 65) + 1;
  return range(first, last).map((i) => `<path d="M${i * 65} 0h65v64a32.5 16 0 0 1 -65 0Z" fill="${i % 2 ? shop.awning : '#fff4e4'}"/>`).join('');
}

/** Wall, shelves and awning, drawn behind the customer. */
export const Wall = memo(function Wall({ shop, size: { side } }: { shop: Shop; size: StageSize }) {
  const w = STAGE_W + side * 2;
  const xml = `<g fill="${shop.shelf}"><rect x="${-side}" y="150" width="${w}" height="10"/><rect x="${-side}" y="252" width="${w}" height="10"/>${shop.decor}</g>${awning(shop, side)}`;
  return <Art xml={xml} box={`${-side} 0 ${w} 270`} w={w} h={270} style={{ position: 'absolute', left: -side, top: 0 }} />;
});

/** The counter and the belt, drawn in front of the customer. */
export function Counter({ size: { side, below } }: { size: StageSize }) {
  const wide = { position: 'absolute', left: -side, right: -side } as const;
  return (
    <>
      <View pointerEvents="none" style={[wide, { top: 560, height: STAGE_H - 560 + below, backgroundColor: '#ffd9a0', borderTopWidth: 10, borderColor: '#fff0d2' }]} />
      <View pointerEvents="none" style={[wide, { top: 656, height: 88, backgroundColor: '#1f5f66', borderTopWidth: 7, borderBottomWidth: 7, borderColor: '#12444a' }]} />
    </>
  );
}
