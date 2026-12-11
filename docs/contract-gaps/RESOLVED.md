# Resolved contract gaps

Maintained by `app-integration`: every gap of the module files, with its resolution. »Adopted« means the module's
workaround is now the contract (ARCHITECTURE is read together with this file); »Fixed« means the code changed; »Open«
lists what is still undecided. The `// CONTRACT-GAP` markers stay in the code as pointers to the decision.

## content-city

- style.ts:16 — ruin archetypes without chapter scaling or family — **Adopted**: 4 families × 7 chapters, ids `<family>` / `<family>_k<n>`; render reads the family from the prefix. No archetype names (none are shown).
- buildings.ts:121 — `wasserwerk` "coast or Sohle" — **Adopted**: `lot` restricted to `glashafen` and `sohle`.
- buildings.ts:139 — no per-building level gate for the Unterschlupf — **Adopted**: it follows the global gates `ha2` / `ha7`.
- buildings.ts:262 — Gartendeck comfort next to Wabensegmente has no field — **Adopted**: Grün aura plus output adjacency; the comfort point is dropped.
- landmarks.ts:154 — no storm-scoped modifier phase — **Adopted**: the Blitzfänger pays during a Dämmerflut; its text says so.
- landmarks.ts:87 — no flat Wissen stat — **Adopted**: `wissenOutput` +15 %, text »Wissen +15 %«.
- progression.ts:125 — no requirement for one district's Zuversicht — **Adopted**: Altfeuer + half lit + `zuversichtMax >= 85`.
- progression.ts:127 — per-district counters `quellenTended.<d>`, `ruinsPreserved.<d>`, `level3.<d>` — **Adopted** and **checked**: tests/content/cross.test.ts asserts that every counter a requirement names is written in src/sim.
- progression.ts:59 — rank titles only as strings — **Adopted** (city titles, gender-neutral).
- style.ts:9 — found accents 8..11 have no unlock field — **Adopted**: `BASE_ACCENTS = 8`; the UI offers an accent ≥ 8 only when its `lichtfarben` codex entry is held.
- megaprojects.ts:173 — Wunder rewards without content fields — **Adopted**: render and UI key them off the stage; ring events are `proc.ringEvents`.
- megaprojects.ts:18 — pools of megaproject stages not named in 5.2a — **Adopted** and **checked**: the cross test asserts that every pool is opened by exactly the owning half.
- megaprojects.ts:17 — deeds reference story ids the city half cannot check — **Fixed**: the cross test checks nodes, research and flags named by deeds.
- buildings.ts:239 — `kundschafterposten`, `laternenplatz`, `gruenflaeche`, `marktplatz` unlock by chapter — **Adopted** and **checked** (exactly one unlock way per building). Consequence for the prologue: see app-integration.md (step `dach`).
- buildings.ts:282 — which decoration a `bp_zier_<n>` extends — **Adopted**: sim-city's order (baumreihe, leuchtbanner, lichtskulptur, brunnen).
- research.ts:21 — tier opens with its chapter — **Adopted**: `gate: { k: 'chapter', min: tier }`.
- research.ts:39 — `li3`, `er1`, `ex1` switch read-outs, no stat — **Adopted**: readers check `research.done`.
- research.ts:103 — repeatable node modifiers — **Adopted**: one repetition per `vf_<line>`, sim-economy scales by the count.

## content-story

- nodes.ts:7 — loot sizing repeats `se` / `tierLoot`; tier caps only as prose — **Adopted**; the cross test checks the expedition time budget against `TIER_CAP_MIN` and ≤ 60 % of the chapter target.
- events.ts:220 — 22 further place events `ev31`–`ev52`, more entries than the brief counted — **Adopted**.
- specialists.ts:4 — city-wide parts of a lead are `passive` — **Adopted**.
- legacy.ts:8 — no »verdämmert« immunity stat — **Adopted**: »Pfiff« halves member status durations.
- legacy.ts:24 — an Eid cannot lock a building — **Adopted**: `lightRadius` −99 on the Zehrlampe; the text says so.
- specialists.ts:116 — Fährte stances not given by the design — **Adopted** as authored.

## life-fx-audio

