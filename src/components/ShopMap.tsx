import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { getOrder } from '../domain/endless';
import { PER_SHOP } from '../domain/levels';
import type { Who } from '../domain/levels';
import { nextOrderNumber } from '../domain/progress';
import type { PlayerProgress } from '../domain/progress';
import { awning } from './Backdrop';
import { CoinPill } from './GameScreen';
import { Art, Chunky, Copy, Stage, Title } from './Kit';
import { person, STAR } from './art/peopleArt';
import { pageName, pageOf, shopFor, SHOPS } from './art/shops';

const TALL_HATS: Who[] = ['pirate', 'queen', 'wizard', 'teacher'];
const HOME = '<path d="M4 14L15 4l11 10M7 13v12h16V13" fill="none" stroke="#1f5f66" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>';
const HEIGHT = 724;

/** Every shop and its fifteen orders. */
export function ShopMap({ progress, savedNumber, onPlay, onHome }: {
  progress: PlayerProgress; savedNumber: number | null; onPlay: (number: number) => void; onHome: () => void;
}) {
  const next = nextOrderNumber(progress.stars), current = savedNumber ?? next;
  const [page, setPage] = useState(() => pageOf(current));
  const last = Math.max(SHOPS.length - 1, pageOf(next)), shop = shopFor(page);
  const numbers = Array.from({ length: PER_SHOP }, (_, i) => page * PER_SHOP + i + 1);
  const packed = numbers.filter((n) => progress.stars[n - 1]).length;
  return (
    <Stage color={shop.deep} height={HEIGHT}>{(area) => (
      <>
        <Art xml={awning(shop, area.side)} box={`${-area.side} 0 ${390 + area.side * 2} 82`} w={390 + area.side * 2} h={82} style={{ position: 'absolute', left: -area.side, top: 0 }} />
        <View style={styles.top}>
          <Chunky tone="white" edge={shop.edge} height={48} radius={16} style={{ width: 48 }} a11y="Home" onPress={onHome} testID="map-home">
            <Art xml={HOME} box="0 0 30 29" w={28} h={27} />
          </Chunky>
          <CoinPill coins={progress.coins} edge={shop.edge} />
        </View>
        <Title size={42} style={{ position: 'absolute', left: 16, right: 16, top: 92 }}>{progress.storeName || 'My shops'}</Title>
        <View style={styles.nav}>
          <Arrow label="Previous shop" text="‹" hidden={page === 0} onPress={() => setPage(page - 1)} />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Title size={27}>{pageName(page)}</Title>
            <Copy size={15} color="#fff">{packed} of {PER_SHOP} orders packed</Copy>
          </View>
          <Arrow label="Next shop" text="›" hidden={page >= last} onPress={() => setPage(page + 1)} />
        </View>
        <View style={styles.grid}>
          {numbers.map((n) => <OrderCard key={n} number={n} stars={progress.stars[n - 1] ?? 0} open={n <= next || !!progress.stars[n - 1]} current={n === current} onPress={() => onPlay(n)} />)}
        </View>
        <View style={[styles.bottom, { top: 616 + area.below / 2 }]}>
          <Chunky label={savedNumber ? `Continue order ${savedNumber}` : `Play order ${next}`} size={29} height={66} style={{ flex: 1 }} onPress={() => onPlay(current)} testID="play" />
        </View>
      </>
    )}</Stage>
  );
}

function Arrow({ label, text, hidden, onPress }: { label: string; text: string; hidden: boolean; onPress: () => void }) {
  if (hidden) return <View style={{ width: 50 }} />;
  return <Chunky tone="white" edge="#00000040" height={46} radius={16} style={{ width: 50 }} a11y={label} label={text} size={30} onPress={onPress} />;
}

const OrderCard = React.memo(function OrderCard({ number, stars, open, current, onPress }: {
  number: number; stars: number; open: boolean; current: boolean; onPress: () => void;
}) {
  const level = open ? getOrder(number).level : null;
  const top = !level ? 0 : level.who === 'kid' ? 48 : TALL_HATS.includes(level.who) ? -12 : -4;
  return (
    <Pressable disabled={!open} onPress={onPress} testID={`order-${number}`} accessibilityRole="button" accessibilityState={{ disabled: !open }}
      accessibilityLabel={`Order ${number}, ${level ? `${level.name}, ${stars} stars` : 'locked'}`}
      style={[styles.card, !open && styles.locked, current && { backgroundColor: '#ffe37a' }]}>
      <Title size={20} color={open ? '#123f42' : '#fff'}>{number}</Title>
      {level ? <Art xml={person(level.who, stars ? 'happy' : 'calm')} box={`-14 ${top} 158 150`} w={54} h={51} />
        : <Title size={34} style={{ lineHeight: 51 }}>?</Title>}
      {open && <Art xml={[0, 1, 2].map((k) => `<g transform="translate(${k * 100} 0)" fill="${k < stars ? '#ffb81c' : '#cfe3e1'}">${STAR}</g>`).join('')} box="0 0 300 95" w={54} h={17} />}
    </Pressable>
  );
}, (a, b) => a.number === b.number && a.stars === b.stars && a.open === b.open && a.current === b.current);

const styles = StyleSheet.create({
  top: { position: 'absolute', left: 16, right: 16, top: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nav: { position: 'absolute', left: 16, right: 16, top: 148, flexDirection: 'row', alignItems: 'center' },
  grid: { position: 'absolute', left: 16, right: 16, top: 220, flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { width: 63.6, height: 116, borderRadius: 18, backgroundColor: '#fff', borderBottomWidth: 5, borderColor: '#0000002e', alignItems: 'center', justifyContent: 'center', gap: 3 },
  locked: { backgroundColor: '#ffffff38', borderBottomWidth: 0 },
  bottom: { position: 'absolute', left: 16, right: 16, top: 616, flexDirection: 'row', gap: 12 },
});
