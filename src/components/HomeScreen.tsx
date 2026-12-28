import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { getOrder } from '../domain/endless';
import { PER_SHOP } from '../domain/levels';
import type { Who } from '../domain/levels';
import { nextOrderNumber } from '../domain/progress';
import type { PlayerProgress } from '../domain/progress';
import { awning } from './Backdrop';
import { CoinPill } from './GameScreen';
import { DailyBonus } from './DailyBonus';
import { Art, Chunky, Copy, Stage, Title } from './Kit';
import { person, STAR } from './art/peopleArt';
import { pageName, pageOf, shopFor, SHOPS } from './art/shops';

const TALL_HATS: Who[] = ['pirate', 'queen', 'wizard', 'teacher'];
const GEAR = '<circle cx="13" cy="13" r="7" fill="none" stroke="#1f5f66" stroke-width="5"/><path d="M13 1v5M13 20v5M1 13h5M20 13h5M4.5 4.5l3.5 3.5M18 18l3.5 3.5M21.5 4.5L18 8M8 18l-3.5 3.5" stroke="#1f5f66" stroke-width="4" stroke-linecap="round"/>';
const BAG = '<path d="M10 13v-3a8 8 0 0 1 16 0v3" fill="none" stroke="#7a4b00" stroke-width="4" stroke-linecap="round"/><path d="M4 13h28l-2 20a3 3 0 0 1 -3 3H9a3 3 0 0 1 -3 -3Z" fill="#fff" stroke="#7a4b00" stroke-width="3.5" stroke-linejoin="round"/><path d="M12 22v1M24 22v1M13 27q5 4 10 0" stroke="#7a4b00" stroke-width="3" stroke-linecap="round" fill="none"/>';
const HEIGHT = 724;

export function HomeScreen({ progress, savedNumber, bonusAvailable, bonusBusy, onDailyBonus, onPlay, onStudio, onSettings }: {
  progress: PlayerProgress; savedNumber: number | null; bonusAvailable: boolean; bonusBusy: boolean;
  onDailyBonus: () => void; onPlay: (number: number) => void; onStudio: () => void; onSettings: () => void;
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
          <Chunky tone="white" edge={shop.edge} height={48} radius={16} style={{ width: 48 }} a11y="Settings" onPress={onSettings} testID="settings">
            <Art xml={GEAR} box="0 0 26 26" w={26} h={26} />
          </Chunky>
          <DailyBonus available={bonusAvailable} busy={bonusBusy} reducedMotion={progress.settings.reducedMotion} onPress={onDailyBonus} />
          <CoinPill coins={progress.coins} edge={shop.edge} />
        </View>
        <Title size={42} style={{ position: 'absolute', left: 16, right: 16, top: 92 }}>{progress.storeName || 'Pack It Right'}</Title>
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
          <Chunky tone="gold" height={66} radius={21} style={{ width: 66 }} a11y="Bag Studio" onPress={onStudio} testID="studio">
            <Art xml={BAG} box="0 0 36 38" w={38} h={40} />
          </Chunky>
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