- mood.ts:23 — boot passes `litShareOnScreen` 0.5 — **Adopted**: audio samples the unlit share around the camera itself; boot keeps passing the neutral 0.5 and the field is informational.
- engine.ts:176 — no quality preset for audio — **Adopted**: 48 voices, 24 after three late scheduler ticks in 10 s.
- render/life/index.ts:266 — ending day only in the chronicle — **Adopted**; a `story.endingDay` field is a candidate for save version 2.

## render-buildings

- state.ts:111 — `RuinState` has no start tick — **Adopted**: the layer interpolates from the first tick it saw.
- fixtures.ts:47 — the late fixture builds only around the Leuchtfeuer — **Open**: the district screenshots of `npm run shots` frame each district's centre, which shows its terrain, ruins and landmarks but no city of its own (app-integration.md).

## render-world

- index.ts:242 — district ground palette is a hue hint — **Adopted**.
- index.ts:556 — fog sheet at full resolution on `low` — **Adopted** (cheaper than the composite).
- index.ts:574 — 30 fps cap step has no host channel — **Adopted**: the renderer skips frames and reports `fpsCap`.
- parts.ts:273 — bloom by luminance threshold — **Adopted**.
- controls.ts:208 — megaproject sites picked by footprint — **Adopted**.
- controls.ts:413 — gesture timing uses `event.timeStamp` — **Adopted**; under SwiftShader CDP input still arrives late, so the e2e run sends the double-tap-drag as one burst of pointer events (tests/e2e/play.cjs).
- controls.ts:551 — 30° FOV across the shorter side — **Adopted**.

## sim-city

- derived.ts:22 — `FixedSite.id` values — **Adopted** as listed.
- commands.ts:14 — negative ids address ruin and landmark timers — **Adopted** (the HUD uses the same convention).
- ARCHITECTURE 1551 — `bp_zier_<n>` variant order — **Adopted**.
- ARCHITECTURE 1563 — `cache` pickups from salvaged ruins (20 %) — **Adopted**.
- queries.ts:55 — Fensterbitte aura check reads `derived.aura` — **Adopted**.
- ARCHITECTURE 1563 — Chronik key `fensterbitte` — **Adopted**.
- queries.ts:37 — lit share read from `derived.light.litByDistrict` — **Adopted**.
- state.ts:98 — refund bookkeeping in `state.ext.city` — **Adopted** (it is saved; sanitize keeps `ext`).
- ARCHITECTURE 1535 — street connectivity over Street + Plaza — **Adopted**.
- ARCHITECTURE 1532 — ring street along the land border, quay kept free — **Adopted**.
- ARCHITECTURE 1559 — when a megaproject is available — **Adopted**.
- events.ts:15 — no event for a pinned drip or a finished move — **Adopted**: observers read state.
- queries.ts:15 — `buildCost` without position — **Adopted**.
- tests/kernel/host.test.ts:51 — fixed cell (58, 58) for the test Lichtmast — **Fixed**: the test picks the first cell `canPlace` accepts near the Leuchtfeuer.
- ARCHITECTURE 1546 — work no crew started is refunded in full on demolish — **Adopted**.
- ARCHITECTURE 1555 — rubble counts only in open districts — **Adopted**.
- ARCHITECTURE 1563 — scope of the phase spawn — **Adopted**.
- ARCHITECTURE 1561 — Umbetten swaps remove + add — **Adopted**; counters `demolished` / `builtTotal` include Umbetten.

## sim-economy

- index.ts:153 — `balance.baseMods` collected by sim-economy — **Adopted**.
- people.ts:133 — `residents` effect without PoolKind — **Adopted** (source prefix decides).
- index.ts:122 — flood Zuversicht owner — **Adopted** (`z.ereignisse` for a game-day).
- rt.ts:18 — at most three HUD resources — **Adopted** (ARCHITECTURE 22.3 wins over the brief).
- people.ts:133 — `zuversicht().target` unclamped — **Adopted**.
- progress.ts:191 — rank parts `dekor`, `bonus` — **Adopted**; strings exist.
- queries.ts:144 — `wissenSources()` keys — **Adopted**.
- queries.ts:71 — `workforceImpact` measures staffing ratios — **Adopted**.
- queries.ts:63 — `research().progress` unit — **Adopted**.
- rt.ts:10 — on-demand generators start below 30 % battery — **Adopted**.
- structure.ts:309 — `kantineFood` default for the test fixture — **Adopted**.
- trade.ts:1 — trade overflow goes to the Rücklage — **Adopted**.
- structure.ts:199 — float aura field inside the module — **Adopted**.
- progress.ts:51 — Funken anti-loop memory `fp.<type>.<x>.<y>` — **Adopted** and **checked**: tests/integration/loops.test.ts runs place/demolish and upgrade/demolish loops.
- kernel/index.ts:447 — re-invalidation after load — **Adopted**.
- research.ts:188 — protected story node moves to the head — **Adopted**.
- index.ts:54 — Blassland change detection — **Adopted**.

