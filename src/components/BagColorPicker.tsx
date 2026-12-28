import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { CUSTOM_COLOR_PRICE, normalizeBagColor } from '../domain/customization';

export function BagColorPicker({ value, coins, onChange, onSave, onCancel }: {
  value?: string; coins: number; onChange: (value: string) => void;
  onSave: (value: string) => void; onCancel: () => void;
}) {
  const [input, setInput] = useState(value ?? '#3A697C');
  const hex = normalizeBagColor(input);
  const rgb = (hex ?? '#3A697C').slice(1).match(/../g)!.map((channel) => parseInt(channel, 16));
  const change = (index: number, channel: number) => {
    const next = [...rgb];
    next[index] = Math.min(255, Math.max(0, channel));
    const color = '#' + next.map((part) => part.toString(16).padStart(2, '0')).join('').toUpperCase();
    setInput(color);
    onChange(color);
  };
  const disabled = !hex || hex === value || coins < CUSTOM_COLOR_PRICE;
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={[styles.swatch, { backgroundColor: hex ?? value ?? '#3A697C' }]} />
        <TextInput accessibilityLabel="Hex color" value={input} autoCapitalize="characters" maxLength={7}
          onChangeText={(text) => { setInput(text); const next = normalizeBagColor(text); if (next) onChange(next); }}
          style={styles.input} />
      </View>
      {['Red', 'Green', 'Blue'].map((label, index) => (
        <ColorChannel key={label} label={label} value={rgb[index]} onChange={(channel) => change(index, channel)} />
      ))}
      <View style={styles.row}>
        <Pressable style={styles.cancel} onPress={onCancel}><Text>Cancel</Text></Pressable>
        <Pressable disabled={disabled} style={[styles.save, disabled && { opacity: 0.45 }]}
          onPress={() => { if (hex) onSave(hex); }}>
          <Text style={styles.saveText}>Apply · {CUSTOM_COLOR_PRICE} coins</Text>
        </Pressable>
      </View>
    </View>
  );
}

function ColorChannel({ label, value, onChange }: {
  label: string; value: number; onChange: (channel: number) => void;
}) {
  const [width, setWidth] = useState(1);
  const position = (x: number) => onChange(Math.round(255 * x / width));
  return (
    <View style={styles.row}>
      <Text style={styles.channel}>{label}</Text>
      <View style={styles.track} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min: 0, now: value, max: 255 }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => onChange(value + (event.nativeEvent.actionName === 'increment' ? 5 : -5))}
        onStartShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
        onResponderGrant={(event) => position(event.nativeEvent.locationX)}
        onResponderMove={(event) => position(event.nativeEvent.locationX)}>
        <View pointerEvents="none" style={[styles.line, { width: `${value / 255 * 100}%` }]} />
        <View pointerEvents="none" style={[styles.knob, { left: `${value / 255 * 100}%` }]} />
      </View>
      <Text style={styles.number}>{value}</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  card: { padding: 10, gap: 5, borderRadius: 12, backgroundColor: '#f2eadc' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  swatch: { width: 35, height: 35, borderRadius: 8, borderWidth: 1, borderColor: '#887964' },
  input: { flex: 1, color: '#392e22', borderWidth: 1, borderColor: '#b9a78a', borderRadius: 8, padding: 7 },
  channel: { width: 42, color: '#43382b', fontFamily: 'NunitoExtraBold' },
  number: { width: 30, textAlign: 'right', color: '#43382b' },
  track: { flex: 1, height: 38, justifyContent: 'center', borderRadius: 8, backgroundColor: '#e3d8c3' },
  line: { height: 5, borderRadius: 4, backgroundColor: '#66836e' },
  knob: { position: 'absolute', marginLeft: -6, width: 12, height: 25, borderRadius: 8, backgroundColor: '#234b37' },
  cancel: { padding: 8 },
  save: { borderRadius: 8, backgroundColor: '#ea5b0c', padding: 8 },
  saveText: { color: '#fffaf0', fontFamily: 'NunitoExtraBold' },
});
