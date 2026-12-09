# Quest Log

A gamified to-do + notes app (Android, React Native / Expo) with a neon game/anime look, Rive animations,
a calendar, a local SQLite database and optional Google Drive backup.

## Run it

Rive, Skia and Nitro are native modules, so Expo Go will **not** work. Use a development build:

```bash
npm install
npx expo run:android          # needs Android Studio (SDK + emulator or a USB device)
# or, without a local Android toolchain:
npx eas-cli build --profile development --platform android
```

Then `npx expo start --dev-client`.

> Windows: if the Android build fails with a CMake "path too long" error, see the note in
> `node_modules/@rive-app/react-native/README.md` (set `CMAKE_VERSION`) and enable long paths.

## Checks

```bash
npm run typecheck   # tsc
npm run lint
npm test            # logic, real SQL (node:sqlite), store and Drive-client tests
npm run export:android   # full Metro bundle
```

## How it works

- **XP / levels / streaks** are derived from quest history (`src/logic`), so undo and restore can never drift.
- **Data** lives in SQLite (`src/db`), soft-deleted rows act as tombstones for sync.
- **Backup**: the Hero page exports everything to a JSON file (share sheet) and imports one back, merging per
  record (newest edit wins). A weekly automatic export saves into a folder you pick once (Android's folder
  picker), so the files outlive the app; it runs when the app opens and a week has passed. Device-only settings
  (`local.*`, e.g. the chosen folder) never go into a file. `src/sync` holds an optional, currently unused Google
  Drive sync (needs `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`).
- **Rive**: files in `assets/rive`, registered in `src/rive/assets.ts`. This runtime only drives
  *data-bound* files; each scene in `src/rive/scenes.tsx` has a native fallback if a file fails.

| Animation | Used for | Controls |
|---|---|---|
| Customizable Mascot (Blinky) | companion | `mainColor`, `lights`, `shadowFur` (recoloured from the shop) |
| Girl (cursor tracking) | companion | `Mouse X`, `Mouse Y` (gaze follows your finger) |
| Kuzu Kuzu Mee | companion | `rKulak`/`lKulak` triggers, `press` |
| Dynamic Streak Fire | streak counter | `streak` |
| Level up! | level-up overlay | `Level`, `currentXP`, `nextlvlXP` (confetti is native) |
| Interactive Aquarium | Sanctuary | `numFishMax`, per-fish `numHunger`/colours, `trigClick` |
| Interactive Character Follow | empty states | autoplay |

**Staging.** The Girl, Blinky and Kuzu files ship with flat backdrops that can't be recoloured, so
`Companion` paints its stage the same colour (seamless edges) and lights it with an SVG vignette and a scrim that
fades into the card. Kuzu is zoomed onto the sheep. Only the seven files above are kept in `assets/rive`.

Animations are CC BY — credits are listed in the Hero tab.

## Building on Windows (lessons learned)

- **JDK 17** as `JAVA_HOME`, NDK 27.1 and CMake **3.31.6** (SDK Manager > SDK Tools). The CMake pin is applied by
  `plugins/withWindowsCmake.js`; the default 3.22 `ninja` fails on paths over 260 characters.
- Enable Windows long paths (`LongPathsEnabled=1`), and build from the real project path.
  Do **not** map the project to a drive root with `subst` (Expo autolinking never looks in a drive root, and
  Gradle then sees two different roots for the same files).
- `npx expo prebuild` deletes and regenerates `android/`; close anything holding that folder open first.
- For an x86_64 emulator, build one architecture to save time and RAM:
  `gradlew :app:assembleDebug -PreactNativeArchitectures=x86_64` (set `org.gradle.daemon=false` on low-RAM machines).
- Run Metro in normal (watch) mode. With `CI=1` it **disables reloads** and keeps serving stale code.
- Reanimated animations run on the UI thread: never call ordinary JS helpers (e.g. `alpha()`) inside
  `useAnimatedStyle`; compute values outside and capture them.
