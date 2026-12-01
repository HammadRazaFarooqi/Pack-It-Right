import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

interface CheckoutCounterProps {
  children: React.ReactNode;
}

export const CheckoutCounterScene: React.FC<CheckoutCounterProps> = ({ children }) => {
  return (
    <View style={styles.scene}>
      <MarketBackdrop />

      <View style={styles.foreground}>{children}</View>
    </View>
  );
};

const MarketBackdrop = React.memo(function MarketBackdrop() {
  return (
  <View style={styles.backdrop} pointerEvents="none" renderToHardwareTextureAndroid>
    <Svg width="100%" height="100%" viewBox="0 0 400 180" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id="aisleGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#dfd7c8" />
          <Stop offset="68%" stopColor="#ebe4d7" />
          <Stop offset="100%" stopColor="#d7cebe" />
        </LinearGradient>
        <RadialGradient id="warmLamp" cx="35%" cy="15%" r="75%">
          <Stop offset="0%" stopColor="#fff8e4" stopOpacity="0.72" />
          <Stop offset="100%" stopColor="#fff8e4" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={400} height={180} fill="url(#aisleGrad)" />
      <Rect x={20} y={24} width={140} height={8} rx={2} fill="#8b7d6b" opacity={0.25} />
      <Rect x={30} y={10} width={22} height={14} rx={2} fill="#a89985" opacity={0.25} />
      <Rect x={58} y={8} width={16} height={16} rx={2} fill="#9a8b76" opacity={0.25} />
      <Rect x={82} y={11} width={28} height={13} rx={2} fill="#b4a692" opacity={0.25} />
      <Rect x={240} y={24} width={140} height={8} rx={2} fill="#8b7d6b" opacity={0.25} />
      <Rect x={255} y={9} width={20} height={15} rx={2} fill="#9a8b76" opacity={0.25} />
      <Rect x={284} y={12} width={24} height={12} rx={2} fill="#b4a692" opacity={0.25} />
      <Rect x={0} y={0} width={400} height={180} fill="url(#warmLamp)" />
    </Svg>
  </View>
  );
});

const styles = StyleSheet.create({
  scene: {
    flex: 1,
    backgroundColor: '#ebe4d7',
    overflow: 'hidden',
    position: 'relative',
  },
  backdrop: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: '48%',
  },
  foreground: {
    flex: 1,
    justifyContent: 'space-between',
    zIndex: 10,
  },
});
