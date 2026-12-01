import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ReceiptText, Smile, Frown } from 'lucide-react-native';
import { bagPrice, formatPrice, getReceipt, groceryPrice } from '../domain/checkout';
import { getBagSpec, getGrocerySpec } from '../domain/catalog';
import type { OrderSpec, OrderValidationResult } from '../domain/types';

interface Props {
  visible: boolean;
  order: OrderSpec;
  validation: OrderValidationResult;
  receipt: ReturnType<typeof getReceipt>;
  paidCoins: number | null;
  onPay: () => Promise<boolean | undefined>;
  onReviewClose: () => void;
  onNextOrder: () => void;
  onHome: () => void;
}

export function ResultsOverlay({
  visible, order, validation, receipt, paidCoins, onPay, onReviewClose,
  onNextOrder, onHome,
}: Props) {
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState(false);
  const paid = paidCoins !== null;
  const happy = receipt.fees <= receipt.target;
  const dismiss = () => {
    if (paying) return;
    if (paid) onHome();
    else onReviewClose();
  };

  const pay = async () => {
    if (paying) return;
    setPaying(true);
    setError(false);
    const result = await onPay();
    setError(result === false);
    setPaying(false);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={dismiss}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <ReceiptText size={25} color="#e4f4df" />
            <View style={styles.headerCopy}>
              <Text style={styles.title}>{paid ? 'Payment complete' : 'Review bill'}</Text>
              <Text style={styles.kicker}>ORDER {order.number} · {order.title}</Text>
            </View>
          </View>

          <ScrollView style={styles.lines} contentContainerStyle={styles.linesContent}>
            {receipt.items.map((item) => (
              <Line key={item.instanceId} name={getGrocerySpec(item.specId).shortName}
                cents={groceryPrice(item.specId)} />
            ))}
            <Line name="Groceries subtotal" cents={receipt.subtotal} strong />
            {receipt.bags.map((bag) => (
              <Line key={bag.bagInstanceId} name={getBagSpec(bag.specId).name} cents={bagPrice(bag.specId)} />
            ))}
            <Line name={`Bag fees · ${validation.nonEmptyBagCount} used`} cents={receipt.fees} strong />
          </ScrollView>

          <View style={styles.footer}>
            <Line name="Customer total" cents={receipt.total} strong />
            <View style={[styles.reaction, happy ? styles.happy : styles.unhappy]}>
              {happy ? <Smile size={20} color="#2d613d" /> : <Frown size={20} color="#8d4929" />}
              <Text style={styles.reactionText}>
                {happy ? 'Customer is happy with the bag fee.'
                  : `Customer is unhappy. Expected bag fees around ${formatPrice(receipt.target)}.`}
              </Text>
            </View>
            {paid && <Text style={styles.coins}>{paidCoins > 0 ? `+${paidCoins} store coins` : 'Best checkout reward already earned'}</Text>}
            {error && <Text accessibilityRole="alert" style={styles.error}>Payment could not be saved. Try again.</Text>}
            <View style={styles.actions}>
              <Pressable disabled={paying} style={styles.secondary} onPress={paid ? onHome : onReviewClose}>
                <Text style={styles.secondaryText}>{paid ? 'Main menu' : 'Repack'}</Text>
              </Pressable>
              <Pressable disabled={paying} style={styles.primary} onPress={paid ? onNextOrder : pay}>
                <Text style={styles.primaryText}>{paid ? 'Next order' : paying ? 'Saving…' : 'Take payment'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Line({ name, cents, strong }: { name: string; cents: number; strong?: boolean }) {
  return (
    <View style={[styles.line, strong && styles.strongLine]}>
      <Text style={[styles.lineName, strong && styles.strong]}>{name}</Text>
      <Text style={[styles.amount, strong && styles.strong]}>{formatPrice(cents)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16, backgroundColor: '#171c19a6' },
  card: { width: '100%', maxWidth: 430, maxHeight: '94%', overflow: 'hidden',
    borderRadius: 18, backgroundColor: '#fff8ec' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, backgroundColor: '#204a32' },
  headerCopy: { flex: 1 },
  title: { color: '#fff9e8', fontSize: 21, fontWeight: '900' },
  kicker: { color: '#bcdabf', fontWeight: '700', fontSize: 11, marginTop: 3 },
  lines: { flexGrow: 0, flexShrink: 1 },
  linesContent: { paddingHorizontal: 16, paddingVertical: 8 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 5 },
  strongLine: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#d9c9ad', marginTop: 5 },
  lineName: { flex: 1, color: '#564634', fontSize: 13 },
  amount: { color: '#40311f', fontSize: 13, fontVariant: ['tabular-nums'] },
  strong: { fontSize: 14, fontWeight: '800' },
  footer: { padding: 14, gap: 8 },
  reaction: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 8, padding: 8 },
  happy: { backgroundColor: '#e2efdd' },
  unhappy: { backgroundColor: '#f7e2cf' },
  reactionText: { flex: 1, fontSize: 13, color: '#40311f', fontWeight: '600' },
  coins: { color: '#526935', fontWeight: '800' },
  error: { color: '#9d2920', fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 8 },
  primary: { flex: 1, backgroundColor: '#2f633b', borderRadius: 9, alignItems: 'center', padding: 12 },
  primaryText: { color: '#fffdf5', fontWeight: '800' },
  secondary: { flex: 1, backgroundColor: '#efe4d0', borderRadius: 9, alignItems: 'center', padding: 12 },
  secondaryText: { color: '#43321f', fontWeight: '800' },
  orders: { alignItems: 'center', padding: 6 },
});
