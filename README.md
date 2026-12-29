# Pack It Right

An offline React Native packing puzzle for Expo SDK 58 and React Native 0.88. Use Node 22.15+ on the 22 line or Node 24.3+ on the 24 line.

Each customer brings a story and a shopping list. Drop everything into the bag, then press LIFT. If something was packed badly it cracks, melts, rips or gets soapy, and the player fixes it.

## Play on Android or iOS

```sh
npm ci
npx expo start
```

Scan the QR code with an SDK 58-compatible Expo Go client, or press `a` for an Android emulator. An iOS simulator requires macOS.

There are 45 written orders in three groups of 15, and each group adds a rule: weight and soap in the grocery orders, cold and hot in the ice cream orders, and eggs that hatch in the toy orders. From Order 46 onward, `src/domain/endless.ts` builds new orders on the phone, and skips any that random packing solves too often. The same number always gives the same order, so a half-packed order can resume offline.

The map shows 60 orders. Each group of 15 holds 45 stars and asks for 38 of them before the next group opens (38, 76, 114). The next 60 open when the first 60 are packed with 152 stars. Both numbers are in `src/domain/progress.ts`.

A first-try lift earns 3 stars and each failed lift costs one, down to 1. New stars pay 15 coins each. Coins buy bag styles in Bag Studio. The game asks for a shop name after Order 3 and prints it on the bags.

## Where things are

- `src/domain`: items, orders, answers for hints, packing rules, endless orders, saves and coins. No React in here.
- `src/components`: `GameScreen` holds the drag, the drop and the lift. `Kit` has the shared buttons, text and screen scaling.
- `src/components/art`: every drawing, as SVG text.

When you change an order in `levels.ts`, change its line in `answers.ts` too. `npm test` fails if they do not match.

## Verify

```sh
npm run typecheck
npm test
npx expo install --check
npx expo export --platform android --platform ios
```

The puzzle suite proves that all 45 shop orders and 1,000 endless orders can be finished, that hints alone finish them, and that each rule breaks when it should. On a device, check drag and tap placement, turning, pause and resume, sound and haptics separately.

## Native test ads

Expo Go can run the game, but ads require an Android or iOS build that includes Google Mobile Ads. Run `npx expo run:android` with Android Studio and the Android SDK installed, or use the Expo development or preview build profile. The preview profile produces an installable Android APK.

The current configuration uses Google's sample app IDs and test ad units. On a native test build, verify the Home banner on gesture navigation and three-button navigation, then test the following flows.

- A successfully watched Daily Bonus ad gives 25 coins once per local calendar day. Closing or failing to load the ad preserves the claim.
- Bag Studio sells bag styles for coins or for a rewarded ad.
- Every second order won for the first time shows an interstitial when the player chooses Next customer. An ad that is not ready stays due for the next order. Replays do not advance the counter.
- With no hints left, the hint button offers a rewarded video for 1 more hint. Closing it early gives nothing, and the order stays as it was.
- In Expo Go, a message takes the place of each full-screen ad while developing.

Before a revenue build, configure the production AdMob app and ad-unit IDs, add the applicable consent flow and Play Console disclosures, and confirm ad behavior on the signed Android build.

## Play Store assets

Upload `play-store/icon.png` as the 512 × 512 app icon. The screenshots in `play-store/screenshots` still show the look of version 1.0.0. Replace them before a release.