## sim-light

- sim.ts:62 — forecast uses current-phase stat values — **Adopted**.
- stats.ts:16 — Ankerwetter scoped per building type — **Adopted**.
- derived.ts:44 — on-demand generators count as running when `bereit` — **Adopted**.
- state.ts:18 — default Morgen night window — **Adopted**.
- state.ts:50 — `windowDay`, `dsActive` in `state.ext.light` — **Adopted**.
- state.ts:27 — Rückzug and Sparbetrieb state in `state.ext.light` — **Adopted**.
- events.ts:31 — `light/pulse` one drain later — **Adopted**.
- ARCHITECTURE 1573 — always a full recompute — **Adopted** (1.4 ms on the late fixture).
- ARCHITECTURE 1573 — `rebuild` is silent — **Adopted**.
- GAME_DESIGN 220 — dimmed sources are smaller discs (ARCHITECTURE 12.2 wins) — **Adopted**; the forecast runs the night pass.

## sim-narrative

- index.ts:12 — no flag modifiers — **Adopted**.
- index.ts:53 — `reportsWaiting` counts every team at home — **Adopted** and **checked** (tests/integration/offline.test.ts).
- queries.ts:45 — `exp.leader.none` and Alltags-Echo keys optional — **Adopted**.
- queries.ts:128 — claimed reports cached for the session — **Adopted**.
- queries.ts:176 — legacy points; the host subtracts perk costs — **Fixed** in src/app/GameHost.ts (`legacyCarry` subtracts the bought perks and drops unknown perk and Eid ids).
- rings.ts:13 — tier caps duplicated — **Adopted** (checked against content by the cross test).
- rt.ts:127 — KI name after Abend — **Adopted**.
- story.ts:3 — Zwielicht epilogue and Fensterbitten not simulated by narrative — **Adopted** (sim-city fulfils Fensterbitten).
- expeditions.ts:21 — foray fragments in `state.ext.narrative` — **Adopted**.

## ui-hud-build

- queries.ts:70 — `knownResources()` mirrored in the HUD — **Adopted**.
- ports.ts:50 — placement start cell — **Adopted**; during the prologue step `mast` the first Lichtmast starts next to the start Echo (src/ui/hud/build.ts) so that confirming the suggestion lights it.
- commands.ts:14 — negative timer ids — **Adopted**.
- ports.ts:17 — 1.5 s settle window after `app/simReplaced` — **Adopted**.
- ARCHITECTURE 15.2 — Lager chip in the second row — **Adopted** (the e2e layout check asserts at most five chips in the top row).
- content.ts:340 — settlement name suggestions as strings — **Adopted**.

## ui-screens

- components.ts:222 — own pan/zoom surface with `focus` — **Adopted**.
- ports.ts:40 — `importSave` error codes `parse`, `crc`, `newer`, `app`, `empty` — **Adopted**; GameHost returns exactly these.
- ports.ts:87 — no Tageszeit slider in photo mode — **Adopted**.
- UiPort 13.5 — trade, photo, settings, legacy reached from Stadt / Wachbuch — **Adopted**.
- story/ending — the assembly opens `ending` itself — **Adopted**.
- BlueprintId — blueprints named after their research node — **Adopted**.
- codex — every found constellation can be named — **Adopted**.
- UiPort.open — chapter screen queues cards — **Adopted**.
- expedition/claim — the report builds the chest from the claim's events — **Adopted**.

## app-integration

See app-integration.md for the decisions taken while integrating, and for what is still open.
