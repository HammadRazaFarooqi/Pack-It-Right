import React, { useEffect, useState } from 'react';
import { expo } from '../../app.json';
import { Alert, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  Accessibility,
  ExternalLink,
  Hand,
  Music,
  Smartphone,
  Volume2,
  X,
} from 'lucide-react-native';
import type { SettingsState } from '../domain/progress';
import { hasAdChoices, showAdChoices } from '../services/ads';

const LEGAL_SITE = 'https://pack-it-right-legal.vercel.app';

interface SettingsModalProps {
  visible: boolean;
  settings: SettingsState;
  onUpdateSettings: (next: SettingsState) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  visible,
  settings,
  onUpdateSettings,
  onClose,
}) => {
  const [adChoices, setAdChoices] = useState(false);
  useEffect(() => { if (visible) void hasAdChoices().then(setAdChoices); }, [visible]);
  const changeAdChoices = async () => {
    if (!(await showAdChoices())) Alert.alert('Could not open ad choices', 'Please check your internet and try again.');
  };

  const toggle = (key: keyof SettingsState) => {
    onUpdateSettings({
      ...settings,
      [key]: !settings[key],
    });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>Settings</Text>
            <Pressable
              onPress={onClose}
              accessibilityLabel="Close settings"
              style={styles.closeBtn}
            >
              <X size={20} color="#5c4d3c" />
            </Pressable>
          </View>

          <ScrollView style={styles.scrollBody} contentContainerStyle={styles.bodyContent}>
            <SettingRow
              icon={<Volume2 size={16} color="#5c4d3c" />}
              label="Sound Effects"
              desc="Drops, lifts and win sounds"
              checked={settings.effectsEnabled}
              onToggle={() => toggle('effectsEnabled')}
            />
            <SettingRow
              icon={<Music size={16} color="#5c4d3c" />}
              label="Store Ambience"
              desc="Quiet shop music in the background"
              checked={settings.musicEnabled}
              onToggle={() => toggle('musicEnabled')}
            />
            <SettingRow
              icon={<Smartphone size={16} color="#5c4d3c" />}
              label="Haptics"
              desc="Small buzz when you drop, lift or break something"
              checked={settings.hapticsEnabled}
              onToggle={() => toggle('hapticsEnabled')}
            />
            <SettingRow
              icon={<Accessibility size={16} color="#5c4d3c" />}
              label="Reduced Motion"
              desc="Skip the walking, falling and lifting animations"
              checked={settings.reducedMotion}
              onToggle={() => toggle('reducedMotion')}
            />
            <SettingRow
              icon={<Hand size={16} color="#5c4d3c" />}
              label="Tap-to-Place Controls"
              desc="Tap an item, then tap the bag to drop it"
              checked={settings.tapToPlace}
              onToggle={() => toggle('tapToPlace')}
            />
          </ScrollView>

          <View style={styles.credits}>
            <View style={styles.links}>
              <LegalLink label="Privacy Policy" page="privacy" />
              <LegalLink label="Terms & Conditions" page="terms" />
              {adChoices && (
                <Pressable onPress={() => void changeAdChoices()} accessibilityRole="button" testID="ad-choices" style={styles.link}>
                  <Text style={styles.linkText}>Ad choices</Text>
                </Pressable>
              )}
            </View>
            <Text style={styles.creditName}>Developed by Agile Byte Solutions</Text>
            <Text style={styles.creditVersion}>Version {expo.version}</Text>
          </View>
          <View style={styles.footer}>
            <Pressable onPress={onClose} style={styles.doneBtn}>
              <Text style={styles.doneText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

function LegalLink({ label, page }: { label: string; page: 'privacy' | 'terms' }) {
  const open = () => Linking.openURL(`${LEGAL_SITE}/${page}`)
    .catch(() => Alert.alert('Could not open the page', `You can read it at ${LEGAL_SITE}/${page}`));
  return (
    <Pressable onPress={open} accessibilityRole="link" accessibilityLabel={label} testID={page} style={styles.link}>
      <Text style={styles.linkText}>{label}</Text>
      <ExternalLink size={14} color="#1f5f66" />
    </Pressable>
  );
}

const SettingRow: React.FC<{
  icon: React.ReactNode;
  label: string;
  desc: string;
  checked: boolean;
  onToggle: () => void;
}> = ({ icon, label, desc, checked, onToggle }) => (
  <Pressable
    onPress={onToggle}
    accessibilityRole="switch"
    accessibilityState={{ checked }}
    style={styles.row}
  >
    <View style={styles.rowLeft}>
      <View style={styles.rowIcon}>{icon}</View>
      <View style={styles.rowTextWrap}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowDesc}>{desc}</Text>
      </View>
    </View>
    <View style={[styles.switchTrack, checked ? styles.switchTrackOn : styles.switchTrackOff]}>
      <View style={[styles.switchThumb, checked && styles.switchThumbOn]} />
    </View>
  </Pressable>
);

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    maxHeight: '85%',
    borderRadius: 26,
    backgroundColor: '#fff6e6',
    borderWidth: 1,
    borderColor: '#d6cbb8',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#e5dccb',
    backgroundColor: '#ffefd2',
  },
  title: {
    fontSize: 26,
    fontFamily: 'LilitaOne',
    color: '#123f42',
  },
  closeBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  scrollBody: {
    flexGrow: 0,
  },
  bodyContent: {
    padding: 18,
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2d8c5',
  },
  rowLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  rowIcon: {
    marginTop: 2,
  },
  rowTextWrap: {
    flex: 1,
  },
  rowLabel: {
    fontSize: 14,
    fontFamily: 'NunitoExtraBold',
    color: '#2b241c',
  },
  rowDesc: {
    fontSize: 12,
    color: '#6e5d4b',
    marginTop: 1,
  },
  switchTrack: {
    width: 44,
    height: 24,
    borderRadius: 999,
    padding: 2,
    justifyContent: 'center',
  },
  switchTrackOn: {
    backgroundColor: '#2fae5b',
  },
  switchTrackOff: {
    backgroundColor: '#cbd5e1',
  },
  switchThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#ffffff',
  },
  switchThumbOn: {
    alignSelf: 'flex-end',
  },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginBottom: 6 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 13, borderRadius: 14, backgroundColor: '#d9f3ef' },
  linkText: { color: '#1f5f66', fontSize: 13, fontFamily: 'NunitoExtraBold' },
  credits: { paddingVertical: 10, paddingHorizontal: 12, alignItems: 'center', gap: 3 },
  creditName: { color: '#4a3b2c', fontSize: 12, fontFamily: 'NunitoExtraBold' },
  creditVersion: { color: '#6e5d4b', fontSize: 11 },
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#ffefd2',
    borderTopWidth: 1,
    borderTopColor: '#e5dccb',
    alignItems: 'flex-end',
  },
  doneBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#ea5b0c',
  },
  doneText: {
    color: '#ffffff',
    fontSize: 14,
    fontFamily: 'NunitoExtraBold',
  },
});
