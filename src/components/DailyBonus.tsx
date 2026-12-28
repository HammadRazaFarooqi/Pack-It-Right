import React, { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text } from 'react-native';
import { Gift } from 'lucide-react-native';
import { native } from './Kit';

export function DailyBonus({ available, busy, reducedMotion, onPress }: {
  available: boolean;
  busy: boolean;
  reducedMotion: boolean;
  onPress: () => void;
}) {
  const [pulse] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reducedMotion || !available || busy) {
      pulse.setValue(1);
      return;
    }
    const animate = (toValue: number, duration: number) =>
      Animated.timing(pulse, { toValue, duration, useNativeDriver: native });
    const animation = Animated.loop(Animated.sequence([
      animate(1.085, 220), animate(1, 240), Animated.delay(1450),
    ]));
    animation.start();
    return () => animation.stop();
  }, [available, busy, pulse, reducedMotion]);

  return (
    <Animated.View style={[styles.wrap, { transform: [{ scale: pulse }] }]}>
      <Pressable accessibilityRole="button" disabled={!available || busy} onPress={onPress}
        style={[styles.button, !available && styles.claimed]}>
        <Gift size={16} color="#78420e" />
        <Text maxFontSizeMultiplier={1.1} style={styles.label}>{busy ? 'Opening ad…' : available ? 'Daily bonus' : 'Bonus claimed'}</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'flex-start' },
  button: { height: 44, flexDirection: 'row', gap: 7, alignItems: 'center', paddingHorizontal: 11,
    borderRadius: 12, borderWidth: 1, borderColor: '#cf9b41', backgroundColor: '#ffe6a1' },
  claimed: { backgroundColor: '#f3e3bd' },
  label: { color: '#673d15', fontFamily: 'NunitoExtraBold', fontSize: 13 },
});
