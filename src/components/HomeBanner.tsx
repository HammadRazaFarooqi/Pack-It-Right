import React, { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { adsSdk, initializeAds, testAdOptions } from '../services/ads';

export function HomeBanner() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const availableWidth = Math.floor(width - insets.left - insets.right);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let mounted = true;
    void initializeAds().then((ok) => { if (mounted) setReady(ok); });
    return () => { mounted = false; };
  }, []);
  if (!ready || !adsSdk || availableWidth < 200 || height < 340) return null;
  return <AdaptiveBanner key={availableWidth} width={availableWidth} />;
}

function AdaptiveBanner({ width }: { width: number }) {
  const [loaded, setLoaded] = useState(false);
  const sdk = adsSdk!;
  return (
    <View style={[styles.slot, !loaded && styles.pending]} pointerEvents={loaded ? 'auto' : 'none'}>
      <sdk.BannerAd
        unitId={sdk.TestIds.ADAPTIVE_BANNER}
        size={sdk.BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        width={width}
        requestOptions={testAdOptions}
        onAdLoaded={() => setLoaded(true)}
        onAdFailedToLoad={() => setLoaded(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { alignItems: 'center', paddingTop: 8, paddingBottom: 8, backgroundColor: '#f5efe1',
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#c7bda8' },
  pending: { height: 0, opacity: 0, overflow: 'hidden', paddingTop: 0, paddingBottom: 0, borderTopWidth: 0 },
});
