# Progressive Overload

An offline-first Android app for strength training focused on **progressive overload** —
a double-progression engine that tells you what weight and reps to aim for each session,
a reliable rest timer, a program/template builder, an exercise bank, and progress graphs.

Built with Expo (React Native) + TypeScript, with all data stored locally in SQLite.

## Features

- **Double-progression engine** — climb reps set-by-set to the top of a range, then add
  weight; automatic deload after repeated stalls. Suggestions derive from what you actually
  logged, so under/over-performing self-corrects.
- **Active workout** — collapsible per-exercise cards, in-order set logging, ramp warmups,
  weight-up/deload banners, and an exrx.net link per exercise.
- **Rest timer** — background local notifications (fires with the app closed/locked),
  vibration, pause/resume/±15s, and dynamic supersets when two timers run at once.
- **Builder** — programs → days (templates) → exercise slots, plus a reusable **template
  library** (copy-on-add).
- **Exercise bank** — ~70 curated exercises grouped by muscle + custom exercises.
- **Graphs** — per-exercise Weight / 1RM / Volume / Reps and per-program Volume / Reps / Sets.
- **History**, **kg/lb units**, **JSON backup export/import**, and **data reset**.

## Tech stack

| Area          | Choice                                                        |
| ------------- | ------------------------------------------------------------- |
| Framework     | Expo SDK 57 · React Native 0.86 · React 19                    |
| Language      | TypeScript                                                    |
| Local DB      | `expo-sqlite` + Drizzle ORM (migrations via `drizzle-kit`)    |
| Navigation    | React Navigation (bottom tabs + native stack)                 |
| Timer/alerts  | `expo-notifications` (scheduled local notifications)          |
| Charts        | `react-native-svg` (hand-drawn line charts)                   |
| Backup        | `expo-file-system` + `expo-sharing` + `expo-document-picker`  |
| Unit tests    | Vitest (pure domain logic)                                    |

The design and screen wireframes live in [`docs/`](docs/).

## Prerequisites

- **Node.js 20+** (developed on Node 24)
- **JDK 17** — required by the Android Gradle build. Android Studio bundles a newer JDK, but
  Gradle uses `JAVA_HOME`; point it at a JDK **17** (see below).
- **Android SDK** — install via **Android Studio**. Set `ANDROID_HOME` (usually
  `%LOCALAPPDATA%\Android\Sdk` on Windows).
- **A device or emulator:**
  - **Physical device (recommended):** enable Developer Options → USB debugging, connect via
    USB. Metro reaches it over `adb` (works even behind a VPN).
  - **Emulator:** create an AVD in Android Studio; hardware acceleration (WHPX/AEHD) must be
    enabled.

> **Expo Go is not supported.** The app relies on native modules (notifications, SQLite, SVG,
> file system) — some crash in Expo Go on SDK 53+. Use a **development build** (below).

## Getting started

```bash
git clone https://github.com/Dobidop/ProgressiveOverload.git
cd ProgressiveOverload
npm install
```

Set the toolchain env vars for your shell session (Windows PowerShell shown; adjust the JDK
path to your installed JDK 17):

```powershell
$env:JAVA_HOME  = "C:\Program Files\Eclipse Adoptium\jdk-17.0.19.10-hotspot"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
```

## Run it (development / testing)

With a device connected (or emulator running), build and install the **development build**:

```bash
npm run android          # = expo run:android  (first run also generates android/ via prebuild)
```

The first build takes a few minutes (Gradle + native modules); later builds are fast. This
installs the "ProgressiveOverload" dev app and starts Metro.

For day-to-day work after the dev build is installed, just start the bundler and open the app:

```bash
npx expo start           # press r to reload, or edit a file for Fast Refresh
```

### Reload vs. rebuild

- **JS/TS change** → Fast Refresh (or press `r`). No rebuild.
- **New native module or a DB migration** → run `npm run android` again to recompile.

## Scripts & checks

```bash
npm test                 # run the Vitest domain-logic suite
npm run test:watch       # watch mode
npx tsc --noEmit         # type-check
npx drizzle-kit generate # regenerate SQL migrations after editing src/db/schema.ts
```

## Building the full app (release)

The app is Android-only. Two paths:

### A) Local release APK (sideload to your own devices)

```bash
npx expo run:android --variant release
```

This produces an optimized release build and installs it. The APK is written to:

```
android/app/build/outputs/apk/release/app-release.apk
```

By default this is signed with the **debug keystore** — fine for installing on your own
phone, **not** acceptable for the Play Store. For distribution, configure a real signing key
(see the Expo/Android signing docs) or use EAS below.

### B) EAS Build (cloud builds, proper signing, shareable/Play Store)

Requires a free [Expo account](https://expo.dev) and the EAS CLI:

```bash
npm install -g eas-cli
eas login
eas build:configure
eas build --platform android --profile preview      # installable APK
eas build --platform android --profile production    # AAB for the Play Store
```

EAS manages signing keys and returns a download link when the build finishes.

## Project structure

```
src/
  domain/        # pure, unit-tested logic (progression engine, series, warmups, history)
  db/            # Drizzle schema, client, queries, seed, backup
  screens/       # Home, Programs + editors, Active Workout, Graphs, Bank, History, Settings
  components/    # reusable UI (form controls, LineChart, docked rest timers)
  navigation/    # tab + stack navigators
  timers/        # rest-timer context + local-notification helpers
  settings/      # app-wide settings (units) context
  data/          # bundled exercise bank
drizzle/         # generated SQL migrations (applied on app start)
docs/            # design.md + wireframes.md
```

## Data & migrations

- All data lives in a local SQLite database (`progressive-overload.db`); nothing leaves the
  device except when you explicitly export a backup.
- The schema is defined in [`src/db/schema.ts`](src/db/schema.ts). After changing it, run
  `npx drizzle-kit generate` to emit a migration into `drizzle/`; migrations are applied
  automatically on app start.
- **Backup:** Settings → Backup → *Export backup (JSON)* shares a full snapshot; *Import
  backup* restores one (a full replace — restart the app afterwards).

## License

See [LICENSE](LICENSE).
