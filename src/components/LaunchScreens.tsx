import React, { useState } from 'react';
import { Easing, Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { cleanPrintText } from '../domain/customization';
import { Art, Stage } from './Kit';
import { Mascot } from './Mascot';
import { Moving } from './Moving';

const LOGO = require('../../assets/branding/logo.png');
const RAYS = Array.from({ length: 12 }, (_, i) => `<path transform="rotate(${i * 30})" d="M0 0L-105 -1100H105Z" fill="#33beb0"/>`).join('');

/** How long the loading screen stays, so the items have time to land in the bag. */
export const LOADING_MS = 2000;

/** Continues the splash screen: the same bag on the same colour, now being packed. Its text is a picture, as fonts are still loading. */
export function LaunchLoading() {
  return (
    <Stage color="#17a99c">{(area) => {
      const w = 390 + area.side * 2, h = 844 + area.below;
      return (
        <>
          <Art xml={RAYS} box={`${-w / 2} -470 ${w} ${h}`} w={w} h={h} style={{ position: 'absolute', left: -area.side, top: 0 }} />
          <Image source={LOGO} accessibilityLabel="Pack It Right" style={{ position: 'absolute', left: 35, top: 110, width: 320, height: 176 }} />
          <Art xml='<ellipse cx="125" cy="14" rx="125" ry="14" fill="#0d7f77"/>' box="0 0 250 28" w={250} h={28} style={{ position: 'absolute', left: 70, top: 598 }} />
          <View style={{ position: 'absolute', left: 115, top: 452, transform: [{ scale: 1.25 }], transformOrigin: '50% 100%' }}><Mascot items={['milk', 'juice', 'apples']} drop /></View>
          <View accessibilityLabel="Loading" accessibilityRole="progressbar" style={styles.track}>
            <Moving still={false} ms={LOADING_MS - 150} easing={Easing.inOut(Easing.quad)} path={{ x: [-250, 0] }} style={styles.fill} />
          </View>
        </>
      );
    }}</Stage>
  );
}

export function StoreOpening({ onSave }: { onSave: (name: string) => void }) {
  const [name, setName] = useState('');
  const save = () => onSave(cleanPrintText(name, 18) || 'Fresh Market');
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.opening}>
      <View style={styles.openCard}>
        <View style={{ alignSelf: 'center', marginTop: 34, marginBottom: -26, transform: [{ scale: 0.7 }] }}>
          <Mascot items={['milk', 'juice', 'apples']} name={cleanPrintText(name, 18) || 'Fresh Market'} />
        </View>
        <Text style={styles.openTitle}>Name your shop</Text>
        <Text style={styles.openCopy}>You are doing great! Pick a name. It goes on every bag.</Text>
        <TextInput accessibilityLabel="Your shop name" testID="shop-name" value={name} onChangeText={setName}
          maxLength={18} returnKeyType="done" onSubmitEditing={save}
          placeholder="Fresh Market" placeholderTextColor="#796a56" style={styles.input} />
        <Pressable testID="name-save" accessibilityRole="button" onPress={save} style={styles.start}>
          <Text style={styles.startText}>Print it on my bags</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  track: { position: 'absolute', left: 66, top: 690, width: 258, height: 26, padding: 4, borderRadius: 13, backgroundColor: '#0d7f77', overflow: 'hidden' },
  fill: { width: 250, height: 18, borderRadius: 9, backgroundColor: '#ffd23c', borderTopWidth: 5, borderColor: '#ffeb9c' },
  opening: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 22, backgroundColor: '#17a99c' },
  openCard: { width: '100%', maxWidth: 396, padding: 22, borderRadius: 30, backgroundColor: '#fff6e6', gap: 12 },
  openTitle: { fontSize: 32, fontFamily: 'LilitaOne', textAlign: 'center', color: '#123f42' },
  openCopy: { fontSize: 14, textAlign: 'center', color: '#5a4936', marginBottom: 4 },
  input: { color: '#34281d', borderWidth: 1, borderColor: '#cdbb9d', borderRadius: 10,
    minHeight: 48, paddingHorizontal: 12, fontSize: 16 },
  start: { minHeight: 49, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ea5b0c' },
  startText: { fontSize: 15, fontFamily: 'NunitoExtraBold', color: '#fff9ec' },
});
