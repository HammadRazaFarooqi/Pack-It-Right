import React from 'react';
import { Easing, Image, StyleSheet, Text, View } from 'react-native';
import { customerOf } from '../domain/endless';
import type { ItemId } from '../domain/items';
import type { Who } from '../domain/levels';
import { orderToPlay, starsMissing, totalStars } from '../domain/progress';
import type { PlayerProgress } from '../domain/progress';
import { Wall } from './Backdrop';
import { CoinPill, StarPill } from './GameScreen';
import { Art, Chunky, Copy, FONT, Stage, Title } from './Kit';
import { Mascot } from './Mascot';
import { Moving } from './Moving';
import { person } from './art/peopleArt';
import { pageName, pageOf, shopFor, SHOPS } from './art/shops';

const LOGO = require('../../assets/branding/logo.png');
/** What the bag on the counter holds in each shop. */
const PACKED: ItemId[][] = [['milk', 'juice', 'apples'], ['lolly', 'coffee', 'tub'], ['robot', 'balloon', 'teddy']];
const CROWD: Who[] = ['granny', 'kid', 'penguin', 'astro'];

const GEAR = '<circle cx="13" cy="13" r="7" fill="none" stroke="#1f5f66" stroke-width="5"/><path d="M13 1v5M13 20v5M1 13h5M20 13h5M4.5 4.5l3.5 3.5M18 18l3.5 3.5M21.5 4.5L18 8M8 18l-3.5 3.5" stroke="#1f5f66" stroke-width="4" stroke-linecap="round"/>';
const LIST = '<rect x="8" y="6" width="28" height="35" rx="5" fill="#fff" stroke="#7a4b00" stroke-width="3.5"/><rect x="15" y="2" width="14" height="9" rx="3" fill="#ff7d6b" stroke="#7a4b00" stroke-width="3"/><path d="M14 19l2.5 2.5L20 17M14 30l2.5 2.5L20 28M25 20h6M25 31h6" stroke="#7a4b00" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
const BAG = '<path d="M14 15v-3a8 8 0 0 1 16 0v3" fill="none" stroke="#7a4b00" stroke-width="4" stroke-linecap="round"/><path d="M8 15h28l-2 22a4 4 0 0 1 -4 4H14a4 4 0 0 1 -4 -4Z" fill="#fff" stroke="#7a4b00" stroke-width="3.5" stroke-linejoin="round"/><path d="M16 25v1M28 25v1M17 31q5 4 10 0" stroke="#7a4b00" stroke-width="3" stroke-linecap="round" fill="none"/>';
const GIFT = '<path d="M22 13C12 1 5 9 22 13C39 9 32 1 22 13" fill="#d3264f" stroke="#7a4b00" stroke-width="3"/><rect x="5" y="13" width="34" height="9" rx="2" fill="#fff" stroke="#7a4b00" stroke-width="3.5"/><path d="M8 22h28v16a3 3 0 0 1 -3 3H11a3 3 0 0 1 -3 -3Z" fill="#fff" stroke="#7a4b00" stroke-width="3.5"/><rect x="19" y="13" width="6" height="28" fill="#d3264f"/>';

