import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { customerOf } from '../domain/endless';
import { PER_SHOP } from '../domain/levels';
import type { Who } from '../domain/levels';
import { isOpen, lastOrderShown, ORDER_SET, orderToPlay, starsMissing, starsNeeded, totalStars } from '../domain/progress';
import type { PlayerProgress } from '../domain/progress';
import { awning } from './Backdrop';
import { CoinPill, StarPill } from './GameScreen';
import { Art, Chunky, Copy, Stage, Title } from './Kit';
import { person, star, STAR } from './art/peopleArt';
import { pageName, pageOf, shopFor } from './art/shops';

const TALL_HATS: Who[] = ['pirate', 'queen', 'wizard', 'teacher'];
const HOME = '<path d="M4 14L15 4l11 10M7 13v12h16V13" fill="none" stroke="#1f5f66" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>';
const HEIGHT = 724;

const LOCK = '<path d="M14 27v-9a16 16 0 0 1 32 0v9" fill="none" stroke="#fff6e6" stroke-width="8"/><rect x="4" y="27" width="52" height="42" rx="11" fill="#ffd23c"/><path d="M4 58h52a11 11 0 0 1 -11 11H15a11 11 0 0 1 -11 -11Z" fill="#c98a00"/><circle cx="30" cy="44" r="6" fill="#5b3600"/><rect x="27" y="45" width="6" height="12" rx="3" fill="#5b3600"/>';

/** The orders, fifteen to a page and sixty to a set. After the last page comes the lock to the next set. */
export function OrderMap({ progress, savedNumber, onPlay, onHome }: {
  progress: PlayerProgress; savedNumber: number | null; onPlay: (number: number) => void; onHome: () => void;
}) {
  const { stars } = progress, total = totalStars(stars), missing = starsMissing(stars);
  const current = savedNumber ?? orderToPlay(stars), shown = lastOrderShown(stars), more = shown / PER_SHOP;
  const [page, setPage] = useState(() => pageOf(current));
  const shop = shopFor(page), locked = page === more;
  const numbers = Array.from({ length: PER_SHOP }, (_, i) => page * PER_SHOP + i + 1);
  const packed = numbers.filter((n) => stars[n - 1]).length, needed = starsNeeded(numbers[0]);
  return (
    <Stage color={shop.deep} height={HEIGHT}>{(area) => (
      <>
        <Art xml={awning(shop, area.side)} box={`${-area.side} 0 ${390 + area.side * 2} 82`} w={390 + area.side * 2} h={82} style={{ position: 'absolute', left: -area.side, top: 0 }} />
        <View style={styles.top}>
          <Chunky tone="white" edge={shop.edge} height={48} radius={16} style={{ width: 48 }} a11y="Home" onPress={onHome} testID="map-home">
            <Art xml={HOME} box="0 0 30 29" w={28} h={27} />
          </Chunky>
          <View style={{ flexDirection: 'row', gap: 8 }}><StarPill stars={total} edge={shop.edge} /><CoinPill coins={progress.coins} edge={shop.edge} /></View>
        </View>
        <Title size={42} style={{ position: 'absolute', left: 16, right: 16, top: 90 }}>Orders</Title>
        <View style={styles.nav}>
          <Arrow label="Earlier orders" text="‹" hidden={page === 0} onPress={() => setPage(page - 1)} testID="map-back" />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Title size={27}>{locked ? `${shown + 1} to ${shown + ORDER_SET}` : pageName(page)}</Title>
            {!locked && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              {total < needed && !packed
                ? <><Copy size={15} color="#ffe37a">Opens with {needed}</Copy><SmallStar /><Copy size={15} color="#ffe37a">You have {total}</Copy></>
                : <><Copy size={15} color="#fff">{packed} of {PER_SHOP} packed</Copy><SmallStar /><Copy size={15} color="#fff">{totalStars(numbers.map((n) => stars[n - 1] ?? 0))} of {PER_SHOP * 3}</Copy></>}
            </View>}
          </View>
          <Arrow label="Later orders" text="›" hidden={locked} onPress={() => setPage(page + 1)} testID="map-on" />
        </View>
        {locked ? (
          <View style={styles.more} testID="more-orders">
            <Art xml={LOCK} box="0 0 60 70" w={96} h={112} />
            <Title size={32}>Complete to unlock more</Title>
            <Goal label="Orders packed" value={Math.min(shown, stars.filter(Boolean).length)} of={shown} color="#ff6fab" />
            <Goal label="Stars" value={total} of={starsNeeded(shown + 1)} color="#ffd23c" />
          </View>
        ) : (
          <View style={styles.grid}>
            {numbers.map((n) => <OrderCard key={n} number={n} stars={stars[n - 1] ?? 0} open={isOpen(stars, n)} current={n === current} onPress={() => onPlay(n)} />)}
          </View>
        )}
        <View style={[styles.bottom, { top: 616 + area.below / 2 }]}>
          <Chunky label={savedNumber ? `Continue order ${savedNumber}` : missing ? `Get ${missing} more ${missing === 1 ? 'star' : 'stars'}` : `Play order ${current}`} size={29} height={66} style={{ flex: 1 }} onPress={() => onPlay(current)} testID="play" />
        </View>
      </>
    )}</Stage>
  );
}

const SmallStar = () => <Art xml={star(true)} box="-4 -4 108 104" w={20} h={19} />;

function Goal({ label, value, of, color }: { label: string; value: number; of: number; color: string }) {
  return (
    <View style={{ alignSelf: 'stretch', gap: 5 }} accessible accessibilityLabel={`${label} ${value} of ${of}`}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Copy color="#fff">{label}</Copy><Copy color="#fff">{value} / {of}</Copy></View>
      <View style={{ height: 20, borderRadius: 10, backgroundColor: '#ffffff38', overflow: 'hidden' }}>
        <View style={{ width: `${Math.min(100, value / of * 100)}%`, height: '100%', borderRadius: 10, backgroundColor: color }} />
      </View>
    </View>
  );
}

function Arrow({ label, text, hidden, onPress, testID }: { label: string; text: string; hidden: boolean; onPress: () => void; testID: string }) {
  if (hidden) return <View style={{ width: 50 }} />;
  return <Chunky tone="white" edge="#00000040" height={46} radius={16} style={{ width: 50 }} a11y={label} label={text} size={30} onPress={onPress} testID={testID} />;
}

const OrderCard = React.memo(function OrderCard({ number, stars, open, current, onPress }: {
  number: number; stars: number; open: boolean; current: boolean; onPress: () => void;
}) {
  const level = open ? customerOf(number) : null;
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
  more: { position: 'absolute', left: 34, right: 34, top: 214, height: 376, alignItems: 'center', justifyContent: 'center', gap: 18 },
  bottom: { position: 'absolute', left: 16, right: 16, top: 616, flexDirection: 'row', gap: 12 },
});
