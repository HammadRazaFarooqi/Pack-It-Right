# Pack It Right

An offline React Native grocery-packing puzzle for Expo SDK 58 and React Native 0.88. Use Node 22.15+ on the 22 line or Node 24.3+ on the 24 line.

## Play on Android or iOS

```sh
cd reactnative
npm ci
npx expo start
```

Scan the QR code with an SDK 58-compatible Expo Go client, or press `a` for an Android emulator. An iOS simulator requires macOS.

The campaign starts with 12 authored orders. From Order 13 onward, it generates puzzles on demand. The same order number recreates the same groceries and packing guide, so a saved order can resume offline.

Scan items on the belt, pack them safely, and review the bill before taking simulated payment. Checkout coins unlock bag styles in Bag Studio, where the store name can also be printed on bags.

## Verify

```sh
npm run typecheck
npm test
npx expo install --check
npx expo export --platform android --platform ios
```

The puzzle suite checks authored answers, generated solvability, mastery, deterministic replay, and variety. On a device, check drag and tap placement, rotation, bag switching, pause/resume, and audio settings separately from the puzzle suite.

## Native test ads

Expo Go can run the game, but ads require an Android or iOS build that includes Google Mobile Ads. Run `npx expo run:android` with Android Studio and the Android SDK installed, or use the Expo development or preview build profile. The preview profile produces an installable Android APK.

The current configuration uses Google's sample app IDs and test ad units. On a native test build, verify the Home banner on gesture navigation and three-button navigation, then test the following flows.

- A successfully watched Daily Bonus ad gives 25 coins once per local calendar day. Closing or failing to load the ad preserves the claim.
- Bag Studio offers coin purchases and rewarded unlocks. The optional 16 lb bag appears only where it is a genuine capacity upgrade. Bags required by an order stay available.
- Every third newly paid order can show an interstitial when the player chooses Next order. Orders remain playable if the ad is unavailable. Replays do not advance the counter.

Before a revenue build, configure the production AdMob app and ad-unit IDs, add the applicable consent flow and Play Console disclosures, and confirm ad behavior on the signed Android build.

## Play Store assets

Upload `play-store/icon.png` as the 512 × 512 app icon. The screenshots in `play-store/screenshots` are 1080 × 1920 portrait compositions of actual Android gameplay. The native launcher and splash use matching artwork.