/** The first screen: logo, a shop full of customers, and one big Play button. */
export function HomeScreen({ progress, savedNumber, bonusAvailable, bonusBusy, onDailyBonus, onPlay, onOrders, onStudio, onSettings }: {
  progress: PlayerProgress; savedNumber: number | null; bonusAvailable: boolean; bonusBusy: boolean;
  onDailyBonus: () => void; onPlay: (number: number) => void; onOrders: () => void; onStudio: () => void; onSettings: () => void;
}) {
  const current = savedNumber ?? orderToPlay(progress.stars), page = pageOf(current), shop = shopFor(page);
  const still = progress.settings.reducedMotion, stars = totalStars(progress.stars), missing = savedNumber ? 0 : starsMissing(progress.stars);
  const guest = customerOf(current).who, friend = CROWD.filter((who) => who !== guest)[page % 3];
  const started = stars > 0 || savedNumber !== null;
  return (
    <Stage color={shop.wall}>{(area) => (
      <>
        <Wall shop={shop} size={area} />
        <Moving still={still} ms={520} easing={Easing.out(Easing.back(1.6))} path={{ scale: [0.6, 1], opacity: [0, 1] }} style={styles.logo}>
          <Image source={LOGO} accessibilityLabel="Pack It Right" style={{ width: 318, height: 175 }} />
        </Moving>

        <Moving still={still} loop ms={2600} path={{ y: [0, -7, 0] }} style={{ position: 'absolute', left: -14, top: 282 }}>
          <Art xml={person(guest, 'happy')} box="-40 -40 210 500" w={189} h={450} />
        </Moving>
        <Moving still={still} loop ms={3100} path={{ y: [-6, 0, -6] }} style={{ position: 'absolute', left: 215, top: 282 }}>
          <Art xml={person(friend, 'happy')} box="-40 -40 210 500" w={189} h={450} />
        </Moving>
        <View pointerEvents="none" style={[styles.counter, { left: -area.side, right: -area.side, bottom: -area.below }]} />
        <Art xml='<ellipse cx="110" cy="12" rx="110" ry="12" fill="#c98a45" fill-opacity="0.45"/>' box="0 0 220 24" w={220} h={24} style={{ position: 'absolute', left: 85, top: 598 }} />
        <Moving still={still} loop ms={2200} path={{ at: [0, 0.25, 0.5, 0.75, 1], scaleX: [1.2, 1.17, 1.2, 1.23, 1.2], scaleY: [1.2, 1.24, 1.2, 1.17, 1.2] }} origin="50% 100%"
          style={{ position: 'absolute', left: 115, top: 451, width: 160, height: 160 }}>
          <Mascot items={PACKED[page % SHOPS.length]} theme={progress.activeTheme} decoration={progress.bagDecoration} name={progress.storeName} drop={!still} />
        </Moving>

        <View style={styles.top}>
          <Chunky tone="white" edge={shop.edge} height={48} radius={16} style={{ width: 48 }} a11y="Settings" onPress={onSettings} testID="settings">
            <Art xml={GEAR} box="0 0 26 26" w={26} h={26} />
          </Chunky>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {stars > 0 && <StarPill stars={stars} edge={shop.edge} />}
            <CoinPill coins={progress.coins} edge={shop.edge} />
          </View>
        </View>

        <View style={{ position: 'absolute', left: 38, right: 38, top: 628 + area.below * 0.4 }}>
          <Chunky height={78} radius={30} a11y={`Play order ${current}`} onPress={() => onPlay(current)} testID="play">
            <Art xml='<path d="M5 3L31 19L5 35Z" fill="#fff" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>' box="0 0 36 38" w={36} h={38} />
            <View>
              <Title size={started ? 34 : 42} style={{ textAlign: 'left' }}>{started ? (savedNumber ? 'Continue' : 'Play') : 'Play'}</Title>
              {started && <Copy size={15} color="#fff" style={{ marginTop: -3 }}>{missing ? `Get ${missing} more ${missing === 1 ? 'star' : 'stars'}` : `Order ${current}`}</Copy>}
            </View>
          </Chunky>
        </View>
        <View style={[styles.menu, { top: 728 + area.below * 0.7 }]}>
          <MenuButton icon={LIST} label="Orders" onPress={onOrders} testID="orders" />
          <MenuButton icon={BAG} label="Bag Studio" onPress={onStudio} testID="studio" />
          <MenuButton icon={GIFT} label={bonusBusy ? 'Opening…' : bonusAvailable ? 'Free coins' : 'Tomorrow'} disabled={!bonusAvailable || bonusBusy} badge={bonusAvailable && !bonusBusy}
            onPress={onDailyBonus} testID="bonus" a11y={bonusAvailable ? 'Daily bonus: free coins' : 'Daily bonus claimed'} />
        </View>
      </>
    )}</Stage>
  );
}

function MenuButton({ icon, label, badge, disabled, onPress, testID, a11y }: {
  icon: string; label: string; badge?: boolean; disabled?: boolean; onPress: () => void; testID: string; a11y?: string;
}) {
  return (
    <View style={{ width: 104, alignItems: 'center' }}>
      <Chunky tone="gold" height={62} radius={22} style={{ width: 78 }} a11y={a11y ?? label} disabled={disabled} onPress={onPress} testID={testID}>
        <Art xml={icon} box="0 0 44 44" w={44} h={44} />
      </Chunky>
      {badge && <View pointerEvents="none" style={styles.badge}><Text allowFontScaling={false} style={styles.badgeText}>!</Text></View>}
      <Copy size={15} color="#5b3108" style={{ marginTop: 1 }}>{label}</Copy>
    </View>
  );
}

const styles = StyleSheet.create({
  logo: { position: 'absolute', left: 36, top: 88 },
  top: { position: 'absolute', left: 16, right: 16, top: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  counter: { position: 'absolute', top: 560, backgroundColor: '#ffd9a0', borderTopWidth: 10, borderColor: '#fff0d2' },
  menu: { position: 'absolute', left: 24, right: 24, flexDirection: 'row', justifyContent: 'space-between' },
  badge: { position: 'absolute', right: 8, top: -8, width: 26, height: 26, borderRadius: 13, backgroundColor: '#d3264f', alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: FONT.black, fontSize: 17, lineHeight: 22, color: '#fff' },
});
