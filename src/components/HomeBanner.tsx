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
  if (height < 340) return null;
  // The room is kept from the start, so the Play button does not jump when the ad arrives.
  return (
    <View style={[styles.slot, { minHeight: width >= 600 ? 106 : 70 }]} testID="banner-slot">
      {ready && adsSdk && availableWidth >= 200 && <AdaptiveBanner key={availableWidth} width={availableWidth} />}
    </View>
  );
}

function AdaptiveBanner({ width }: { width: number }) {
  const [loaded, setLoaded] = useState(false);
  const sdk = adsSdk!;
  return (
    <View style={!loaded && styles.pending} pointerEvents={loaded ? 'auto' : 'none'}>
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
  slot: { alignItems: 'center', justifyContent: 'flex-end', paddingVertical: 3, backgroundColor: '#ffd9a0' },
  pending: { height: 0, opacity: 0, overflow: 'hidden' },
});
