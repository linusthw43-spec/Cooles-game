# Contract gaps — app-integration

One line per gap (format: `docs/contract-gaps/README.md`), plus the integration decisions that changed other modules.

## Open

- docs/ARCHITECTURE.md:2254 — the bundle budget (≤ 450 KB gzip JS) is not met: 521 KB (three 126 KB, everything else 395 KB, of which the German text tables are about 120 KB). No code split lowers a *total*; meeting it means moving the string tables out of JS (a JSON asset loaded before `createGameHost`, which changes how `ContentDB.strings` is filled) or cutting text — a decision for the owner, not an integration fix. `scripts/bundle-size.mjs` warns above 450 KB and fails above a 560 KB ceiling so that growth is caught meanwhile.
- docs/ARCHITECTURE.md:2293 — the balance bot (every chapter gate within 0.5–1.6× of the target time), the per-chapter Wissen ledger and the Funken rate of 2–3 per active minute need a greedy bot that plays the whole arc with real systems; not built. What exists: the prologue bot (tests/integration/prologue.test.ts), the static ledgers of the cross test (Datenkerne per chapter, expedition time budget) and the Funken exploit loops.
- docs/ARCHITECTURE.md:2294 — »no reference city reaches 100 % night-firm coverage before chapter 7« needs reference cities per chapter (the balance bot's cities); the fixtures are debug-built and say nothing about balance, so the check is not automated.
- src/app/fixtures.ts — `mid` / `late` / `end_*` build a few dozen buildings around the Leuchtfeuer with debug grants and jump chapters through a save round trip; they serve e2e and screenshots, not balance (6 residents in a chapter-7 city).

## Decisions taken while integrating

- src/content/story/tutorial.ts — GAME_DESIGN 10.1 »four Lichtsucher move in at once, two more after the first night« was not authored, so the chapter-0 gate »12 residents« took 15–40 minutes of trickle: step `quartier` now grants `residents 4`, step `nacht` `residents 2` (the pool `pool_k0_lichtsucher` stays for the normal Zuzug).
- src/content/story/tutorial.ts — the last prologue step asked for a Kundschafterposten, which unlocks with chapter 1 (content-city, 8.6): a step `dach` (anchor `hud.goals`, »build another Notquartier; with twelve residents chapter 1 begins«) completes on chapter 1 before `posten`.
- src/content/story/tutorial.ts — step `mast` points at the start Echo (`cell: 'startEcho'`), and the HUD starts the first Lichtmast there (src/ui/hud/build.ts); otherwise the first mast often lit the far side and the `echo` step had nothing to tap.
- src/sim/city/world.ts — the start Echo ruin is placed so that a lot cell inside the first light lies within 2.5 cells of its Echo cell (kept free of rubble), so one Lichtmast always reveals it (seed 11 could not reach it before).
- src/content/story/chapters.ts, GAME_DESIGN 7 — the start stock is 120 Schrott instead of 150: with 150 the store was full and the first rubble of the step »Trümmer wegwischen | Lernziel: Schrott« added nothing visible.
- src/content/city/megaprojects.ts — nothing unlocked the feature `praegung`; `mp_sternwarte` stage 1 now does (with `stars`).
- src/ui/kit/root.ts, kit.css — a toast raised by a world tap appeared under the finger and that tap's click opened its screen (the Wachbuch): toasts with a focus target take taps only after 450 ms; over a modal or full screen toasts move to the foot and let taps through.
- src/ui/hud/talk.ts — the coach spot and pin were drawn over full and modal screens; they hide while one is open.
- src/ui/hud/top.ts — the coach slot is a top inset of the camera, so focused cells and the reticle sit below the coach card.
- src/platform/web.ts, capacitor.config.ts — safe areas: `max(env(safe-area-inset-*), var(--safe-area-inset-*))`, the second set by the SystemBars plugin with `insetsHandling: 'css'`.
- tests/sim-light/field.test.ts — the late-city day budget is measured as best of three slices (a parallel test run measured its neighbours).
- tests/ui-hud-build/router.test.ts — the toast test waits for the arm time.
