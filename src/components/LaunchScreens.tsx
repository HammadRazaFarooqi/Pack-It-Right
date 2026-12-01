import React, { useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { cleanPrintText } from '../domain/customization';

const logo = require('../../play-store/icon.png');

export function LaunchLoading() {
  return (
    <View style={styles.loading}>
      <Image source={logo} style={styles.logo} accessibilityIgnoresInvertColors />
      <Text style={styles.loadingTitle}>Pack It Right</Text>
      <ActivityIndicator color="#e7b95d" />
      <Text style={styles.loadingCopy}>Opening your store…</Text>
    </View>
  );
}

export function StoreOpening({ onSave }: { onSave: (name: string) => void }) {
  const [name, setName] = useState('');
  const save = () => onSave(cleanPrintText(name, 18) || 'Fresh Market');
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.opening}>
      <View style={styles.openCard}>
        <Image source={logo} style={styles.smallLogo} />
        <Text style={styles.openTitle}>Name your store</Text>
        <Text style={styles.openCopy}>Your store name will be printed on every bag.</Text>
        <TextInput accessibilityLabel="Your store name" value={name} onChangeText={setName}
          maxLength={18} returnKeyType="done" onSubmitEditing={save}
          placeholder="Fresh Market" placeholderTextColor="#796a56" style={styles.input} />
        <Pressable accessibilityRole="button" onPress={save} style={styles.start}>
          <Text style={styles.startText}>Open my store</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, backgroundColor: '#052c1d' },
  logo: { width: 174, height: 174, borderRadius: 25 },
  loadingTitle: { fontWeight: '900', fontSize: 31, color: '#fff1c9', marginBottom: 8 },
  loadingCopy: { fontSize: 13, fontWeight: '600', color: '#c6ddc3' },
  opening: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 22, backgroundColor: '#103e29' },
  openCard: { width: '100%', maxWidth: 396, padding: 22, borderRadius: 21, backgroundColor: '#fff7e6', gap: 12 },
  smallLogo: { alignSelf: 'center', width: 84, height: 84, borderRadius: 14 },
  openTitle: { fontSize: 27, fontWeight: '900', textAlign: 'center', color: '#204a32' },
  openCopy: { fontSize: 14, textAlign: 'center', color: '#5a4936', marginBottom: 4 },
  input: { color: '#34281d', borderWidth: 1, borderColor: '#cdbb9d', borderRadius: 10,
    minHeight: 48, paddingHorizontal: 12, fontSize: 16 },
  start: { minHeight: 49, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#2f633b' },
  startText: { fontSize: 15, fontWeight: '800', color: '#fff9ec' },
});
