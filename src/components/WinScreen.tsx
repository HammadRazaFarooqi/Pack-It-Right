import React from 'react';
import { Easing, View } from 'react-native';
import { PER_SHOP } from '../domain/levels';
import type { Order } from '../domain/endless';
import { ITEMS } from '../domain/items';
import { nextOrderNumber, starsMissing, starsNeeded, totalStars } from '../domain/progress';
import type { PlayerProgress } from '../domain/progress';
import { ClosedBag } from './ClosedBag';
import { Art, Chunky, Coin, Copy, ItemIcon, Sheet, Stage, Title } from './Kit';
import { Moving } from './Moving';
import { person, PEOPLE, star } from './art/peopleArt';
import { pageName, pageOf } from './art/shops';

export interface Win { earned: number; gain: number }

const RAYS = '<path d="M0 0L-60 -900H60ZM0 0L450 -900L700 -620ZM0 0L1000 -330V-40ZM0 0L1000 260L520 400ZM0 0L-450 -900L-700 -620ZM0 0L-1000 -330V-40ZM0 0L-1000 260L-520 400Z" fill="#33beb0"/>';
const STARS = [{ x: 50, y: 52, k: 0.92, r: '-14deg' }, { x: 131, y: 12, k: 1.28, r: '0deg' }, { x: 248, y: 52, k: 0.92, r: '14deg' }];

export function WinScreen({ order, win, progress, busy, onNext, onReplay, onHome }: {
  order: Order; win: Win; progress: PlayerProgress; busy: boolean; onNext: () => void; onReplay: () => void; onHome: () => void;
}) {
  const lv = order.level, still = progress.settings.reducedMotion, page = pageOf(order.number);
  const at = (order.number - 1) % PER_SHOP + 1, togo = PER_SHOP - at;
  const total = totalStars(progress.stars), needed = starsNeeded((page + 1) * PER_SHOP + 1), missing = starsMissing(progress.stars);
  const isNew = nextOrderNumber(progress.stars) === order.number + 1 && !togo && !missing;
  const next = pageName(page + 1);
  const peek = [...new Set(lv.items)].sort((a, b) => ITEMS[b].h - ITEMS[a].h).slice(0, 3);
  return (
    <Stage color="#17a99c">{(area) => {
      const w = 390 + area.side * 2, h = 844 + area.below;
      return (
        <>
          <Art xml={RAYS} box={`${-195 - area.side} -350 ${w} ${h}`} w={w} h={h} style={{ position: 'absolute', left: -area.side, top: 0 }} />
          {STARS.map(({ x, y, k, r }, i) => (
            <View key={i} style={{ position: 'absolute', left: x, top: y, transform: [{ rotate: r }] }}>
              <Moving still={still} ms={450} delay={100 + i * 180} easing={Easing.out(Easing.back(2))} path={{ scale: [0, 1], rotate: ['-60deg', '0deg'] }}>
                <Art xml={star(i < win.earned)} box="-4 -4 108 104" w={108 * k} h={104 * k} />
              </Moving>
            </View>
          ))}
          <Title size={44} shadow="#0b6f68" style={{ position: 'absolute', left: 0, right: 0, top: 158 }}>{['Phew, done!', 'Nice pack!', 'Perfect pack!'][win.earned - 1]}</Title>
          <Art xml='<ellipse cx="175" cy="22" rx="175" ry="22" fill="#0d7f77"/>' box="0 0 350 44" w={350} h={44} style={{ position: 'absolute', left: 20, top: 490 }} />
          <Art xml={person(lv.who, 'happy')} box="-40 -40 210 300" w={269} h={384} style={{ position: 'absolute', left: -25, top: 189 }} />
          <Moving still={still} loop ms={1800} path={{ rotate: ['-2.5deg', '2.5deg', '-2.5deg'] }} origin="50% 0" style={{ position: 'absolute', left: 194, top: 346, width: 160, height: 160 }}>
            <View style={{ position: 'absolute', left: 8, right: 8, bottom: 148, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around' }}>
              {peek.map((id) => <ItemIcon key={id} id={id} maxW={48} maxH={92} />)}
            </View>
            <ClosedBag theme={progress.activeTheme} decoration={progress.bagDecoration} storeName={progress.storeName} />
          </Moving>
          <Art xml={`<path d="M20 60q36 34 92 -34" stroke="${PEOPLE[lv.who].sleeve}" stroke-width="26" fill="none" stroke-linecap="round"/><circle cx="115" cy="22" r="16" fill="${PEOPLE[lv.who].skin}"/>`}
            box="0 0 140 90" w={140} h={90} style={{ position: 'absolute', left: 130, top: 380 }} />
          <Coin style={{ position: 'absolute', left: 20, top: 420 }} /><Coin style={{ position: 'absolute', left: 346, top: 262 }} />

          <Sheet size={area} still={still} height={330} style={{ paddingTop: 42 }}>
            <View accessible accessibilityLabel={`${win.gain} coins earned`} style={{ position: 'absolute', top: -31, alignSelf: 'center', height: 64, paddingLeft: 14, paddingRight: 24, borderRadius: 32, backgroundColor: '#fff', borderBottomWidth: 5, borderColor: '#e3c999', flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Coin size={42} /><Title size={36} color="#7a4b00">+{win.gain}</Title>
            </View>
            <View style={{ flex: 1, justifyContent: 'center', gap: 8 }}>
              <Copy size={19} lines={2} style={{ textAlign: 'center' }}>“{lv.thanks}”</Copy>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Copy size={15}>{next}</Copy>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Copy size={15}>{togo ? `${togo} to go` : missing ? 'Not yet' : 'Open now!'}</Copy>
                  <Art xml={star(true)} box="-4 -4 108 104" w={20} h={19} /><Copy size={15} color={total >= needed ? '#1c7f40' : undefined}>{total} / {needed}</Copy>
                </View>
              </View>
              <View style={{ height: 20, borderRadius: 10, backgroundColor: '#f1d9b2', overflow: 'hidden' }}>
                <View style={{ width: `${Math.min(at / PER_SHOP, total / needed) * 100}%`, height: '100%', borderRadius: 10, backgroundColor: '#ff6fab', borderTopWidth: 5, borderColor: '#ffa9cd' }} />
              </View>
            </View>
            <Chunky label={missing ? `Get ${missing} more ${missing === 1 ? 'star' : 'stars'}` : isNew ? 'See the new orders' : 'Next customer'} disabled={busy} onPress={onNext} testID="next" />
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 10 }}>
              <Chunky tone="gold" font="black" size={18} height={50} radius={20} label="Play it again" disabled={busy} onPress={onReplay} style={{ flex: 1 }} testID="replay" />
              <Chunky tone="gold" font="black" size={18} height={50} radius={20} label="Home" disabled={busy} onPress={onHome} style={{ flex: 1 }} testID="win-home" />
            </View>
          </Sheet>
        </>
      );
    }}</Stage>
  );
}
