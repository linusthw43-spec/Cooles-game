# AFTERLIGHT

A city builder about light. Android (Capacitor) and PWA; TypeScript, Vite and three.js.

- Game design (German): `docs/GAME_DESIGN.md`
- Binding technical contract: `docs/ARCHITECTURE.md`

```
npm ci
npm run dev          # Vite dev server
npm run typecheck    # tsc for the app and for the DOM-free sim project
npm run lint
npm test             # vitest (node)
npm run build        # dist/
npm run e2e          # Playwright smoke run against vite preview (needs a build)
```

This file is a foundation stub; `app-integration` completes it (how to play, test and get the APK).
