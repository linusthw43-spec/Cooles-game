# AFTERLIGHT

A city builder about light, for Android (Capacitor) and as a PWA. It is written in TypeScript with Vite and three.js. Every
model, texture and sound is procedural, and the player-facing text is German.

- Game design (German): `docs/GAME_DESIGN.md`
- Binding technical contract: `docs/ARCHITECTURE.md` (decisions on open points: `docs/contract-gaps/RESOLVED.md`)

## Playing

Start a new game on the title screen. Kandela, the city's voice, guides you through the prologue: wipe away rubble, set up
a Lichtmast, tap the first Echo, send a team out, name the city and get through the first night. The first chapter begins
once twelve residents live in the city. Controls:

- one finger: pan; tap: select or build
- two fingers: zoom, and twisting rotates (above 15°)
- double tap and drag: zoom with one finger
- compass: turns the view back to north

The game saves itself (on autosave, on leaving and on pause). After a break, an overview shows what happened meanwhile.

## Development

```
npm ci
npm run dev          # Vite dev server
npm run typecheck    # tsc for the app and for the DOM-free sim project
npm run lint         # oxlint
npm test             # vitest: unit, content cross checks, integration (prologue bot, saves, offline, Funken loops)
npm run build        # dist/
node scripts/bundle-size.mjs   # gzip size of the JS bundle against the budget
npm run e2e          # Playwright against vite preview (needs a build)
npm run shots        # pinned screenshots into artifacts/shots (needs a build)
```

`e2e` and `shots` start `vite preview` on port 4173. Set `AFTERLIGHT_E2E_PORT` to run several side by side. `e2e` plays the
prologue by touch up to the first expedition and its report. It also checks the gestures, reload and offline catch-up,
the layouts (portrait, landscape, small, 130 % text), the render budgets per quality preset, context loss and memory.
On a failure it writes a screenshot to `artifacts/`.

URL parameters for development: `?test=1` (deterministic, exposes `window.__afterlight`), `seed=<n>`, `quality=low|medium|high`
and `fixture=new|prolog|mid|late|end_morgen|end_abend` (debug-built game states).

## Android

```
npm run android:sync          # build + npx cap sync android
cd android && ./gradlew assembleDebug
```

This needs JDK 21 and the Android SDK. The debug keystore `android/afterlight-debug.keystore` is committed on purpose (it is not a
secret), so every build installs over the last one.

Without a local SDK, get the APK from CI. The workflow `Android debug APK` (`.github/workflows/android.yml`) builds every
push to `main` and on `v*` tags, and you can also start it by hand. Download the artifact `afterlight-debug-apk` and install
`afterlight-<commit>-debug.apk` (allow installs from unknown sources). For `v*` tags the APK is attached to the release too.

## PWA

`npm run build` writes a manifest and a service worker (`public/sw.js`) that caches the app shell for offline play. Serve
`dist/` over HTTPS and use »Zum Startbildschirm hinzufügen«.

## CI

`.github/workflows/ci.yml` runs typecheck, lint, test, build, the bundle check, e2e and shots. Screenshots and failure
artifacts are uploaded.
