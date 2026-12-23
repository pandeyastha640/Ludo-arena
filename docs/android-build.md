# Ludo Arena — Android Build Guide (Milestone 2+)

> **Status: not yet built.** There is no APK or AAB in Milestone 1. This document records the exact steps so the release build is reproducible when the time comes. No keystore has been generated in this repo — deliberately.

## App identity

| Field | Value |
|---|---|
| App name | Ludo Arena |
| Application ID / package | `com.ludoarena.game` |
| Capacitor config | `android/capacitor.config.json` |
| Version (M1) | 0.1.0 (versionCode 1) |

The application ID **must never change** after the first Play Store upload — it is the app's permanent identity.

## 1. Prepare the web assets

The Android app wraps the web prototype via Capacitor:

```bash
# From the repo root
cp web/index.html android/app/src/main/assets/public/   # after `npx cap add android`
# In the real Capacitor flow:
npx cap sync android
```

Prerequisites: Node 18+, Java 17, Android Studio (latest stable), Android SDK 34.

## 2. Create the signing keystore (owner only, once)

The keystore is the owner's private signing identity. **Whoever holds it controls all future updates.** Generate it on the owner's machine, never commit it to Git, and back it up in at least two secure places (e.g. encrypted USB + password manager).

```bash
keytool -genkeypair -v \
  -keystore ludo-arena-release.keystore \
  -alias ludo-arena \
  -keyalg RSA -keysize 2048 -validity 10000
```

Record (privately, never in the repo):
- Keystore file location + backup locations
- Keystore password, key alias, key password
- Validity period (use 25+ years; Google Play requires the key to be valid past 2033)

**Alternative (recommended):** enrol in Google Play App Signing — Google holds the upload key, and the owner keeps the app-signing key. If the upload key is ever lost, it can be reset through Play Console; the app-signing key cannot.

## 3. Release build

```bash
cd android
./gradlew bundleRelease      # produces the AAB for Play Store
./gradlew assembleRelease    # produces the signed APK for direct install/testing
```

Outputs:
- AAB: `android/app/build/outputs/bundle/release/app-release.aab`
- APK: `android/app/build/outputs/apk/release/app-release.apk`

Signing config (`android/app/build.gradle`) must reference the keystore via `gradle.properties` / environment variables — never hard-code passwords in the repo.

## 4. Pre-launch checks

- [ ] Install the release APK on at least two real devices (different screen sizes / Android versions) and play a full 4-player game end-to-end.
- [ ] Verify the app icon, splash screen, and name ("Ludo Arena") on the launcher.
- [ ] Check permissions: the game needs INTERNET (online play) and VIBRATE (haptics) only — no location, contacts, or storage permissions.
- [ ] Run the Play Console pre-launch report; fix any crashes.
- [ ] Confirm the target SDK meets Google Play's current requirement (SDK 34+ as of 2026; check at build time).

## 5. Play Store listing (owner's Play Console account required)

The owner needs a Google Play Console developer account ($25 one-time). Prepare:

- App icon (512×512 PNG), feature graphic (1024×500)
- Screenshots: phone (min 2), 7-inch + 10-inch tablet where applicable
- Short + full description, category (Board / Casual), content rating questionnaire (IARC — expect "Everyone")
- Privacy policy URL (required: the game collects no personal data in M1 beyond a locally stored nickname; online play in M2 will need an updated policy + data-safety form)
- Data safety form: data collected, purpose, encryption in transit, account deletion path

**Do not claim the app is published** until it has been submitted through Play Console and approved.

## 6. Versioning

- Bump `version` (e.g. 0.1.0 → 0.2.0) and `versionCode` (+1 every release) in `capacitor.config.json` and `android/app/build.gradle` together.
- Tag every release in git: `git tag v0.1.0`.
