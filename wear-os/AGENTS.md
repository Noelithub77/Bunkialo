# Bunkialo

Native Kotlin/Compose Wear OS app for the timetable and tile experience.

## Layout

- `app/src/main/java/com/codialo/bunkialo/` contains the app, timetable, tile, and complication code.
- `app/build.gradle.kts` defines the `com.codialo.Bunkialo2` application ID and its release signing requirements. The Kotlin namespace remains `com.codialo.bunkialo`.
- `scripts/` contains operator commands for deploying to the connected watch.

## Operator scripts

- `./scripts/deploy-prod` builds the signed release APK, discovers the Wear OS watch through ADB mDNS, removes the installed package, and installs the release APK.
- `./scripts/deploy-dev` builds the debug APK, discovers the Wear OS watch through ADB mDNS, removes the installed package, and installs the debug APK.
- Both scripts intentionally use the package ID `com.codialo.Bunkialo2` and never hardcode a watch IP address or serial.
- Production deployment requires `NEAROS_EAS_KEYSTORE_PATH`, `NEAROS_EAS_STORE_PASSWORD`, `NEAROS_EAS_KEY_ALIAS`, and `NEAROS_EAS_KEY_PASSWORD`.

## Round screens

Google Play rejected 1.0.3 because the screen edge cut off text and the mode button covered cards.

- Give every list item `roundFit.modifier(this)`. It shrinks and fades the item before the round edge or the clock can cut it. Content taller than the screen, such as an open meal card, fits line by line.
- Never float controls over a list. The mode button is an `EdgeButton` below the last item.
- `RoundScreenTest` scrolls both lists and fails when text leaves the circle. Run it on a small (192 dp) and a large (227 dp) round emulator before each upload.
