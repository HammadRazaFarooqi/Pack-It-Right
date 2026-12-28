import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BAG_EXTRAS } from '../domain/customization';
import type { BagDecoration, CosmeticBagTheme } from '../domain/customization';
import { bagColors, closedBag } from './art/bagArt';
import { Art, FONT } from './Kit';

/** The folded bag with a face, the store name, and whatever Bag Studio printed on it. 160 x 160. */
export function ClosedBag({ theme, decoration, storeName }: { theme: CosmeticBagTheme; decoration: BagDecoration; storeName: string }) {
  const colors = bagColors(theme, decoration);
  const ink = { color: colors.print };
  return (
    <View style={{ width: 160, height: 160 }}>
      <Art xml={closedBag(colors, decoration)} box="0 0 160 160" w={160} h={160} />
      <View pointerEvents="none" style={styles.print}>
        {!!storeName && <Text numberOfLines={1} adjustsFontSizeToFit allowFontScaling={false} style={[styles.name, ink]}>{storeName}</Text>}
        {!!decoration.text && <Text numberOfLines={1} adjustsFontSizeToFit allowFontScaling={false} style={[styles.note, ink]}>{decoration.text}</Text>}
      </View>
      {decoration.sticker && <Text allowFontScaling={false} style={styles.sticker}>{BAG_EXTRAS[decoration.sticker].label}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  print: { position: 'absolute', left: 16, right: 16, top: 111, height: 40, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: FONT.title, fontSize: 18, lineHeight: 22 },
  note: { fontFamily: FONT.black, fontSize: 11, lineHeight: 15 },
  sticker: { position: 'absolute', right: 10, top: 34, fontSize: 24, transform: [{ rotate: '12deg' }] },
});
