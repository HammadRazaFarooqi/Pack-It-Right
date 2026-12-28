import React, { memo, useMemo, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { StyleProp, TextStyle, ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { ITEMS } from '../domain/items';
import type { ItemId } from '../domain/items';
import { CELL, drawItem } from './art/itemArt';

export const FONT = { title: 'LilitaOne', bold: 'NunitoExtraBold', black: 'NunitoBlack' };
export const INK = '#123f42';
export const native = Platform.OS !== 'web';

const DEFS: Record<string, string> = {
  gMilk: '<linearGradient id="gMilk" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#d3e6fb"/></linearGradient>',
  gBlue: '<linearGradient id="gBlue" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#3fa4ff"/><stop offset="1" stop-color="#1b6fe0"/></linearGradient>',
  gRed: '<radialGradient id="gRed" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#ff7a63"/><stop offset="1" stop-color="#d81f34"/></radialGradient>',
  gEgg: '<radialGradient id="gEgg" cx="0.38" cy="0.28" r="0.85"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#f3c998"/></radialGradient>',
  gMelon: '<radialGradient id="gMelon" cx="0.36" cy="0.25" r="0.85"><stop offset="0" stop-color="#7fdc5a"/><stop offset="1" stop-color="#1f8f45"/></radialGradient>',
  gBread: '<linearGradient id="gBread" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc766"/><stop offset="1" stop-color="#dd8426"/></linearGradient>',
  gCan: '<linearGradient id="gCan" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#ff8a5c"/><stop offset="0.35" stop-color="#ff6a3d"/><stop offset="1" stop-color="#cf3c17"/></linearGradient>',
  gGold: '<linearGradient id="gGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe45c"/><stop offset="1" stop-color="#ffac12"/></linearGradient>',
};

/** Draws SVG markup. box is the viewBox; only the gradients in use are added. */
export const Art = memo(function Art({ xml, box, w, h, style }: {
  xml: string; box: string; w: number; h: number; style?: StyleProp<ViewStyle>;
}) {
  const doc = useMemo(() => {
    const defs = [...new Set([...xml.matchAll(/url\(#(\w+)\)/g)].map((match) => match[1]))].map((id) => DEFS[id] ?? '').join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${defs ? `<defs>${defs}</defs>` : ''}${xml}</svg>`;
  }, [box, xml]);
  return <View pointerEvents="none" style={[{ width: w, height: h }, style]}><SvgXml xml={doc} width={w} height={h} /></View>;
});

/** An item drawn to fit a small box, for the belt, wishes and pictures. */
export function ItemIcon({ id, rot = false, maxW, maxH }: { id: ItemId; rot?: boolean; maxW: number; maxH: number }) {
  const W = (rot ? ITEMS[id].h : ITEMS[id].w) * CELL, H = (rot ? ITEMS[id].w : ITEMS[id].h) * CELL;
  const k = Math.min(maxW / W, maxH / H);
  return <Art xml={drawItem(id, rot)} box={`-3 -3 ${W + 6} ${H + 6}`} w={(W + 6) * k} h={(H + 6) * k} />;
}

const COIN = '<circle cx="16" cy="18" r="16" fill="#d97b00"/><circle cx="16" cy="16" r="16" fill="url(#gGold)"/><circle cx="16" cy="16" r="10.5" fill="none" stroke="#e08c00" stroke-width="2.5"/><path d="M9 11q3-5 8-5" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/>';
export const Coin = ({ size = 32, style }: { size?: number; style?: StyleProp<ViewStyle> }) =>
  <Art xml={COIN} box="0 0 32 34" w={size} h={size * 34 / 32} style={style} />;

const TONES = {
  go: { face: '#ea5b0c', light: '#ff9a4a', edge: '#a83a00', ink: '#fff' },
  off: { face: '#d79c5b', light: '#e6b981', edge: '#a8713a', ink: '#5b3108' },
  gold: { face: '#ffd23c', light: '#ffeb9c', edge: '#c98a00', ink: '#5b3600' },
  white: { face: '#fff', light: '#fff', edge: '#cf9550', ink: INK },
};

/** A chunky button that sinks when pressed. */
export function Chunky({ tone = 'go', label, size = 32, font = 'title', height = 68, radius = 24, edge, onPress, disabled, style, children, a11y, testID }: {
  tone?: keyof typeof TONES; label?: string; size?: number; font?: keyof typeof FONT; height?: number; radius?: number; edge?: string;
  onPress: () => void; disabled?: boolean; style?: StyleProp<ViewStyle>; children?: React.ReactNode; a11y?: string; testID?: string;
}) {
  const color = TONES[tone];
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={a11y ?? label} accessibilityState={{ disabled: !!disabled }}
      disabled={disabled} onPress={onPress} style={[{ height: height + 6 }, style]}>
      {({ pressed }) => (
        <View style={{ flex: 1, borderRadius: radius, backgroundColor: edge ?? color.edge, marginTop: pressed ? 4 : 0, paddingBottom: pressed ? 2 : 6, opacity: disabled ? 0.55 : 1 }}>
          <View style={{ flex: 1, borderRadius: radius, backgroundColor: color.light, paddingTop: tone === 'white' ? 0 : 4 }}>
            <View style={[styles.face, { borderRadius: radius, backgroundColor: color.face }]}>
              {children}
              {label !== undefined && <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}
                style={{ fontFamily: FONT[font], fontSize: size, color: color.ink }}>{label}</Text>}
            </View>
          </View>
        </View>
      )}
    </Pressable>
  );
}

export function Title({ children, size = 44, color = '#fff', shadow, style }: {
  children: React.ReactNode; size?: number; color?: string; shadow?: string; style?: StyleProp<TextStyle>;
}) {
  return <Text accessibilityRole="header" maxFontSizeMultiplier={1.1} style={[{ fontFamily: FONT.title, fontSize: size, lineHeight: size * 1.14, color, textAlign: 'center' },
    shadow ? { textShadowColor: shadow, textShadowOffset: { width: 0, height: 4 }, textShadowRadius: 1 } : null, style]}>{children}</Text>;
}

export function Copy({ children, size = 18, color = INK, style, lines }: {
  children: React.ReactNode; size?: number; color?: string; style?: StyleProp<TextStyle>; lines?: number;
}) {
  return <Text numberOfLines={lines} maxFontSizeMultiplier={1.15}
    style={[{ fontFamily: FONT.black, fontSize: size, lineHeight: Math.round(size * 1.32), color }, style]}>{children}</Text>;
}

export interface StageSize {
  /** Screen pixels per design unit, and the stage's left edge in pixels. */
  k: number; left: number;
  /** Design units of spare room on each side, and below the 844 tall design. */
  side: number; below: number;
}
export const STAGE_W = 390, STAGE_H = 844;

/** Scales a 390 wide, 844 (or height) tall design to any screen. Content can bleed into the spare room with side and below. */
export function Stage({ children, color, height = STAGE_H }: {
  children: (size: StageSize) => React.ReactNode; color: string; height?: number;
}) {
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  let size: StageSize | null = null;
  if (box && box.width > 0 && box.height > 0) {
    const k = Math.min(box.width / STAGE_W, box.height / height), left = (box.width - STAGE_W * k) / 2;
    size = { k, left, side: left / k, below: box.height / k - height };
  }
  return (
    <View style={{ flex: 1, overflow: 'hidden', backgroundColor: color }}
      onLayout={({ nativeEvent: { layout } }) => setBox((old) => old?.width === layout.width && old.height === layout.height ? old : { width: layout.width, height: layout.height })}>
      {size && <View style={{ position: 'absolute', left: size.left, top: 0, width: STAGE_W, height, transformOrigin: '0 0', transform: [{ scale: size.k }] }}>
        {children(size)}
      </View>}
    </View>
  );
}

/** The cream panel at the bottom of the stage. It slides up unless motion is reduced. */
export function Sheet({ size, still, height, children, style }: {
  size: StageSize; still: boolean; height: number; children: React.ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const [rise] = useState(() => new Animated.Value(still ? 0 : 1));
  React.useEffect(() => {
    const animation = Animated.timing(rise, { toValue: 0, duration: 260, useNativeDriver: native });
    animation.start();
    return () => animation.stop();
  }, [rise]);
  return (
    <Animated.View style={[styles.sheet, { height: height + size.below, bottom: -size.below, paddingBottom: 20 + size.below,
      opacity: rise.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
      transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [0, 120] }) }] }, style]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  face: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 10 },
  sheet: { position: 'absolute', left: 0, right: 0, zIndex: 30, backgroundColor: '#fff6e6', borderTopLeftRadius: 34, borderTopRightRadius: 34,
    paddingHorizontal: 20, paddingTop: 24 },
});
