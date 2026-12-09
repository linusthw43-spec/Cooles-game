# AFTERLIGHT — Architecture (binding technical contract)

Status: **binding**. This document is the contract between the foundation engineer and eleven module engineers who implement in parallel, in the same working tree, without seeing each other. The game design is in `docs/GAME_DESIGN.md` (German); ids and numbers there and here are the same. Where this document and the design document disagree on a *type or signature*, this document wins; where they disagree on a *number or text*, the design document wins.

Rules of the road:

1. **Only write inside the paths your module owns** (section 3). Never edit `src/core/**`, `src/sim/kernel/**`, `tests/fixtures/**` or another module's paths.
2. If a contract is missing or wrong, do not change it. Work around it locally, mark the spot with `// CONTRACT-GAP: <what>` and add one line to `docs/contract-gaps/<module-id>.md` (each module owns its own file there). The `app-integration` module resolves gaps at the end.
3. Exported signatures listed in this document are frozen. Internals are yours.
4. Player-facing text is German and lives only in string tables (section 11). Code, comments, identifiers, commit messages: English.
5. No binary assets anywhere in the repo, except the Gradle wrapper jar and generated launcher icons under `android/`.

---

## 1. Product constraints

| Topic | Decision |
|---|---|
| Language / build | TypeScript (strict) + Vite, ES modules, target `es2020`, `base: './'` |
| 3D | three.js, `WebGLRenderer` on WebGL2 only (no WebGPU/TSL, no `three/addons`) |
| UI | DOM/CSS overlay with small custom helpers, no framework |
| Audio | WebAudio synthesis, native nodes only (no AudioWorklet), no audio files |
| Android | Capacitor 8 project in `android/` (committed); debug APK built by GitHub Actions |
| Browser | Same build is a PWA; this is how we test (Playwright + headless Chromium/SwiftShader) |
| Simulation | Pure deterministic TypeScript, no DOM/three imports, fixed timestep, node-testable |
| Save | Versioned JSON in `localStorage` (mirrored to Capacitor Preferences on Android), with migrations |
| Monetisation | None. No ads, no IAP, no network calls at runtime |

### 1.1 Toolchain pins (verified with `npm view` on 2026-12-09; Node 22.23, npm 10.9)

Runtime dependencies: `three@0.187.0`, `@capacitor/core@8.6.3`, `@capacitor/android@8.6.3`, `@capacitor/app@^8`, `@capacitor/haptics@^8`, `@capacitor/preferences@^8`. Nothing else.

Dev dependencies: `typescript@7.0.2` (typecheck only; Vite transpiles), `vite@8.4.2`, `vitest@5.1.2`, `@types/three@0.187.0`, `oxlint@1.97.0`, `@capacitor/cli@8.6.3`.

- **Capacitor 8, not 9:** the Capacitor 9 CLI requires Node ≥ 24 and does not run in this sandbox.
- **Playwright is preinstalled globally.** Do not add it to `package.json`, do not run `playwright install`. E2E scripts are CommonJS (`tests/e2e/*.cjs`) and use `require('playwright')`.
- No Android SDK in the sandbox. `npx cap sync android` works locally; the APK is built in CI only.

### 1.2 npm scripts (foundation provides)

| Script | Does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | `vite build` to `dist/` |
| `npm run preview` | serve `dist/` on port 4173 |
| `npm run typecheck` | `tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.sim.json` |
| `npm run lint` | `oxlint src tests` |
| `npm test` | `vitest run` (node environment) |
| `npm run e2e` | `node tests/e2e/run.cjs` against `vite preview` |
| `npm run shots` | `node tests/e2e/shots.cjs` (writes screenshots to `artifacts/shots/`, git-ignored) |
| `npm run android:sync` | `npm run build && npx cap sync android` |

`tsconfig.sim.json` compiles `src/core`, `src/content`, `src/sim` with `lib: ["ES2022"], types: []`, so `document`, `window`, `performance`, `console` and timers are compile errors there. Test files are excluded from that project.

---

## 2. Directory layout

```
docs/                      GAME_DESIGN.md, ARCHITECTURE.md, contract-gaps/<module>.md
src/
  core/                    frozen contracts and tiny pure utilities (foundation)
  content/
    index.ts               assembles ContentDB (foundation; imports the files below)
    city/                  buildings, light, districts, landmarks, megaprojects, research, edicts, balance …
    story/                 chapters, dialogues, echos, specialists, expedition nodes/events, grammar …
    strings/               German string tables, one file per owner (section 11)
  sim/
    kernel/                createSim, clock, rng streams, events, modifiers, effects, requirements, stats (foundation)
    save/                  serialize, migrate, sanitize
    city/                  world generation, placement, construction, ruins, landmarks, megaprojects, pickups
    light/                 light field, network, energy, day/night pressure, Dämmerquellen, Dämmerflut
    economy/               production, storage, population, Zuversicht, trade, edicts, research, Funken, rank
    narrative/             expeditions, specialists, story director, echos, endings, legacy, tutorial
  app/                     composition root, GameHost, settings store, debug/test hook
  render/
    shared/                RenderContext, RenderLayer, shared uniforms, shared GLSL chunk, palette
    world/                 Renderer facade, lighting rig, sky, ground, water, light-field texture, Dämmer, camera, input, picking, quality, post
    buildings/             procedural geometry kit, blueprints, chunk batcher, ruins, landmarks, megastructures, greenery, ghost, thumbnails
    life/                  agents (citizens, drones, convoy, maglev), beams, particles, pickups, Schemen
  audio/                   AudioEngine, composer, ambience, sfx
  ui/
    kit/                   dom helpers, components, tokens.css, icons, UiRoot/router
    hud/                   HUD, build menu, inspector, placement flow, goals, alerts, dialogue bubble, tutorial coach marks
    screens/               title, expeditions, event dialog, research, Wachbuch, Stadt, specialists, settings, chapter/ending/offline, photo mode
  platform/                Platform interface implementations (web, capacitor)
tests/
  fixtures/                test content + state builders (foundation)
  kernel/                  foundation tests
  <module-id>/             one directory per module
  content/                 content validation (split by file, see section 3)
  integration/             full-content playthrough bot, determinism (app-integration)
  e2e/                     Playwright scripts (app-integration)
android/                   Capacitor Android project
public/                    manifest.webmanifest, sw.js, icon.svg
scripts/                   gen-icons.mjs and other build helpers
.github/workflows/         ci.yml, android.yml
```

### 2.1 Import rules (enforced by `tests/kernel/architecture.test.ts`, which scans import statements)

| Layer | May import | Must not import |
|---|---|---|
| `core` | nothing | anything |
| `content` | `core` | everything else; no logic beyond pure data construction |
| `sim/*` | `core`, `sim/kernel`, own directory; **types only** from `content` | other sim modules' directories, three, DOM, `Date`, `Math.random`, `console` |
| `app` | everything | — |
| `render/*` | `core`, `render/shared`, own directory, `three` | `sim/*` (read state through `SimView` only), `ui`, `audio` |
| `audio` | `core` | three, DOM other than WebAudio, `ui`, `sim/*` |
| `ui/*` | `core`, `ui/kit`, own directory | three, `sim/*`, `render/*` (use `RenderPort` from `core/ports`) |
| `platform` | `core`, `@capacitor/*` | everything else |

Sim systems never call each other. They communicate through `GameState`, `Derived`, events and modifiers (section 7).

### 2.2 Naming conventions

- Files: `camelCase.ts` for modules, `PascalCase.ts` for a file whose main export is a class, `*.test.ts` for tests, `*.glsl.ts` for shader strings, `*.css` next to the UI code that uses it.
- Ids: lower-case ASCII snake_case (`lichtrelais`, `garten_der_namen`); German umlauts are transliterated (`ae`, `oe`, `ue`, `ss`). Ids are never shown to the player.
- Types `PascalCase`, functions and variables `camelCase`, constants `UPPER_SNAKE`.
- Events and commands: `'domain/verb'` strings (`'building/placed'`, `'build/place'`).
- String keys: dot-separated, see section 11.
- No default exports. Every directory that is a module boundary has an `index.ts` exporting exactly the symbols named in this document.
- CSS classes are prefixed: `k-` (kit), `hud-`, `scr-`.

---

## 3. Modules and file ownership

The foundation creates **every** file path named below, either fully implemented (marked ✔) or as a compiling stub with the final exported signature. After the foundation is merged, ownership passes to the module listed. The app must boot and `npm run typecheck && npm test && npm run build` must pass at every point in time.

### 3.0 Foundation (built first, not a parallel module)

| Path | Content |
|---|---|
| `package.json`, lockfile, `tsconfig*.json`, `vite.config.ts`, `vitest.config.ts`, `.oxlintrc.json`, `.gitignore`, `index.html`, `capacitor.config.ts` | ✔ scaffold |
| `src/core/**` | ✔ all contracts of sections 4–11 and 13.1–13.4 (`UiScreenId`, `UiAnchorId` and `FocusTarget` are also declared in core; `UiPort`, `ScreenDef`, `UiDeps` live in `src/ui/kit/api.ts`) |
| `src/sim/kernel/**` | ✔ kernel (section 7) |
| `src/sim/save/**` | ✔ v1 serialize/migrate/sanitize (ownership passes to `app-integration`) |
| `src/content/index.ts` | ✔ assembles `ContentDB` from the module files |
| `src/content/strings/index.ts`, `src/content/strings/de/common.ts` | ✔ `t()` backing tables; common strings (resource names, units, generic buttons) |
| `tests/fixtures/**`, `tests/kernel/**` | ✔ `makeTestContent()`, `makeTestSim()`, kernel tests, architecture test |
| Every stub file of every module | compiling stubs: 4 no-op sim systems, minimal content (enough for a bootable sandbox: Leuchtfeuer, Unterschlupf, 6 starter buildings, 1 district), a renderer that shows ground + boxes for buildings, a HUD with resource chips and a build list |
| `src/app/**`, `src/platform/**`, `src/ui/kit/**`, `src/render/shared/**` | ✔ working first versions (ownership passes as listed below) |
| `android/**`, `.github/workflows/**`, `public/**`, `scripts/**` | ✔ generated Capacitor project, workflows, manifest (ownership passes to `app-integration`) |

### 3.1 Parallel modules (disjoint ownership)

| Module id | Owns | Exports that others rely on |
|---|---|---|
| `sim-city` | `src/sim/city/**`, `tests/sim-city/**` | `citySystem: SimSystem`, `generateWorld(content, seed): WorldGen`, `createCityQueries(ctx): CityQueries` |
| `sim-light` | `src/sim/light/**`, `tests/sim-light/**` | `lightSystem: SimSystem`, `createLightQueries(ctx): LightQueries` |
| `sim-economy` | `src/sim/economy/**`, `tests/sim-economy/**` | `economySystem: SimSystem`, `createEconomyQueries(ctx): EconomyQueries` |
| `sim-narrative` | `src/sim/narrative/**`, `tests/sim-narrative/**` | `narrativeSystem: SimSystem`, `createNarrativeQueries(ctx): NarrativeQueries` |
| `content-city` | `src/content/city/**`, `src/content/strings/de/city.ts`, `tests/content/city.test.ts` | `cityContent: CityContent` |
| `content-story` | `src/content/story/**`, `src/content/strings/de/story.ts`, `tests/content/story.test.ts` | `storyContent: StoryContent` |
| `render-world` | `src/render/world/**`, `src/render/shared/**`, `src/render/index.ts`, `tests/render-world/**` | `createRenderer(canvas, game, opts): Promise<RenderPort>` |
| `render-buildings` | `src/render/buildings/**`, `tests/render-buildings/**` | `createBuildingsLayer(rc): BuildingsLayer` |
| `life-fx-audio` | `src/render/life/**`, `src/audio/**`, `tests/life-fx-audio/**` | `createLifeLayer(rc): RenderLayer`, `createAudio(): AudioPort` |
| `ui-hud-build` | `src/ui/kit/**`, `src/ui/hud/**`, `src/ui/index.ts`, `src/content/strings/de/hud.ts`, `tests/ui-hud-build/**` | `createUi(root, deps): UiPort`, `registerHud(ui)` |
| `ui-screens` | `src/ui/screens/**`, `src/content/strings/de/screens.ts`, `tests/ui-screens/**` | `registerScreens(ui)` |
| `app-integration` | `src/app/**`, `src/main.ts`, `src/platform/**`, `src/sim/save/**`, `tests/integration/**`, `tests/e2e/**`, `android/**`, `public/**`, `scripts/**`, `.github/**`, `README.md`, `docs/contract-gaps/RESOLVED.md` | the shipped game |

`app-integration` runs after the other eleven and is additionally allowed to touch any file to resolve contract gaps and integration bugs.

Each module also owns `docs/contract-gaps/<module-id>.md`.

---

## 4. Core primitives (`src/core`)

Files: `constants.ts`, `ids.ts`, `types.ts`, `grid.ts`, `rng.ts`, `bus.ts`, `stats.ts`, `content.ts`, `state.ts`, `derived.ts`, `commands.ts`, `events.ts`, `sim.ts`, `queries.ts`, `ports.ts`, `strings.ts`, `index.ts` (re-exports everything).

### 4.1 Constants

```ts
export const TICK_MS = 250;                 // 4 Hz fixed timestep
export const TICKS_PER_SECOND = 4;
export const TICKS_PER_MINUTE = 240;        // all content rates are "per minute"; per tick = rate / 240
export const DAY_TICKS = 2400;              // one game-day = 10 real minutes
export const PHASE_START = { tag: 0, daemmerung: 1320, nacht: 1440, morgengrauen: 2280 } as const;
export const NEW_GAME_TICK = 2280;          // a new game starts at dawn after the prologue night
export const MAP_W = 128, MAP_H = 128, CHUNK = 16;   // 8 x 8 chunks
export const SAVE_VERSION = 1;
export const OFFLINE_FULL_SIM_MAX_MS = 5 * 60_000;   // shorter absences are simulated tick by tick
export const OFFLINE_TIMER_CAP_TICKS = 16 * 60 * TICKS_PER_MINUTE;
export const EPS = 1e-6;
```

Quantities are plain `number`s in player units (12.5 Schrott), not fixed point. Determinism holds within one JS engine, which is what the tests need. Sim code must not use `Math.random`, `Date`, `Math.sin/cos/tan/exp/log` on state-affecting paths (use the helpers in `core/grid.ts` and tables). Comparisons against costs use `EPS`.

### 4.2 Ids (`ids.ts`)

```ts
export type GoodId = 'schrott' | 'wasser' | 'nahrung' | 'bauteile' | 'lichtglas' | 'legierung' | 'photonik' | 'kernzellen';
export type ResourceId = GoodId | 'wissen' | 'datenkerne' | 'funken';
export const GOODS: readonly GoodId[];            // in the order above (= tier order)
export const RESOURCES: readonly ResourceId[];

export type DistrictId = 'laternenviertel' | 'glashafen' | 'athenaeum' | 'sohle' | 'wabe' | 'lichthof' | 'anker';
export const DISTRICTS: readonly DistrictId[];    // in this order; index + 1 is the value in WorldGen.district

export type BuildCategory = 'licht' | 'energie' | 'versorgung' | 'wohnen' | 'produktion' | 'logistik' | 'wissen' | 'erkundung' | 'gemeinschaft' | 'dekor';

export type BuildingId =
  // licht
  | 'leuchtfeuer' | 'altfeuer' | 'lichtquell' | 'lichtmast' | 'lichtrelais' | 'lichtbogenturm' | 'mooslicht' | 'zehrlampe'
  // energie
  | 'solarsegel' | 'brennkammer' | 'speicherbank' | 'windfaenger' | 'gezeitenturbine' | 'geothermiesonde' | 'lichtkernreaktor' | 'kranzempfaenger'
  // versorgung
  | 'kondensator' | 'hydrokultur' | 'pilzkeller' | 'algenbecken' | 'gewaechshaus' | 'wasserwerk' | 'kantine' | 'klinik'
  // wohnen
  | 'unterschlupf' | 'notquartier' | 'wohnmodul' | 'hausboot' | 'wohnturm' | 'wabensegment'
  // produktion
  | 'bergungshof' | 'werkstatt' | 'glashuette' | 'schmelzwerk' | 'photoniklabor' | 'kernschmiede' | 'demontagewerk'
  // logistik
  | 'depot' | 'zisterne' | 'drohnenhub' | 'bahnstation'
  // wissen
  | 'archiv' | 'labor' | 'schule'
  // erkundung
  | 'kundschafterposten' | 'funkturm'
  // gemeinschaft
  | 'laternenplatz' | 'marktplatz' | 'tauschposten' | 'gartendeck' | 'lichtdeck' | 'garten_der_namen' | 'schwellenhaus' | 'wunder'
  // dekor
  | 'gruenflaeche' | 'baumreihe' | 'leuchtbanner' | 'lichtskulptur' | 'brunnen' | 'musterlampe' | 'fundsockel';
export const BUILDING_IDS: readonly BuildingId[];

export type LandmarkId =
  | 'lampenwerk' | 'schleifenbahnhof' | 'wasserturm'                 // laternenviertel
  | 'trockendock' | 'kuehlhaus' | 'zollhaus'                         // glashafen
  | 'hoersaalzentrum' | 'lesesaal' | 'druckerei'                     // athenaeum
  | 'zisterne_der_tausend_lampen' | 'ventilhalle' | 'markthoehle'    // sohle
  | 'palmenhaus' | 'wabe7' | 'nachthaus'                             // wabe
  | 'ratssaal' | 'urkundenamt' | 'kolonnade'                         // lichthof
  | 'montagehalle' | 'wetterstation' | 'himmelsdeck';                // anker
export const LANDMARK_IDS: readonly LandmarkId[];

export type MegaprojectId =
  | 'mp_altfeuer' | 'mp_molenfeuer' | 'mp_sternwarte' | 'mp_schleife' | 'mp_wabenkern' | 'mp_halle' | 'mp_anker'   // chapters 1..7
  | 'w_lichtdom' | 'w_weltenuhr' | 'w_himmelsgarten' | 'w_bibliothek' | 'w_tiefenspeicher' | 'w_fernfeuer';       // Wunder (endless)
export const MEGAPROJECT_IDS: readonly MegaprojectId[];

export type SpecialistId = 'ilka' | 'yaro' | 'nuri' | 'sunniva' | 'tome' | 'jorinde' | 'odile' | 'wenzel';
export type SkillId = 'technik' | 'spuersinn' | 'wissen' | 'zuspruch' | 'ausdauer';
export type ResearchBranch = 'licht' | 'energie' | 'leben' | 'handwerk' | 'erkundung' | 'erinnerung';
export type EndingId = 'morgen' | 'abend' | 'zwielicht' | 'waechter';
export type DifficultyId = 'gelassen' | 'standard' | 'fordernd';
export type DayPhase = 'tag' | 'daemmerung' | 'nacht' | 'morgengrauen';
export type AuraKind = 'gruen' | 'kultur' | 'rauch';
export type DepositKind = 'schrotthalde' | 'waermeschacht' | 'alte_zisterne' | 'fruchthof';
export type FeatureId =
  | 'expeditions' | 'research' | 'specialists' | 'funken' | 'nightModes' | 'forecast' | 'trade' | 'edicts' | 'flood'
  | 'pressureOverlay' | 'sealing' | 'accentColors' | 'praegung' | 'autonomy' | 'rings' | 'wunder' | 'legacy' | 'photo' | 'stars';

// Open-ended id spaces are validated by content tests, not by the type system:
export type ResearchId = string;     // 'li1'..'li8', 'en1'..'en9', 'le1'..'le12', 'ha1'..'ha11', 'ex1'..'ex6', 'er1'..'er7', 'vf_<line>'
export type EdictId = string;        // 'lange_schichten', ...
export type PraegungId = string;     // '<district>_<name>'
export type NodeId = string;         // 'n1_apotheke', ... ; procedural: 'r<ring>_<index>'
export type EventId = string;        // 'ev01', ... ; procedural templates: 'pt_<name>'
export type EchoId = string;         // 'A1'..'F5', 'P-I1'.. ; see GAME_DESIGN
export type DialogueId = string;
export type BlueprintId = string;    // 'bp_relais', ...
export type PoolId = string;         // resident pools: 'pool_k1_gebliebene', ...
export type AchievementId = string;
export type FundstueckId = string;
export type Tick = number;
```

### 4.3 Shared small types (`types.ts`)

```ts
export type Bundle = Partial<Record<ResourceId, number>>;          // costs, rewards, rates (per minute)
export type Rot = 0 | 1 | 2 | 3;                                   // 90° steps clockwise seen from above
export interface Cell { x: number; y: number }
export interface CellRect { x: number; y: number; w: number; h: number }   // x,y = min corner
export type DeepReadonly<T> = /* recursive readonly, typed arrays stay as-is */;

/** Conditions used by unlocks, gates, triggers, event options, achievements. Evaluated by kernel `ctx.req()`. */
export type Requirement =
  | { k: 'chapter'; min: number }
  | { k: 'flag'; id: string; min?: number; max?: number }            // default min 1
  | { k: 'stat'; id: string; min: number }                           // counters, section 7.6
  | { k: 'research'; id: ResearchId }
  | { k: 'feature'; id: FeatureId }
  | { k: 'building'; id: BuildingId; count?: number; level?: number }   // active buildings of that type (at least level)
  | { k: 'residents'; min: number }
  | { k: 'res'; bundle: Bundle }                                     // currently in stock
  | { k: 'district'; id: DistrictId; state?: 'open' | 'lit' }        // 'lit' = Altfeuer ignited
  | { k: 'node'; id: NodeId }                                        // expedition node cleared
  | { k: 'megaproject'; id: MegaprojectId; stage?: number }          // stage reached (default: completed)
  | { k: 'landmark'; id?: LandmarkId; count?: number }               // restored landmarks
  | { k: 'specialist'; id: SpecialistId; inTeam?: boolean }          // has joined; inTeam only valid inside expedition events
  | { k: 'splitter'; min: number }
  | { k: 'echos'; min: number }
  | { k: 'rank'; min: number }
  | { k: 'ending'; id?: EndingId }                                   // any ending if id omitted
  | { k: 'all'; of: Requirement[] }
  | { k: 'any'; of: Requirement[] }
  | { k: 'not'; of: Requirement };

/** One-time state changes. Applied by kernel `ctx.apply()`. Kinds marked (exp) are handled by sim-narrative inside expeditions only. */
export type Effect =
  | { k: 'res'; bundle: Bundle }                                     // add (clamped to caps; overflow goes to the Rücklage)
  | { k: 'flag'; id: string; op: 'set' | 'add'; v: number }
  | { k: 'unlockBuilding'; id: BuildingId }
  | { k: 'unlockFeature'; id: FeatureId }
  | { k: 'maxLevel'; level: 2 | 3 }
  | { k: 'blueprint'; id: BlueprintId }
  | { k: 'echo'; id: EchoId }
  | { k: 'alltagsEcho' }                                             // procedural everyday echo
  | { k: 'residents'; n: number }                                    // immediate group (housing permitting; rest waits in a pool)
  | { k: 'pool'; id: PoolId }                                        // opens a Zuzug pool
  | { k: 'specialist'; id: SpecialistId }
  | { k: 'splitter'; bindung: number }                               // +1 Splitter, + Kandela-Bindung
  | { k: 'openDistrict'; id: DistrictId }
  | { k: 'igniteAltfeuer'; id: DistrictId }
  | { k: 'beaconLevel'; level: number }                              // Leuchtfeuer level
  | { k: 'revealNode'; id: NodeId }
  | { k: 'codex'; category: CodexCategory; id: string }
  | { k: 'zuversicht'; delta: number; days: number; key: string }    // temporary Z modifier
  | { k: 'dialogue'; id: DialogueId }                                // push to inbox
  | { k: 'chronik'; key: string }                                    // append a Chronik line (string key)
  | { k: 'placeFixed'; building: BuildingId; site: string }          // activate a fixed-site building (e.g. bahnstation)
  | { k: 'status'; who: 'leader' | 'random' | 'all'; status: MemberStatus; minutes: number }   // (exp)
  | { k: 'delay'; pct: number }                                      // (exp) +pct % remaining duration
  | { k: 'licht'; n: number }                                        // (exp) Lampenlicht pool delta
  | { k: 'proviant'; n: number }                                     // (exp) Proviant pool delta
  | { k: 'lootMul'; pct: number }                                    // (exp) bulk loot of this trip ×(1+pct/100)
  | { k: 'skill'; id: SkillId; n: number };                          // (exp) temporary skill bonus for this trip
export type MemberStatus = 'erschoepft' | 'verletzt' | 'verdaemmert';
export type CodexCategory = 'fundstuecke' | 'sternbilder' | 'nachtleben' | 'orte' | 'lichtfarben' | 'braeuche';
```

### 4.4 Grid helpers (`grid.ts`, ✔ foundation)

World convention used by **all** modules: cell `(x, y)`, x east, y south, `0 ≤ x,y < 128`. Cell index `i = y * MAP_W + x`. World space: X = x, Z = y, Y up; the centre of cell `(x, y)` is `(x + 0.5, elev, y + 0.5)`; 1 cell = 1 world unit (≈ 10 m). A building's `x, y` is the min corner of its **rotated** footprint; `rot` 1 and 3 swap width and height.

```ts
export function idx(x: number, y: number): number;
export function inMap(x: number, y: number): boolean;
export function footprintRect(size: readonly [number, number], x: number, y: number, rot: Rot): CellRect;
export function rectCenter(r: CellRect): { cx: number; cy: number };       // centre in cell units (may be .5)
export function centerCell(r: CellRect): Cell;                             // floor of the centre
export function forEachCellInRect(r: CellRect, fn: (x: number, y: number, i: number) => void): void;
/** Euclidean disc: calls fn for every in-map cell whose centre is within `radius` (+0.5 tolerance) of (cx, cy). d2 = squared distance. */
export function forEachCellInRadius(cx: number, cy: number, radius: number, fn: (x: number, y: number, i: number, d2: number) => void): void;
export function phaseAt(tick: Tick): DayPhase;
export function dayOf(tick: Tick): number;                                 // floor(tick / DAY_TICKS)
export function tickInDay(tick: Tick): number;
export function triangleWave(tick: Tick, periodTicks: number): number;     // 0..1..0, pure arithmetic
export function clamp(v: number, lo: number, hi: number): number;
export function packBits(a: Uint8Array): string;                           // base64 bitset (for saves)
export function unpackBits(s: string, length: number): Uint8Array;
export function hashString(s: string): number;                             // 32-bit FNV-1a
```

### 4.5 RNG (`rng.ts`, ✔ foundation)

```ts
export type RngState = [number, number, number, number];                    // sfc32
export type RngStream = 'world' | 'events' | 'expeditions' | 'ambient' | 'loot';
export interface Rng {
  next(): number;                 // [0, 1)
  int(n: number): number;         // 0..n-1
  range(lo: number, hi: number): number;
  chance(p: number): boolean;     // p in 0..1
  pick<T>(arr: readonly T[]): T;
  weighted<T>(items: readonly T[], weight: (t: T) => number): T;
}
export function makeRng(state: RngState): Rng;                              // mutates `state` in place
export function seedState(seed: number, salt: string): RngState;
export function localRng(seed: number, salt: string): Rng;                  // throwaway generator (worldgen, cosmetics)
```

All sim randomness goes through `ctx.rng(stream)` (state is in the save) or `localRng` with a seed derived from saved data. Render/audio cosmetics may use `localRng` with any seed, never `Math.random` in test mode.

### 4.6 Event bus (`bus.ts`, ✔ foundation)

```ts
export class EventBus<E extends { type: string }> {
  on<K extends E['type']>(type: K, fn: (ev: Extract<E, { type: K }>) => void): () => void;   // returns unsubscribe
  onAny(fn: (ev: E) => void): () => void;
  emit(ev: E): void;                                                         // synchronous, in subscription order
}
```

---

## 5. Content schemas (`src/core/content.ts`)

Content is typed data. Sim modules read it through `ctx.content`; they never import content files (their tests use `tests/fixtures`). All rates are **per minute at 100 % efficiency**.

```ts
export interface ContentDB extends CityContent, StoryContent { strings: StringTable }

export interface CityContent {
  balance: BalanceDef;
  resources: Record<ResourceId, ResourceDef>;
  buildings: Record<BuildingId, BuildingDef>;
  districts: Record<DistrictId, DistrictDef>;
  landmarks: Record<LandmarkId, LandmarkDef>;
  megaprojects: Record<MegaprojectId, MegaprojectDef>;
  research: ResearchDef[];
  edicts: EdictDef[];
  praegungen: PraegungDef[];
  ranks: RankRewardDef[];              // index = rank
  achievements: AchievementDef[];
  difficulties: Record<DifficultyId, { mods: Modifier[] }>;
  accents: AccentDef[];                // player light colours; index is stored in saves
  ruinArchetypes: RuinArchetypeDef[];
}

export interface StoryContent {
  chapters: ChapterDef[];              // index = chapter 0..7
  dialogues: DialogueDef[];
  echos: EchoDef[];
  specialists: Record<SpecialistId, SpecialistDef>;
  nodes: ExpeditionNodeDef[];          // authored expedition map
  events: ExpeditionEventDef[];        // authored events and procedural templates
  proc: ProcTables;                    // grammar tables for endless expeditions and Alltags-Echos
  pools: Record<PoolId, PoolDef>;
  endings: Record<EndingId, EndingDef>;
  legacyPerks: LegacyPerkDef[];
  eide: EidDef[];
  tutorial: TutorialStepDef[];
  fundstuecke: FundstueckDef[];
  codex: Record<CodexCategory, string[]>;   // all collectible ids per category
  ambient: { geruechte: { chapter: number; keys: string[] }[]; ruinNotes: number; names: string[] };
}
```

### 5.1 City content

```ts
export interface ResourceDef { id: ResourceId; tier: number; storable: boolean }   // icon id by convention: 'res.<id>'

export interface LightSpec { core: number; bright: number; dim: number; draw: number }   // radii in cells (0 = none); draw in E
export type GenKind = 'firm' | 'solar' | 'wind' | 'tide';

export interface BuildingLevelDef {
  cost: Bundle;                        // cost to reach this level from the previous one (level 1 = build cost)
  buildSeconds: number;
  workers: number;
  energy: number;                      // non-light E draw
  produces?: Bundle;
  consumes?: Bundle;
  generates?: { e: number; kind: GenKind; fuel?: Bundle; onDemand?: boolean };   // fuel per minute; onDemand = only when battery < 30 %
  battery?: number;                    // Ld capacity
  light?: LightSpec;
  housing?: { capacity: number; comfort: number };
  storage?: Bundle;                    // added cap per resource
  aura?: { kind: AuraKind; strength: number; radius: number }[];
  service?: { kind: 'kantine' | 'klinik' | 'schule'; capacity: number };
  lightPref?: readonly [number, number, number, number];   // efficiency at light level 0..3; default balance.lightEfficiency
  mods?: Modifier[];                   // global modifiers while the building is active
  teamSlots?: number;                  // kundschafterposten
  gearTier?: number;
  leuchtkraft?: number;                // decorative score
}

export interface BuildingDef {
  id: BuildingId;
  category: BuildCategory;
  size: readonly [number, number];
  placement: 'lot' | 'water' | 'coast' | 'deposit' | 'slot' | 'fixed';
  // lot: terrain lot/plaza · water: all cells water · coast: lot cells, at least one 4-neighbour is water
  // deposit: lot cells adjacent to a deposit of `depositKind` · slot: must exactly cover a free 'wabenslot' site · fixed: never placed by the player
  depositKind?: DepositKind;
  districts?: DistrictId[];            // allowed districts (default: all)
  forbiddenDistricts?: DistrictId[];
  unique?: boolean;                    // at most one
  startUnlocked?: boolean;             // otherwise unlocked by an 'unlockBuilding' effect
  levels: BuildingLevelDef[];          // 1..3 entries (wunder: 5, leuchtfeuer: 5)
  convertTo?: BuildingId;              // in-place type change (lichtmast -> lichtrelais, notquartier -> wohnmodul); same size
  jobClass: 'versorgung' | 'produktion' | 'dienste' | 'none';    // workforce priority class
  variants?: number;                   // cosmetic variants selectable by the player (dekor)
  visual: { family: VisualFamily; height: readonly number[] };   // world-unit height per level (picking, shadows)
}
export type VisualFamily = 'light' | 'energy' | 'habitat' | 'industry' | 'science' | 'civic' | 'green' | 'transit' | 'harbour' | 'deco' | 'mega';

export interface DistrictDef {
  id: DistrictId;
  chapter: number;                     // chapter in which it opens
  rect: CellRect;                      // macro layout on the 128 x 128 map (authored)
  altfeuer: { nr: number; site: Cell };   // 3x3 site min corner; laternenviertel's is the Leuchtfeuer
  pBase: number;                       // base Dämmerdruck
  solarFactor: number;                 // 0 in sohle
  phiOverride?: number;                // sohle: permanent 1.25
  windFactor: number;
  floodFactor: number;                 // flood frequency multiplier while this district is open
  elevation: number;                   // visual base elevation in half-units (-3 sohle .. +2 athenaeum)
  waterRows?: number;                  // glashafen: rows of water at the southern edge of the rect
  mods: Modifier[];                    // district rule twist as modifiers (scope district)
  megaproject: MegaprojectId;
  landmarks: readonly [LandmarkId, LandmarkId, LandmarkId];
  ruinWeights: Record<string, number>; // archetype id -> weight
  counts: { rubble: number; ruins: number; schrotthalden: number; quellen: number; echoSites: number; special: Partial<Record<DepositKind, number>> };
  palette: { accent: number; ground: number; ruin: number };     // 0xRRGGBB hints for render
}

export interface LandmarkDef {
  id: LandmarkId; district: DistrictId; size: readonly [number, number]; height: number;
  stages: readonly [StageDef, StageDef, StageDef];                // restoration stages
  purposes: { a: PurposeDef; b: PurposeDef };
  protected: boolean;                  // protected landmarks cannot be salvaged
  salvage: Bundle;                     // yield when salvaged instead
  leuchtkraft: number;
}
export interface StageDef { cost: Bundle; seconds: number }
export interface PurposeDef { mods: Modifier[]; aura?: { kind: AuraKind; strength: number; radius: number }; effects?: Effect[] }

export interface MegaprojectDef {
  id: MegaprojectId; kind: 'chapter' | 'wunder';
  district: DistrictId; chapter: number;
  size: readonly [number, number]; height: number;                // site footprint (worldgen reserves it)
  requires?: Requirement;              // when deliveries may start
  stages: { cost: Bundle; requires?: Requirement; effects: Effect[]; mods?: Modifier[] }[];   // mods accumulate per completed stage
}

export interface ResearchDef {
  id: ResearchId; branch: ResearchBranch; tier: number;           // tier 1..7 = chapter
  cost: number;                        // Wissen
  datenkerne?: number;
  requires?: ResearchId[];
  blueprint?: BlueprintId;             // hidden ("???") until found
  gate?: Requirement;                  // e.g. { k: 'splitter', min: n } for the erinnerung branch
  effects: Effect[]; mods: Modifier[];
  pos: readonly [number, number];      // layout on the research screen (column = tier, row within branch)
  repeatable?: { costMul: number; dkEvery: number };              // Verfeinerungen: cost × costMul^n
}

export interface EdictDef { id: EdictId; kind: 'erlass' | 'brauch'; requires?: Requirement; mods: Modifier[] }
export interface PraegungDef { id: PraegungId; district: DistrictId; mods: Modifier[]; style: number }   // style = palette row index for render
export interface RankRewardDef { effects: Effect[]; mods?: Modifier[] }
export interface AchievementDef { id: AchievementId; group: 'baumeister' | 'lichtwart' | 'entdecker' | 'chronist' | 'gemeinschaft'; req: Requirement; reward?: Effect[] }
export interface AccentDef { id: string; color: number }
export interface RuinArchetypeDef { id: string; sizes: readonly (readonly [number, number])[]; height: readonly [number, number]; salvage: Bundle; seconds: number }

export interface BalanceDef {
  lightEfficiency: readonly [number, number, number, number];     // by light level: 0, 0.7, 1.0, 1.15
  phi: Record<DayPhase, number>;       // light draw factor: tag 1, daemmerung 1.25, nacht 1.5, morgengrauen 1.25
  softNights: number; softNightPhi: number;                        // first 3 nights 1.25
  solarByPhase: Record<DayPhase, number>;                          // 1, 0.5, 0, 0.5
  windByPhase: Record<DayPhase, number>;                           // 0.8, 1.2, 1.3, 1.2
  tideMin: number; tideMax: number;                                // 0.4, 1.6 (two tides per day)
  pressureSpan: readonly [number, number];                         // P = pBase × (1.25 − 0.5 × litShare)
  floodPressure: number;               // 4/3
  floodIntervalDays: readonly [number, number];                    // 5..8
  dimFactor: number;                   // Gedimmt draws 0.4
  batteryEfficiency: number;           // 0.9
  consumption: { nahrung: number; wasser: number; energy: number };   // per resident-minute: 0.15, 0.10, 0.03
  workforceShare: number;              // 0.5
  zuversicht: { base: number; speedPerMin: number; prodBase: number; prodPerPoint: number; zuzugLo: number; zuzugSpan: number; [k: string]: number };
  zuzugSecondsPerResident: number;     // 30
  buildSecondsByArea: { maxArea: number; seconds: number }[];
  levelGates: { level2: ResearchId; level3: ResearchId };
  refund: { fullSeconds: number; partial: number };                // 60 s, 0.75
  crewsBase: number;                   // 2
  funken: { cap: number; gains: Record<string, number>; nightMul: number; rushSecondsPerFunke: number; schub: { cost: number; seconds: number; mul: number; max: number }; eilmarsch: { cost: number; pct: number }; lichtpuls: { cost: number; seconds: number } };
  trade: { ratio: number; volumeShare: number; offerRatio: number; offers: number };
  offline: { rate: number; hours: number; minBatteryShare: number };   // 0.0625, 8, 0.4
  rank: { lkPerRankSq: number; lk: Record<string, number> };       // LK >= 28 × r²
  expedition: {
    checkBase: { leicht: number; mittel: number; schwer: number };   // 70, 50, 30
    perSkill: number; perLeaderLevel: number; perGear: number; perExtraCrew: number; maxExtraCrew: number;
    supply: Record<'knapp' | 'normal' | 'reichlich', { cost: number; check: number; licht: number; proviant: number }>;
    tierPenalty: number; pechschutz: number; clamp: readonly [number, number];
    supplyPerMemberMin: { nahrung: number; wasser: number }; supplyMinutesCap: number; lichtCostSchrott: number;
    failDelayPct: number; streifzugLoot: number; tierLoot: readonly number[];
    xp: { base: number; perTier: number; perCheck: number; leadPerMin: number; curve: readonly [number, number] };
    injuryMinPerTier: number; ring: { lootMul: number; durMul: number; supplyMul: number; nodes: number };
  };
  quelle: { sealDays: number; radius: readonly [number, number] };
  saumlicht: { perPhase: readonly [number, number]; echoChance: number };
  softlock: { schrottBelow: number; schrottPerMin: number };
  baseMods: Modifier[];                // always-on rules expressed as modifiers (e.g. kondensator +25 % at night, ×2 during a flood)
  depositBonus: Record<DepositKind, { buildings: BuildingId[]; mul: number }>;   // adjacency to a deposit: schrotthalde uses the deposit's richness instead of `mul`
  adjacency: { buildings: BuildingId[]; neighbours: BuildingId[]; mulPer: number; max: number; district?: DistrictId }[];   // e.g. Labor next to Labor/Archiv/Schule
  se: Record<GoodId | 'wissen', number>;                           // Schrott-Äquivalent, balancing and trade only
  chapterTargetMinutes: readonly number[];                         // reference active time per chapter (balance bot)
}
```

### 5.2 Story content

```ts
export interface ChapterDef {
  chapter: number;                     // 0..7
  district: DistrictId | null;
  gates: { id: string; req: Requirement; focus?: FocusTarget }[];   // all true => chapter complete; label key 'chapter.<n>.gate.<id>'
  onStart: Effect[]; onComplete: Effect[];
}
export type FocusTarget =
  | { k: 'screen'; id: UiScreenId } | { k: 'building'; id: BuildingId } | { k: 'megaproject'; id: MegaprojectId }
  | { k: 'node'; id: NodeId } | { k: 'district'; id: DistrictId } | { k: 'research'; id: ResearchId };

export type SpeakerId = 'ki' | 'erzaehler' | SpecialistId | 'bewohner' | 'elin';
export interface DialogueDef {
  id: DialogueId; speaker: SpeakerId;
  lines: number;                       // text keys 'dlg.<id>.<i>' for i in 1..lines
  trigger?: Requirement;               // fired once when true (checked every second); otherwise fired by an effect
  chapter?: number;                    // only eligible in this chapter or later
  priority?: number;                   // higher shows first; default 0
  modal?: boolean;                     // true: full dialogue overlay; false: HUD bubble
  choices?: { id: string; effects: Effect[]; requires?: Requirement }[];   // label key 'dlg.<id>.choice.<choiceId>'
  onShown?: Effect[];
}

export interface EchoDef {
  id: EchoId; thread: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'P';
  chapter: number; carrier: 'lichtecho' | 'schrift' | 'aufzeichnung' | 'splitter';
  wissen: number;                      // lump of Wissen on first read
  specialist?: SpecialistId;           // personal echos
  citySite?: DistrictId;               // if set: placed as a pickup on the city map of that district by worldgen
}                                      // text keys 'echo.<id>.title' | '.place' | '.body'

export interface SpecialistDef {
  id: SpecialistId; chapter: number;
  skills: Record<SkillId, number>;     // 0..5
  lead: { categories?: BuildCategory[]; buildings?: BuildingId[]; mods: Modifier[] };   // applied with scope instance; scaled +3 %/level
  onLeuchtfeuer?: Modifier[];          // ilka: global effect when leading the Leuchtfeuer
  passive?: Modifier[];                // active while in the city (not on expedition)
  expeditionTalent: 'schluesselbund' | 'pfiff' | 'kurs_halten' | 'belesen' | 'zaeh' | 'heilkunde' | 'erinnerung' | 'praezision';
  faehrte: { steps: readonly [Requirement, Requirement, Requirement]; rewards: readonly [Effect[], Effect[], Effect[]] };
  stance: { default: EndingId; afterFaehrte: EndingId };          // lines 'assembly.<id>.<stance>.<1|2>'
}

export type NodeKind = 'ruinenfeld' | 'depot' | 'signal' | 'archiv' | 'werk' | 'daemmerknoten' | 'tor' | 'kurios' | 'splitter';
export interface ExpeditionNodeDef {
  id: NodeId; chapter: number; tier: number;                       // tier 1..7 (+ ring)
  sector: DistrictId | 'umland';
  kind: NodeKind;
  pos: readonly [number, number];      // 0..1000 map coordinates for the expedition screen
  links: NodeId[];                     // a node is 'available' when any linked node is cleared (or it has no links) and `requires` holds
  requires?: Requirement;
  critical: boolean;                   // on the story path
  durationMin: number;                 // round trip, real minutes
  crew: readonly [number, number];     // min, max crew (without leader)
  events: EventId[];                   // 1..3, resolved in order on arrival
  loot: Bundle;                        // first-clear bulk loot at reward factor 1.0
  rewards: Effect[];                   // guaranteed first-clear rewards (never lost on failure)
  streifzug?: { durationMin: number };                             // repeatable foray after clearing
  proc?: { nameSeed: number };         // procedural nodes carry their generated name seed
}

export type Difficulty = 'leicht' | 'mittel' | 'schwer';
export interface ExpeditionEventDef {
  id: EventId;
  kind: 'authored' | 'template';       // templates are used by the ring generator
  illustration: IllustrationId;
  tags?: string[];                     // for template cooldowns
  options: EventOptionDef[];           // 2..4
}
export interface EventOptionDef {
  id: string;                          // 'a' | 'b' | 'c' | 'd'
  requires?: Requirement;              // e.g. { k: 'specialist', id: 'yaro', inTeam: true }; hidden if not met and `hideIfLocked`
  hideIfLocked?: boolean;
  cost?: { licht?: number; proviant?: number };                    // option disabled if the pool is too small
  check?: { skill: SkillId; difficulty: Difficulty };
  ok: Effect[];                        // applied on success or when there is no check
  fail?: Effect[];                     // applied on failed check (default: delay failDelayPct)
  rolled?: { weight: number; effects: Effect[]; key: string }[];   // alternative to ok: weighted outcome (text key suffix `key`)
  then?: EventId;                      // follow-up event (e.g. "who looks first?")
}
// text keys: 'ev.<id>.title' | '.intro' | '.<opt>.label' | '.<opt>.ok' | '.<opt>.fail' | '.<opt>.<rolledKey>'
export type IllustrationId = 'strasse' | 'innenraum' | 'hafen' | 'tiefe' | 'garten' | 'halle' | 'himmel' | 'schemen' | 'begegnung' | 'maschine';

export interface ProcTables {
  ortstypen: { key: string; sectors: (DistrictId | 'umland')[]; artikel: 'der' | 'die' | 'das' }[];
  adjektive: string[]; zustaende: string[]; begegnungen: string[]; komplikationen: string[];   // string keys under 'proc.*'
  templates: EventId[];                // ids of ExpeditionEventDef with kind 'template'
  alltag: { rollen: number; momente: number; details: number; gesten: number };               // counts; keys 'alltag.rolle.<i>' ...
  wunderOrte: EventId[];               // rare authored one-off sites
}

export interface PoolDef { id: PoolId; size: number; kind: 'lichtsucher' | 'gefundene' | 'heimkehrer' | 'stille' | 'glutleute' }
export interface EndingDef {
  id: EndingId; requires?: Requirement;
  effects: Effect[];                   // applied when chosen
  epilogue: { mods: Modifier[]; daemmer: boolean; night: boolean; sky: 'gold' | 'stars' | 'normal'; kiVoice: boolean };
}
export interface LegacyPerkDef { id: string; cost: number; mods: Modifier[]; effects: Effect[] }
export interface EidDef { id: string; pointsMul: number; mods: Modifier[] }
export interface TutorialStepDef { id: string; anchor?: UiAnchorId; cell?: 'leuchtfeuer' | 'nearestRubble' | 'nearestRuin'; completeWhen: Requirement; effects?: Effect[] }   // text 'tut.<id>'
export interface FundstueckDef { id: FundstueckId; decor: boolean }   // placeable on a fundsockel if decor
```

### 5.3 Modifiers (`src/core/stats.ts`)

All percentage-style bonuses in the game are modifiers. There is exactly one aggregation rule:

```
value = (base + Σ add) × Π (1 + mul)        // only modifiers whose scope matches are included
```

```ts
export type StatId =
  // light and energy
  | 'lightDraw' | 'lightRadius' | 'nightPhi' | 'pressure' | 'radiantBonus' | 'solarOutput' | 'energyOutput' | 'energyFlat'
  | 'buildingEnergy' | 'batteryCapacity' | 'batteryEfficiency' | 'floodFrequency' | 'floodPressure' | 'floodForecastDays'
  // economy
  | 'output' | 'workersNeeded' | 'storageCap' | 'consumption' | 'housingCapacity' | 'comfort' | 'zuversicht' | 'zuzugRate'
  | 'wissenOutput' | 'echoWissen' | 'serviceCoverage' | 'auraStrength' | 'greeneryGrowth' | 'tradeRatio' | 'tradeVolume' | 'tradeOffers'
  | 'funkenGain' | 'funkenCap' | 'edictSlots' | 'researchQueue' | 'offlineHours' | 'leuchtkraft'
  // construction
  | 'buildTime' | 'buildCost' | 'upgradeCost' | 'demolishRefund' | 'crews' | 'salvageYield'
  // expeditions
  | 'expTravelTime' | 'expLoot' | 'expCheck' | 'expSupplyCost' | 'teamSlots' | 'specialistXp' | 'injuryTime';

export interface Modifier {
  stat: StatId; op: 'add' | 'mul'; value: number;                  // mul 0.2 = +20 %, -0.15 = -15 %
  // optional scope; a modifier applies when every given field matches the query scope
  district?: DistrictId; building?: BuildingId; category?: BuildCategory; resource?: ResourceId;
  aura?: AuraKind; phase?: DayPhase | 'flood'; instance?: number;  // instance = BuildingInst.id
}
export interface StatScope { district?: DistrictId; building?: BuildingId; category?: BuildCategory; resource?: ResourceId; aura?: AuraKind; instance?: number }
```

`phase` is matched against the current day phase (or an active Dämmerflut) by the kernel. Base values by convention: multiplicative stats are queried with their real base (`ctx.stat('output', 6, scope)`); pure bonus stats with base 0 or 1 as documented by the caller.

Who contributes modifiers (`collectModifiers`): **sim-city** — restored landmark purposes, completed megaproject stages, Prägungen, district rule twists of open districts; **sim-economy** — finished research, active edicts, difficulty, rank rewards, buildings' `mods`, active Schub boosts; **sim-narrative** — specialist leads/passives, legacy perks, Eide, epilogue, story flags; **sim-light** — none.

---

## 6. Game state (`src/core/state.ts`, `src/core/derived.ts`)

`GameState` is plain JSON (what is saved). `Derived` is rebuilt on load and never saved. Each slice has exactly one writing system; everyone may read everything.

```ts
export interface GameState {
  v: number; seed: number;
  rng: Record<RngStream, RngState>;                                 // kernel
  time: { tick: Tick; paused: boolean };                            // kernel
  settings: { name: string; title: 'lichtwart' | 'lichtwartin'; difficulty: DifficultyId };   // kernel (commands game/*)
  res: Record<ResourceId, number>;                                  // kernel helpers only (ctx.res.*)
  unlocks: { buildings: BuildingId[]; features: FeatureId[]; maxLevel: 1 | 2 | 3; blueprints: BlueprintId[] };   // kernel (effects)
  stats: Record<string, number>;                                    // kernel (section 7.6)
  flags: Record<string, number>;                                    // kernel (ctx.setFlag)

  // ---- sim-city
  map: { rubbleCleared: number[] };                                 // cell indices
  buildings: { nextId: number; list: BuildingInst[] };
  ruins: Record<number, RuinState>;                                 // only non-default entries; key = ruin id from WorldGen
  landmarks: Partial<Record<LandmarkId, LandmarkState>>;
  megaprojects: { progress: Partial<Record<MegaprojectId, MegaprojectState>>; pinned: MegaprojectId | null };
  districts: Record<DistrictId, DistrictState>;
  pickups: { nextId: number; list: Pickup[] };
  style: { accent: number };

  // ---- sim-light
  light: {
    explored: string;                                               // packBits of Derived.light.explored (written in beforeSave)
    nightMode: NightMode; battery: number;                          // Ld
    quellen: Record<string, { progress: Tick; sealed: boolean }>;
    flood: { nextDay: number; active: boolean; dimmed: boolean };
    pulse: { district: DistrictId; until: Tick } | null;
    nights: number; zehrTicks: number; blass: number[];             // cells turned Blassland by Zehrlampen
  };

  // ---- sim-economy
  pop: { residents: number; pools: Record<PoolId, number>; waiting: number; arrivalAcc: number; zuversicht: number; zTemp: { key: string; delta: number; until: Tick }[] };
  research: { done: ResearchId[]; refine: Record<ResearchId, number>; queue: ResearchId[]; progress: number };
  trade: { day: number; volumeUsed: number; offers: TradeOffer[] };
  edicts: { active: (EdictId | null)[]; changedDay: number };
  boosts: { building: number; until: Tick }[];
  rank: number;
  achievements: Record<AchievementId, Tick>;
  offline: { ruecklage: Bundle };

  // ---- sim-narrative
  specialists: Partial<Record<SpecialistId, SpecialistState>>;
  expeditions: {
    nextId: number; active: Expedition[];
    nodes: Record<NodeId, { cleared: boolean; revealed: boolean; forays: number }>;
    ring: number; ringNodes: ExpeditionNodeDef[];                   // generated nodes of the current endless ring
    policy: 'aus' | 'vorsichtig' | 'ausgewogen' | 'riskant'; recentTags: string[]; pityCounter: number;
  };
  story: {
    chapter: number; gatesDone: string[]; splitter: number;
    echos: EchoRef[]; unread: number;                               // count of unread echos
    inbox: InboxItem[]; fired: DialogueId[];
    ending: EndingId | null; assemblyOpen: boolean;
    tutorial: { step: string | null; done: boolean };
    chronik: { day: number; key: string; params?: Record<string, string | number> }[];
    constellations: Record<string, string>;                         // player-named
  };
  codex: Record<CodexCategory, string[]>;
  legacy: { run: number; perks: string[]; eide: string[]; points: number; endingsSeen: EndingId[] };

  meta: { createdAtMs: number; savedAtMs: number; playTicks: Tick; build: string };   // kernel / host
}

export interface BuildingInst {
  id: number; type: BuildingId; x: number; y: number; rot: Rot;
  level: number;                                                    // current functional level (1-based); 0 while first construction runs
  state: 'constructing' | 'upgrading' | 'active' | 'paused';
  timerEnd?: Tick;                                                  // constructing / upgrading
  builtAt: Tick; variant: number; accent?: number;
  site?: string;                                                    // fixed-site id (slots, altfeuer, bahnstation, wunder …)
}
export interface RuinState { s: 'salvaging' | 'gone'; timerEnd?: Tick }
export interface LandmarkState { stage: 0 | 1 | 2 | 3; working: boolean; timerEnd?: Tick; purpose?: 'a' | 'b'; switched?: boolean; salvaged?: boolean }
export interface MegaprojectState { stage: number; delivered: Bundle }   // stage = number of completed stages; delivered = towards the current stage
export interface DistrictState { state: 'hidden' | 'sighted' | 'open'; altfeuer: boolean; praegung: PraegungId | null; accent: number | null }
export interface Pickup { id: number; kind: 'saumlicht' | 'treibgut' | 'echo' | 'cache'; x: number; y: number; expires?: Tick; echo?: EchoId; loot?: Bundle }
export type NightMode = 'halten' | 'sparen' | 'notlicht';
export interface TradeOffer { give: Bundle; get: Bundle; taken: boolean }
export interface SpecialistState { level: number; xp: number; at: { k: 'building'; id: number } | { k: 'expedition'; id: number } | null; status: MemberStatus | null; statusUntil: Tick; faehrte: 0 | 1 | 2 | 3 }
export interface Expedition {
  id: number; node: NodeId; foray: boolean;
  leader: SpecialistId | null; crew: number; supply: 'knapp' | 'normal' | 'reichlich';
  phase: 'outbound' | 'event' | 'inbound' | 'returned';
  phaseEnd: Tick;                                                   // end of outbound / inbound
  durationTicks: Tick;
  eventIndex: number; eventId: EventId | null;                      // pending event (phase 'event')
  licht: number; proviant: number; fails: number; lootMul: number; skillBonus: Partial<Record<SkillId, number>>;
  seed: number;                                                     // per-expedition rng seed (reloading never changes outcomes)
  log: { event: EventId; option: string; success: boolean; key: string }[];
  haul: Effect[];                                                   // collected so far; granted on 'expedition/claim'
  rushed: boolean;
}
export type EchoRef = { k: 'echo'; id: EchoId; read: boolean } | { k: 'alltag'; seed: number; read: boolean };
export interface InboxItem { id: number; dialogue: DialogueId; tick: Tick }
```

### 6.1 Derived

```ts
export interface WorldGen {                                         // sim-city: generateWorld(); read by everyone
  terrain: Uint8Array;                 // Terrain per cell
  district: Uint8Array;                // 0 = outside, else DISTRICTS index + 1
  elevation: Int8Array;                // visual half-units
  rubble: Uint8Array;                  // 1 = rubble at generation time
  ruins: RuinSite[];
  deposits: DepositSite[];
  quellen: { id: string; x: number; y: number; strength: 1 | 2 | 3; district: DistrictId }[];
  sites: FixedSite[];
  echoSites: { x: number; y: number; echo: EchoId }[];
  maglev: Cell[][];                    // polylines of the Schleife viaduct, in cell coordinates
}
export const enum Terrain { Void = 0, Lot = 1, Street = 2, Water = 3, Plaza = 4 }
export interface RuinSite { id: number; archetype: string; rect: CellRect; height: number; district: DistrictId; landmark?: LandmarkId; note: number; variant: number }
export interface DepositSite { id: number; kind: DepositKind; rect: CellRect; richness: number; district: DistrictId }
export interface FixedSite { id: string; kind: 'leuchtfeuer' | 'unterschlupf' | 'altfeuer' | 'megaproject' | 'bahnstation' | 'wabenslot' | 'wunder' | 'kranzempfaenger'; rect: CellRect; district: DistrictId; ref?: string }

export interface Derived {
  world: WorldGen;                                                  // sim-city (create/rebuild)
  occupancy: Int32Array;               // sim-city: per cell: -1 free, >= 0 BuildingInst.id, -2 - ruinId for ruins, OCC_BLOCKED (-1_000_000) for rubble/deposits/reserved sites
  buildingIndex: Map<number, BuildingInst>;                         // sim-city
  light: {                                                          // sim-light
    sum: Int8Array; level: Uint8Array;                              // level 0 Dämmer, 1 Zwielicht, 2 Hell, 3 Strahlend
    explored: Uint8Array;                                           // 1 = revealed at least once
    source: Map<number, { mode: SourceMode; depth: number; draw: number; spec: LightSpec }>;   // per light-source building id
    litByDistrict: Record<DistrictId, { lit: number; total: number }>;
    litCells: number; litScore: number;                             // litScore: Zwielicht 0.5, Hell 1, Strahlend 1.5
    version: number;                                                // incremented on every field change (render uses it)
  };
  energy: { supply: number; demand: number; lightDemand: number; buildingDemand: number; capacity: number; shortage: boolean; buildingFactor: number; nightForecast: { ok: boolean; deficitLd: number } };   // sim-light
  aura: Record<AuraKind, Int8Array>;                                // sim-economy
  econ: {                                                           // sim-economy
    caps: Record<ResourceId, number>;
    rates: Record<ResourceId, { prod: number; cons: number }>;      // per minute, current
    building: Map<number, { eff: number; status: BuildingStatus; workers: number }>;
    workforce: { total: number; employed: number; needed: number };
    housing: { capacity: number; avgComfort: number };
    leuchtkraft: number;
  };
  mods: unknown;                                                    // kernel-internal index; use ctx.stat()
}
export type SourceMode = 'voll' | 'gedimmt' | 'aus' | 'getrennt';
export type BuildingStatus = 'ok' | 'constructing' | 'paused' | 'dunkel' | 'unterbesetzt' | 'mangel' | 'voll' | 'energie';
```

---

## 7. Simulation kernel (`src/sim/kernel`, ✔ foundation) and system contract (`src/core/sim.ts`)

### 7.1 Public API

```ts
export interface SimView {
  readonly state: DeepReadonly<GameState>;
  readonly derived: Readonly<Derived>;
  readonly content: ContentDB;
  readonly q: Queries;                                              // section 10
}
export interface Sim extends SimView {
  tick(): void;                                                     // one fixed step
  advance(n: number): void;                                         // n steps
  can(cmd: Command): CommandResult;                                 // pure validation
  dispatch(cmd: Command): CommandResult;                            // validate + apply, between ticks
  drainEvents(): SimEvent[];                                        // events since the last drain, in order
  applyOffline(elapsedMs: number): OfflineSummary;                  // section 17
  serialize(): SaveEnvelope;
  hash(): string;                                                   // stable hash of GameState (numbers rounded to 1e-3)
}
export type NewGameOptions = { seed: number; title: 'lichtwart' | 'lichtwartin'; difficulty: DifficultyId; legacy?: LegacyCarry };
export interface LegacyCarry { run: number; perks: string[]; eide: string[]; points: number; endingsSeen: EndingId[]; codex: Record<CodexCategory, string[]>; echos: EchoRef[]; constellations: Record<string, string> }
export function createSim(content: ContentDB, init: { new: NewGameOptions } | { load: SaveEnvelope }, opts?: { debug?: boolean }): Sim;   // src/sim/kernel/createSim.ts
export function registerSystems(): readonly SimSystem[];           // src/sim/kernel/registry.ts: [citySystem, lightSystem, economySystem, narrativeSystem]
```

### 7.2 System contract

```ts
export interface SimSystem {
  readonly id: 'city' | 'light' | 'economy' | 'narrative';
  create?(ctx: SimContext): void;          // new game only; kernel has filled every state slice with empty defaults
  rebuild?(ctx: SimContext): void;         // after create and after load: build own Derived slices
  tick?(ctx: SimContext): void;            // every tick, in registry order
  onEvent?(ctx: SimContext, ev: SimEvent): void;   // every event, including the system's own
  commands?: { [K in Command['type']]?: CommandHandler<Extract<Command, { type: K }>> };
  collectModifiers?(ctx: SimContext, out: Modifier[]): void;
  offline?(ctx: SimContext, info: OfflineInfo): void;
  beforeSave?(ctx: SimContext): void;      // write packed data into the state (e.g. explored bitset)
}
export interface CommandHandler<C> {
  check(ctx: SimContext, cmd: C): CommandResult;   // must not mutate anything
  run(ctx: SimContext, cmd: C): void;              // only called after check returned ok
}
export type CommandResult = { ok: true } | { ok: false; reason: ReasonCode; detail?: Bundle | string };
```

Exactly one system handles each command type (section 8). A system writes only its own state and derived slices (section 6).

### 7.3 Context

```ts
export interface SimContext {
  readonly state: GameState; readonly derived: Derived; readonly content: ContentDB; readonly balance: BalanceDef;
  readonly tick: Tick; readonly phase: DayPhase; readonly day: number;
  rng(stream: RngStream): Rng;
  emit(ev: SimEvent): void;                                         // queued; delivered after the current system call returns
  stat(stat: StatId, base: number, scope?: StatScope): number;      // modifier aggregation (section 5.3)
  invalidateMods(): void;                                           // call when your modifier contributions changed
  req(r: Requirement | undefined, local?: { team?: readonly SpecialistId[] }): boolean;   // undefined => true
  apply(effects: readonly Effect[], source: string): void;          // section 7.5
  readonly res: {
    get(id: ResourceId): number;
    cap(id: ResourceId): number;                                    // from derived.econ.caps; Infinity for datenkerne
    has(b: Bundle): boolean;                                        // tolerant by EPS
    missing(b: Bundle): Bundle;                                     // empty object if affordable
    pay(b: Bundle): boolean;                                        // all or nothing
    add(id: ResourceId, n: number): number;                         // clamps to cap, returns the overflow
    addBundle(b: Bundle): Bundle;                                   // returns the overflow bundle
  };
  flag(id: string): number;                                         // 0 if unset
  setFlag(id: string, v: number): void;                             // emits 'story/flag'
  statValue(id: string): number; addStat(id: string, n?: number): void; maxStat(id: string, v: number): void;
  unlocked(b: BuildingId): boolean; feature(f: FeatureId): boolean;
  building(id: number): BuildingInst | undefined;                   // via derived.buildingIndex
  districtAt(x: number, y: number): DistrictId | null;
  districtOpen(id: DistrictId): boolean;
}
```

### 7.4 Tick and dispatch order

`tick()`:
1. Return if `state.time.paused`.
2. `tick += 1`, `meta.playTicks += 1`. On phase change emit `time/phase`; on day change emit `time/day`.
3. For each system in order `city → light → economy → narrative`: call `tick(ctx)`, then drain the event queue: for every queued event, update kernel counters (7.6), then call `onEvent` of all four systems in order. Events emitted inside `onEvent` are appended to the same queue (a hard cap of 10 000 events per tick throws in dev).
4. If modifiers were invalidated, rebuild the modifier index (by calling every `collectModifiers`).

`dispatch(cmd)`: look up the handler; `check`; on failure return the result (no event); otherwise `run`, drain events as in step 3, rebuild modifiers if invalidated, return `{ ok: true }`. Debug commands (`debug/*`) are handled by the kernel and are rejected with `locked` unless the sim was created with `opts.debug` (dev builds, test mode and unit tests).

Derived data freshness: a system marks its own derived slice stale in `onEvent` and recomputes it (a) at the start of its next `tick`, and (b) lazily before answering one of its queries or command checks. `derived.occupancy` and `derived.buildingIndex` are always updated synchronously by sim-city inside the mutating command.

### 7.5 Effect routing

`ctx.apply(effects, source)` handles kernel-owned kinds itself and forwards the rest as events of type `'effect'` (payload: the effect and the source). The owning system applies them in `onEvent`:

| Effect kinds | Applied by |
|---|---|
| `res` (overflow re-emitted as `res/overflow`), `flag`, `unlockBuilding`, `unlockFeature`, `maxLevel`, `blueprint`, `codex` | kernel |
| `openDistrict`, `igniteAltfeuer`, `beaconLevel`, `placeFixed` | sim-city |
| `residents`, `pool`, `zuversicht` | sim-economy |
| `echo`, `alltagsEcho`, `specialist`, `splitter`, `revealNode`, `dialogue`, `chronik` | sim-narrative |
| `status`, `delay`, `licht`, `proviant`, `lootMul`, `skill` | sim-narrative, only inside an expedition (it filters them out before calling `ctx.apply`) |

### 7.6 Kernel counters (`state.stats`)

The kernel increments these from events, so that requirements, achievements and the story never need a system-specific hook:

`days`, `nights`, `builtTotal`, `built.<buildingId>`, `upgrades`, `demolished`, `rubbleCleared`, `ruinsSalvaged`, `landmarksRestored`, `megaStages`, `districtsOpen`, `altfeuerLit`, `quellenSealed`, `floodsSeen`, `floodsHeld`, `pickups.saumlicht`, `pickups.treibgut`, `pickups.echo`, `expeditionsLaunched`, `expeditionsReturned`, `foraysReturned`, `eventsResolved`, `checksPassed`, `checksFailed`, `nodesCleared`, `echosFound`, `echosRead`, `researchDone`, `trades`, `edictsSet`, `funkenSpent`, `funkenEarned`, `specialistsJoined`, `faehrtenDone`.

Systems additionally maintain (via `ctx.maxStat`): `residentsMax` and `zuversichtMax` (economy), `litCellsMax` and `nightsHeld` (light: nights without any Rückzug), `ringMax` (narrative).

---

## 8. Commands (`src/core/commands.ts`)

The UI (and only the UI and the test hook) issues commands through `GamePort.dispatch`. Coordinates are cells.

```ts
export type Command =
  // ---- sim-city
  | { type: 'build/place'; building: BuildingId; x: number; y: number; rot: Rot; variant?: number }
  | { type: 'build/upgrade'; id: number }
  | { type: 'build/convert'; id: number }                           // to def.convertTo
  | { type: 'build/move'; id: number; x: number; y: number; rot: Rot }
  | { type: 'build/demolish'; id: number }
  | { type: 'build/pause'; id: number; paused: boolean }
  | { type: 'build/rush'; id: number }                              // Sofortbau, pays Funken
  | { type: 'build/style'; id: number; variant?: number; accent?: number | null }
  | { type: 'rubble/clear'; x: number; y: number }
  | { type: 'ruin/salvage'; ruin: number }
  | { type: 'landmark/restore'; id: LandmarkId; purpose?: 'a' | 'b' }   // starts the next stage; purpose required for the last stage
  | { type: 'landmark/switch'; id: LandmarkId }
  | { type: 'landmark/salvage'; id: LandmarkId }
  | { type: 'megaproject/deliver'; id: MegaprojectId }              // delivers everything currently possible to the current stage
  | { type: 'megaproject/pin'; id: MegaprojectId | null }           // Dauerauftrag
  | { type: 'pickup/collect'; id: number }
  | { type: 'district/praegung'; district: DistrictId; praegung: PraegungId }
  | { type: 'district/accent'; district: DistrictId; accent: number | null }
  | { type: 'style/accent'; accent: number }
  // ---- sim-light
  | { type: 'light/nightMode'; mode: NightMode }
  | { type: 'light/pulse'; district: DistrictId }                   // Lichtpuls, pays Funken
  // ---- sim-economy
  | { type: 'research/enqueue'; id: ResearchId }
  | { type: 'research/dequeue'; id: ResearchId }
  | { type: 'trade/exchange'; give: GoodId; get: GoodId; amount: number }   // amount of `give`
  | { type: 'trade/offer'; index: number }
  | { type: 'edict/set'; slot: number; edict: EdictId | null }
  | { type: 'boost/schub'; id: number }                             // pays Funken
  | { type: 'offline/collect' }                                     // moves the Rücklage into storage as far as it fits
  // ---- sim-narrative
  | { type: 'expedition/launch'; node: NodeId; leader: SpecialistId | null; crew: number; supply: 'knapp' | 'normal' | 'reichlich'; foray?: boolean }
  | { type: 'expedition/choose'; id: number; option: string }
  | { type: 'expedition/recall'; id: number }
  | { type: 'expedition/rush'; id: number }                         // Eilmarsch, pays Funken
  | { type: 'expedition/claim'; id: number }
  | { type: 'expedition/policy'; policy: 'aus' | 'vorsichtig' | 'ausgewogen' | 'riskant' }
  | { type: 'specialist/assign'; id: SpecialistId; building: number | null }
  | { type: 'story/ack'; inbox: number; choice?: string }           // dialogue seen (and answered)
  | { type: 'story/readEcho'; index: number }                       // index into state.story.echos
  | { type: 'story/ending'; ending: EndingId }
  | { type: 'story/constellation'; id: string; name: string }
  | { type: 'tutorial/skip' }
  // ---- kernel
  | { type: 'game/name'; name: string }
  | { type: 'game/pause'; paused: boolean }
  | { type: 'debug/grant'; bundle: Bundle }
  | { type: 'debug/flag'; id: string; v: number }
  | { type: 'debug/effects'; effects: Effect[] }
  | { type: 'debug/completeTimers' };

export type ReasonCode =
  | 'unknown' | 'locked' | 'cost' | 'occupied' | 'terrain' | 'unexplored' | 'dark' | 'district_closed' | 'no_deposit' | 'no_slot'
  | 'unique' | 'max_level' | 'level_gate' | 'busy' | 'no_crew' | 'not_found' | 'invalid' | 'requirements' | 'funken' | 'cooldown'
  | 'limit' | 'protected' | 'team_slots' | 'crew' | 'leader_busy' | 'supplies' | 'queue_full' | 'nothing';
```

Player-facing text for a reason is `t('reason.' + code)` (in `strings/de/common.ts`).

---

## 9. Events (`src/core/events.ts`)

Events are facts about what happened. Render, UI and audio use them as triggers for animation, toasts and sound; every visual must also be rebuildable from `GameState` alone (load, WebGL context restore), so a missed event may never leave a wrong picture.

```ts
export type SimEvent =
  | { type: 'game/started' } | { type: 'game/loaded' }
  | { type: 'time/phase'; phase: DayPhase; day: number } | { type: 'time/day'; day: number }
  | { type: 'effect'; effect: Effect; source: string }                               // routing only (7.5)
  // city
  | { type: 'building/placed'; id: number } | { type: 'building/completed'; id: number; level: number }
  | { type: 'building/upgradeStarted'; id: number } | { type: 'building/converted'; id: number; from: BuildingId }
  | { type: 'building/moved'; id: number; fromX: number; fromY: number } | { type: 'building/removed'; id: number; building: BuildingId; rect: CellRect }
  | { type: 'building/paused'; id: number; paused: boolean } | { type: 'building/styled'; id: number }
  | { type: 'rubble/cleared'; x: number; y: number; loot: Bundle }
  | { type: 'ruin/salvageStarted'; ruin: number } | { type: 'ruin/salvaged'; ruin: number; loot: Bundle }
  | { type: 'landmark/stageStarted'; id: LandmarkId; stage: number } | { type: 'landmark/stage'; id: LandmarkId; stage: number }
  | { type: 'landmark/restored'; id: LandmarkId; purpose: 'a' | 'b' } | { type: 'landmark/switched'; id: LandmarkId } | { type: 'landmark/salvaged'; id: LandmarkId }
  | { type: 'megaproject/delivered'; id: MegaprojectId; bundle: Bundle } | { type: 'megaproject/stage'; id: MegaprojectId; stage: number } | { type: 'megaproject/completed'; id: MegaprojectId }
  | { type: 'district/sighted'; id: DistrictId } | { type: 'district/opened'; id: DistrictId } | { type: 'district/altfeuer'; id: DistrictId }
  | { type: 'district/praegung'; id: DistrictId } | { type: 'style/changed' }
  | { type: 'pickup/spawned'; id: number; kind: Pickup['kind'] } | { type: 'pickup/collected'; id: number; kind: Pickup['kind']; x: number; y: number } | { type: 'pickup/expired'; id: number }
  // light
  | { type: 'light/changed'; rect: CellRect; newlyLit: number; newlyRevealed: number; from?: Cell }   // from = source that caused it (reveal wave origin)
  | { type: 'light/source'; id: number; mode: SourceMode }
  | { type: 'light/shortage'; active: boolean } | { type: 'light/forecast'; ok: boolean; deficitLd: number }   // at every dusk
  | { type: 'light/pulse'; district: DistrictId }
  | { type: 'quelle/sealed'; id: string } | { type: 'flood/forecast'; day: number } | { type: 'flood/started' } | { type: 'flood/ended'; held: boolean }
  // economy
  | { type: 'res/shortage'; res: ResourceId; active: boolean } | { type: 'res/capReached'; res: ResourceId } | { type: 'res/overflow'; bundle: Bundle }
  | { type: 'pop/arrived'; n: number; kind: PoolDef['kind'] } | { type: 'pop/mood'; band: 'rueckzug' | 'normal' | 'aufbruch' }
  | { type: 'research/started'; id: ResearchId } | { type: 'research/completed'; id: ResearchId }
  | { type: 'trade/done' } | { type: 'edict/changed'; slot: number }
  | { type: 'funken/gained'; n: number; reason: string } | { type: 'funken/spent'; n: number; on: string }
  | { type: 'rank/up'; rank: number } | { type: 'achievement/unlocked'; id: AchievementId } | { type: 'offline/collected'; bundle: Bundle }
  // narrative
  | { type: 'expedition/launched'; id: number } | { type: 'expedition/eventPending'; id: number } 
  | { type: 'expedition/eventResolved'; id: number; event: EventId; option: string; success: boolean; key: string }
  | { type: 'expedition/returning'; id: number; forced: boolean } | { type: 'expedition/returned'; id: number } | { type: 'expedition/claimed'; id: number }
  | { type: 'node/revealed'; id: NodeId } | { type: 'node/cleared'; id: NodeId }
  | { type: 'specialist/joined'; id: SpecialistId } | { type: 'specialist/levelUp'; id: SpecialistId; level: number }
  | { type: 'specialist/assigned'; id: SpecialistId } | { type: 'specialist/status'; id: SpecialistId; status: MemberStatus | null } | { type: 'specialist/faehrte'; id: SpecialistId; step: number }
  | { type: 'story/dialogue'; inbox: number; dialogue: DialogueId; modal: boolean } | { type: 'story/gate'; chapter: number; gate: string }
  | { type: 'story/chapterComplete'; chapter: number } | { type: 'story/chapter'; chapter: number }
  | { type: 'story/assembly' } | { type: 'story/ending'; ending: EndingId } | { type: 'story/flag'; id: string; v: number }
  | { type: 'echo/found'; index: number } | { type: 'echo/read'; index: number } | { type: 'splitter/recovered'; n: number }
  | { type: 'tutorial/step'; id: string | null }
  // kernel
  | { type: 'unlock/building'; id: BuildingId } | { type: 'unlock/feature'; id: FeatureId } | { type: 'unlock/level'; level: number }
  | { type: 'unlock/blueprint'; id: BlueprintId } | { type: 'codex/added'; category: CodexCategory; id: string };
```

---

## 10. Queries (`src/core/queries.ts`)

Pure read functions over state + derived + content, implemented by the four sim modules and exposed as `sim.q`. They must be cheap (called from UI bindings at ≤ 10 Hz) and must not mutate.

```ts
export interface Queries { city: CityQueries; light: LightQueries; economy: EconomyQueries; narrative: NarrativeQueries }

export interface PlacementCheck { ok: boolean; reason?: ReasonCode; rect: CellRect; cells: { x: number; y: number; ok: boolean }[] }
export interface CityQueries {
  canPlace(building: BuildingId, x: number, y: number, rot: Rot, movingId?: number): PlacementCheck;
  buildList(): { id: BuildingId; unlocked: boolean; affordable: boolean; cost: Bundle; count: number }[];   // every buildable def
  buildCost(building: BuildingId): Bundle;                          // level 1, modifiers applied
  upgradeInfo(id: number): { cost: Bundle; seconds: number; allowed: CommandResult } | null;   // null at max level
  convertInfo(id: number): { to: BuildingId; cost: Bundle; allowed: CommandResult } | null;
  refund(id: number): Bundle;
  timer(id: number): { remainingSec: number; totalSec: number; rushFunken: number } | null;
  crews(): { total: number; busy: number };
  buildingAt(x: number, y: number): BuildingInst | null;
  ruinAt(x: number, y: number): RuinSite | null;                    // null if gone
  ruinInfo(ruin: number): { site: RuinSite; state: RuinState | null; yield: Bundle; seconds: number; noteKey: string; landmark: LandmarkId | null };
  landmarkInfo(id: LandmarkId): { state: LandmarkState; site: RuinSite; next: StageDef | null; remainingSec: number; canSwitch: boolean; visible: boolean };
  megaprojectInfo(id: MegaprojectId): { state: MegaprojectState; done: boolean; available: boolean; need: Bundle; deliverable: Bundle; site: FixedSite };
  activeMegaproject(): MegaprojectId | null;                        // the current chapter project
  districtInfo(id: DistrictId): { state: DistrictState; litShare: number; reclaimedShare: number; praegungen: PraegungId[]; canChoosePraegung: boolean };
  rubbleAt(x: number, y: number): boolean;
  pickupAt(x: number, y: number): Pickup | null;                    // within 1 cell
  freeSlots(): FixedSite[];                                         // free wabenslot sites
}

export interface LightQueries {
  levelAt(x: number, y: number): 0 | 1 | 2 | 3;
  exploredAt(x: number, y: number): boolean;
  preview(building: BuildingId, level: number, x: number, y: number, rot: Rot): { connected: boolean; newlyLit: number; newlyRevealed: number; radius: number };
  energy(): { supply: number; demand: number; lightDemand: number; buildingDemand: number; stored: number; capacity: number; net: number; shortage: boolean };
  forecast(): { ok: boolean; deficitLd: number; emptyInSec: number | null };   // for the coming (or current) night
  source(id: number): { mode: SourceMode; depth: number; draw: number; spec: LightSpec } | null;
  pressure(district: DistrictId): number;
  quellen(): { id: string; x: number; y: number; strength: number; visible: boolean; sealed: boolean; progress: number }[];   // progress 0..1
  flood(): { forecastDay: number | null; active: boolean };
  saumCells(max: number): Cell[];                                   // sample of dark cells adjacent to light (pickups, Schemen)
}

export interface EconomyQueries {
  resource(id: ResourceId): { amount: number; cap: number; prod: number; cons: number; net: number; etaSec: number | null };   // eta to full (net > 0) or empty (net < 0)
  producers(id: ResourceId): { building: number; rate: number }[];
  building(id: number): { status: BuildingStatus; efficiency: number; factors: { light: number; workers: number; inputs: number; energy: number; mood: number; bonus: number }; produces: Bundle; consumes: Bundle; workers: { have: number; need: number }; boosted: boolean } | null;
  workforce(): { total: number; employed: number; needed: number; helpers: number };
  housing(): { capacity: number; residents: number; avgComfort: number; waiting: number };
  zuversicht(): { value: number; target: number; band: 'rueckzug' | 'normal' | 'aufbruch'; parts: { key: string; value: number }[] };   // key -> t('z.' + key)
  wissenRate(): number;
  research(id: ResearchId): { state: 'hidden' | 'locked' | 'available' | 'queued' | 'active' | 'done'; cost: number; progress: number; level: number; missing: ResearchId[]; needsBlueprint: boolean; etaSec: number | null };
  researchQueue(): { queue: ResearchId[]; max: number };
  trade(): { unlocked: boolean; ratio: number; volumeLeft: number; offers: TradeOffer[] };
  tradeQuote(give: GoodId, get: GoodId, amount: number): { receive: number; allowed: CommandResult };
  edicts(): { slots: number; active: (EdictId | null)[]; available: EdictId[]; canChange: boolean };
  rank(): { rank: number; leuchtkraft: number; next: number; parts: { key: string; value: number }[] };
  funken(): { value: number; cap: number };
  ruecklage(): { bundle: Bundle; empty: boolean };
  achievement(id: AchievementId): { done: boolean; at: Tick | null };
}

export interface EventPresentation {
  expedition: number; event: EventId; illustration: IllustrationId;
  title: string; intro: string;                                     // final German text, tokens resolved
  options: { id: string; label: string; locked: boolean; lockKey?: string; cost: { licht?: number; proviant?: number }; check?: { skill: SkillId; difficulty: Difficulty; chance: number | null } }[];   // chance null unless ex1 researched
}
export interface NarrativeQueries {
  nodes(): { def: ExpeditionNodeDef; state: 'hidden' | 'visible' | 'available' | 'active' | 'cleared'; name: string }[];   // includes current ring nodes
  forecast(node: NodeId, leader: SpecialistId | null, crew: number, supply: 'knapp' | 'normal' | 'reichlich', foray?: boolean): { durationSec: number; cost: Bundle; licht: number; proviant: number; allowed: CommandResult; risk: 'niedrig' | 'mittel' | 'hoch' };
  teams(): { slots: number; used: number; crewAvailable: number; postTier: number; gearTier: number };
  expedition(id: number): { exp: Expedition; nodeName: string; progress: number; remainingSec: number } | null;
  pendingEvent(id: number): EventPresentation | null;
  outcomeText(id: number, logIndex: number): { text: string; effects: Effect[] };   // result text of a resolved event option
  specialist(id: SpecialistId): { def: SpecialistDef; state: SpecialistState; joined: boolean; xpNext: number; available: boolean } ;
  chapter(): { chapter: number; gates: { id: string; done: boolean; focus?: FocusTarget }[]; complete: boolean };
  echo(index: number): { ref: EchoRef; title: string; place: string; body: string; thread: string; carrier: string };
  inbox(): { item: InboxItem; def: DialogueDef }[];
  kiName(): string;                                                 // 'Docht' until 4 Splitter, then 'Kandela'
  tokens(): Record<string, string>;                                 // {KI}, {Titel}, {Stadt}
  endings(): { id: EndingId; available: boolean }[];
  assembly(): { speakers: { id: SpecialistId; stance: EndingId; lines: [string, string] }[]; mood: Record<EndingId, number> } | null;
  tutorial(): { step: TutorialStepDef; text: string } | null;
  legacy(): { points: number; perks: { def: LegacyPerkDef; owned: boolean }[]; eide: EidDef[] };
  chronik(): { day: number; text: string }[];
}
```

---

## 11. Strings and German text

- All player-facing text is in `src/content/strings/de/*.ts`. Each file exports one flat object `Record<string, string>` and is owned by one module: `common.ts` (foundation), `city.ts` (content-city), `story.ts` (content-story), `hud.ts` (ui-hud-build), `screens.ts` (ui-screens).
- `src/content/strings/index.ts` merges them into `StringTable = Record<string, string>` (duplicate keys fail a test).
- `src/core/strings.ts` (✔ foundation):

```ts
export type StringTable = Record<string, string>;
export function setStrings(table: StringTable): void;
export function t(key: string, params?: Record<string, string | number>): string;   // replaces {name} tokens; missing key -> '⟦key⟧'
export function has(key: string): boolean;
export function fmtNum(n: number, digits?: number): string;        // de-DE, e.g. 1.250 / 12,5
export function fmtRate(perMin: number): string;                   // '+4,0/min'
export function fmtDuration(sec: number): string;                  // '45 s', '3:20 min', '2 h 10 min'
export function fmtBundle(b: Bundle): string;                      // '30 Schrott, 8 Bauteile'
```

- Sim code never calls `t()`; it returns keys, except `sim-narrative` queries that return final text (they receive the table through `ctx.content.strings` and resolve tokens `{Anführer}`, `{Name}`, `{Bewohner}`, `{KI}`, `{Titel}`, `{Stadt}`, `{n}`).
- Key conventions (derived from ids; defs do not store keys):

| Thing | Keys | Owner file |
|---|---|---|
| Resource | `res.<id>.name`, `res.<id>.short` | common |
| Reason code | `reason.<code>` | common |
| Building | `building.<id>.name`, `.desc`, `.lv2`, `.lv3` (what the upgrade visibly changes) | city |
| Category | `cat.<category>` | city |
| District | `district.<id>.name`, `.desc`, `.rule`, `altfeuer.<id>.name` | city |
| Landmark | `landmark.<id>.name`, `.ruin`, `.a.name`, `.a.desc`, `.b.name`, `.b.desc` | city |
| Megaproject | `mega.<id>.name`, `.desc`, `.stage.<n>` | city |
| Research | `research.<id>.name`, `.desc`; `branch.<branch>` | city |
| Edict / Prägung | `edict.<id>.name`, `.desc`; `praegung.<id>.name`, `.desc` | city |
| Achievement / rank | `ach.<id>.name`, `.desc`; `rank.<n>.title` | city |
| Zuversicht / Leuchtkraft parts | `z.<key>`, `lk.<key>` | city |
| Chapter | `chapter.<n>.title`, `.intro`, `.outro`, `.gate.<gateId>` | story |
| Dialogue | `dlg.<id>.<i>`, `dlg.<id>.choice.<choiceId>`; speakers `speaker.<id>` | story |
| Echo | `echo.<id>.title`, `.place`, `.body`; threads `thread.<A..P>` | story |
| Specialist | `spec.<id>.name`, `.role`, `.bio`, `.quote`, `.lead`, `.talent`, `.faehrte.<1..3>`; `assembly.<id>.<ending>.<1|2>` | story |
| Expedition node / event | `node.<id>.name`, `.desc`; `ev.<id>.title`, `.intro`, `.<opt>.label`, `.<opt>.ok`, `.<opt>.fail`, `.<opt>.<rolledKey>` | story |
| Procedural grammar | `proc.ort.<key>`, `proc.adj.<i>`, `proc.zustand.<i>`, `alltag.rolle.<i>`, `alltag.moment.<i>`, `alltag.detail.<i>`, `alltag.geste.<i>` | story |
| Endings, legacy | `ending.<id>.name`, `.summary`, `.text.<i>`, `.last`; `perk.<id>.name`, `.desc`; `eid.<id>.name`, `.desc` | story |
| Tutorial, rumours, ruin notes, chronicle | `tut.<id>`, `geruecht.<chapter>.<i>`, `ruin.note.<i>`, `chronik.<key>` | story |
| Fundstücke and other codex entries | `codex.<category>.<id>.name`, `.desc` | story |
| HUD / screens | `hud.*`, `scr.<screen>.*`, `sfx` has no text | hud / screens |

- Tests (`tests/content/*.test.ts`) verify that every key implied by every def exists.
- Typography in strings: German quotes »…«, real umlauts, non-breaking space before units where needed. No HTML in strings; `\n` for paragraphs.

---

## 12. Simulation systems: responsibilities and rules

Numbers are in `content.balance` and the content defs (values in `GAME_DESIGN.md`). The rules below are the algorithmic contract. Each system exports `xSystem: SimSystem` and `createXQueries(ctx): XQueries` from its `index.ts`.

### 12.1 `sim-city` — world, construction, reclaiming

**World generation** `generateWorld(content: ContentDB, seed: number): WorldGen` (pure, deterministic, < 50 ms):
- Macro layout from `DistrictDef.rect`; everything outside all rects is `Terrain.Void` (rendered as unreachable backdrop city).
- Inside a rect: a street grid forming blocks (streets one cell wide every 6–9 cells with seeded jitter, always a continuous ring street along the rect border), plazas around the Altfeuer site (7×7) and megaproject sites, `Lot` elsewhere; `glashafen` gets `waterRows` rows of `Water` at its southern edge plus one basin.
- Reserves `FixedSite`s first (Leuchtfeuer 3×3 and Unterschlupf 3×3 in `laternenviertel`, Altfeuer 3×3 per other district, one site per `MegaprojectDef`, 4 `bahnstation` sites 3×3 in laternenviertel/glashafen/athenaeum/sohle, 12 `wabenslot` sites 3×3 in `wabe`, 1 `kranzempfaenger` site 4×4 in `anker`), then places the three landmark ruins per district, then `counts.ruins` ordinary ruins (archetype by `ruinWeights`, aligned to blocks, never on streets), `counts.rubble` rubble cells, deposits, Dämmerquellen, echo sites (for `EchoDef.citySite`), and the maglev polylines connecting the four station sites as a loop along streets.
- Start guarantees: within radius 6 of the Leuchtfeuer there is exactly one `schrotthalde`, at least 30 free `Lot` cells, at least 6 rubble cells, and no Dämmerquelle within radius 12.
- Invariants (tests): no overlaps; every site inside its district; every district keeps ≥ 45 % of its cells buildable after all ruins are removed; all streets of a district are connected; same seed ⇒ identical output; different seeds ⇒ different ruin/deposit positions.

**Placement** (`canPlace`, in this order → reason): building unlocked (`locked`), unique (`unique`), district open and allowed (`district_closed` / `terrain`), terrain per `placement` rule (`terrain`, `no_deposit`, `no_slot`), all cells explored (`unexplored`), no rubble/ruin/building/reserved site (`occupied`), centre cell light level ≥ 1 (`dark`). Cost and crews are checked by the command, not by `canPlace`.

**Construction:** `crews = stat('crews', balance.crewsBase)`; each constructing/upgrading building, ruin salvage and landmark stage occupies one crew until done (`busy` if none is free, except level-1 buildings with `buildSeconds ≤ 8`, which never need a crew). Build time `= stat('buildTime', level.buildSeconds, scope)` seconds; upgrades take twice the level's `buildSeconds` and the building keeps working at 50 %. Level gates: level 2 needs `state.unlocks.maxLevel ≥ 2`, level 3 needs 3 (`level_gate`). `build/move` is free and puts the building into `upgrading` for 30 s. `build/demolish` refunds 100 % of everything spent within `refund.fullSeconds` of placement, otherwise `refund.partial` (+ `stat('demolishRefund', 0)`), capped at 100 %. `build/rush` costs `ceil(remainingSeconds / rushSecondsPerFunke)` Funken. `build/convert` pays `cost(target level 1) − 50 % cost(current level 1)` and runs the target's build time.

**Reclaiming:** `rubble/clear` is instant and yields a small seeded bundle by district chapter; additionally every 120 s each free worker ("Helfer", from `derived.econ.workforce`) clears one lit rubble cell. `ruin/salvage` takes the archetype's `seconds`, yields `salvage × height factor × stat('salvageYield', 1)` and frees the cells. Landmarks: three stages, each paid up front and timed; the last stage requires `purpose`; `landmark/switch` once, for 25 % of the summed stage costs; unprotected landmarks may be salvaged instead (permanently).

**Megaprojects:** `megaproject/deliver` moves as much as possible of the current stage's missing goods from storage; a completed stage applies its `effects` and invalidates modifiers. While a project is pinned, once per second everything above 90 % of a good's cap flows into it automatically.

**Fixed buildings:** created by this system as `BuildingInst` with `site` set: `leuchtfeuer` and `unterschlupf` at new game; `altfeuer` on `igniteAltfeuer`; `lichtquell` on `quelle/sealed`; `bahnstation`, `kranzempfaenger` on `placeFixed`; `wunder` (variant = Wunder index, level = completed stages) when the first stage of a Wunder completes. `beaconLevel` sets the Leuchtfeuer level.

**Pickups:** echo sites become `echo` pickups at new game (visible to the player only when their cell is explored). At every `daemmerung` and `morgengrauen` phase start, `saumlicht.perPhase` Saumlichter spawn on `q.light.saumCells()` and expire two phases later. On `flood/ended`, 3–6 `treibgut` pickups spawn at the Saum. `pickup/collect` requires the cell to be explored (Saumlichter: adjacent to light) and applies the reward (Saumlicht: Funken + `echoChance` for an `alltagsEcho`, else a small bundle).

**Districts:** `openDistrict` sets state `open`; `igniteAltfeuer` sets `altfeuer: true`. A Prägung may be chosen (and re-chosen once per game-day) when the district's lit share ≥ 50 %.

### 12.2 `sim-light` — the light network, energy, the Dämmer

**Field.** Every active light source stamps integers on `derived.light.sum`: `+3` within its `core` radius, `+2` within `bright`, `+1` within `dim` (Euclidean, from the centre of its footprint, using `forEachCellInRadius`). Unsealed Dämmerquellen subtract `strength` within radius 3 and 1 within radius 5 if strength ≥ 2. Cells outside open districts are forced to 0. `level = sum ≤ 0 ? 0 : sum == 1 ? 1 : sum ≤ 3 ? 2 : 3`. `explored |= level ≥ 1` (never cleared). A source in mode `gedimmt` uses radii reduced by 2 (minimum: dim 1) and contributes at most 1 per cell; `aus` and `getrennt` contribute nothing.

**Network.** Roots are `leuchtfeuer`, `altfeuer` and `lichtquell` (self-powered, depth 0, never dimmed). Iteratively: an unconnected source becomes connected (depth = round number) when the field stamped so far is ≥ 1 at its centre cell. Sources never reached are `getrennt` (no draw). Recompute on: building events, mode changes, phase changes (night modes), district opening, Quelle sealed, pulse start/end. After a recompute emit one `light/changed` with the bounding rect of changed cells (and `from` = the newly completed source, if any).

**Energy** (per tick; all rates per minute / 240):
```
phi      = district.phiOverride ?? (phase == 'nacht' ? stat('nightPhi', balance.phi.nacht) : balance.phi[phase])     // first balance.softNights nights: softNightPhi
P_d      = stat('pressure', d.pBase × (pressureSpan[0] − pressureSpan[1] × litShare_d), {district}) × (flood ? stat('floodPressure', balance.floodPressure) : 1)
draw_i   = stat('lightDraw', spec.draw, {district, building, instance}) × P_d × phi × (mode == 'voll' ? 1 : mode == 'gedimmt' ? balance.dimFactor : 0)
gen      = Σ generators e × kindFactor × stat('energyOutput', 1, {building, district, instance}) [solar: × stat('solarOutput', 1)] + stat('energyFlat', 0)
           kindFactor: firm 1 · solar solarByPhase × district.solarFactor · wind windByPhase × district.windFactor (×1.5 on 'coast') · tide lerp(tideMin, tideMax, triangleWave(tick, DAY_TICKS / 2))
demand   = Σ draw_i + stat('buildingEnergy', Σ active level.energy, {}) + residents × consumption.energy
battery += (gen − demand) / 240 × (gen > demand ? stat('batteryEfficiency', balance.batteryEfficiency) : 1), clamped to 0..stat('batteryCapacity', Σ level.battery)
```
Generators with `fuel` pay it per tick or produce nothing; `onDemand` generators run only while the battery is below 30 %.

**Rückzug** (evaluated every 20 ticks): if the battery is empty and `gen < demand`, step sources down in order *deepest first, then highest id*: all `voll → gedimmt` before any `gedimmt → aus`, until `gen ≥ demand`; if only building demand remains, set `derived.energy.buildingFactor = clamp(gen_left / buildingDemand, 0.25, 1)` and `shortage = true`. Recover one step (reverse order) whenever the battery is above 5 % or `gen ≥ 1.05 × demand`. Night modes (feature `nightModes`, applied during `nacht` only): `sparen` forces depth ≥ 2 to `gedimmt`; `notlicht` forces depth ≥ 1 to `gedimmt`. Nothing is ever damaged; dark buildings pause.

**Forecast.** At each `daemmerung` start compute the coming night's energy balance in closed form and emit `light/forecast`.

**Dämmerquellen** (feature `sealing`): while the cell of an unsealed Quelle has level 3, `progress` counts up; any tick below level 3 resets it; at `quelle.sealDays × DAY_TICKS` it is sealed (`quelle/sealed`, reward: 1 Datenkern, one `alltagsEcho`). **Dämmerflut** (feature `flood`): `nextDay` is drawn from `floodIntervalDays` divided by `stat('floodFrequency', maxOpenDistrictFloodFactor)`; `flood/forecast` is emitted `1 + stat('floodForecastDays', 0)` days ahead; the flood is active for the `nacht` phase of that day; `flood/ended { held }` at `morgengrauen` (`held` = no Rückzug step happened). Floods are rescheduled, never triggered, by offline time. **Lichtpuls**: for `lichtpuls.seconds` all sources of the district get +1 on every radius and `P_d = pBase × 0.75`. **Zehrlampe**: zero draw; all cells in its dim radius are added to `state.light.blass` permanently; `zehrTicks` counts lamp-ticks; sets flag `zehr_gebaut`.

### 12.3 `sim-economy` — production, people, progress

Per tick, in this order:
1. **Workforce** (recomputed when stale): `total = floor(residents × workforceShare) − Σ crew of active expeditions`; buildings are staffed by `jobClass` order `versorgung → produktion → dienste`, then by id; `need = stat('workersNeeded', level.workers, scope)`.
2. **Efficiency** of an active building `= lightEff × staffing × energyFactor × mood × upgrading(0.5) × stat('output', 1, {building, category, district, instance, resource}) × adjacency/deposit factors × Schub`, where `lightEff = (level.lightPref ?? balance.lightEfficiency)[lightLevel at centre]` (+ `stat('radiantBonus', 0)` at level 3), `mood = prodBase + prodPerPoint × Z` for buildings with workers, `energyFactor = derived.energy.buildingFactor` if `level.energy > 0`. Then the input factor `min(1, available / needed)` over all inputs. Outputs that would exceed the cap are cut (status `voll`, inputs are not wasted).
3. **Residents** consume `nahrung`, `wasser` (`stat('consumption', base, {resource})`; Kantine coverage reduces food use by 20 % × coverage). Shortage share is smoothed over 60 s.
4. **Caps**: `stat('storageCap', Σ level.storage[r], {resource})`; `wissen` cap = `max(100, 30 × wissenRate)`; `funken` cap = `stat('funkenCap', balance.funken.cap)`.
5. **Zuzug**: for each open pool with residents left (at most 3 at a time), `1 / zuzugSecondsPerResident × clamp((Z − zuzugLo) / zuzugSpan, 0, 2) × stat('zuzugRate', 1)` residents per second while housing is free. `residents` effects arrive at once if housing allows, otherwise wait in `pop.waiting`.
6. **Zuversicht**: target per the formula in the design document (parts are returned by `q.economy.zuversicht()`); value moves `speedPerMin` points per minute toward the target. Nobody ever dies or leaves.
7. **Research**: Wissen is produced into `res.wissen`; each tick the active node (queue head) absorbs what is available. Datenkerne are paid when a node becomes the queue head. Completion applies `effects`, invalidates modifiers, emits `research/completed`. Queue length `= stat('researchQueue', 3)`.
8. **Trade** (feature `trade`): `receive = amount × se(give) / se(get) / stat('tradeRatio', balance.trade.ratio)`; daily volume (in SE) ≤ `volumeShare × Σ caps in SE × stat('tradeVolume', 1)`; at each `time/day` generate `offers` seeded offers at `offerRatio`.
9. **Edicts**: slots `= stat('edictSlots', 0)`; change at most once per game-day per slot.
10. **Funken**: gains from events per `balance.funken.gains` (keys = event types, plus `saumlicht`, `floodHeld`, `milestone`), ×`nightMul` at night, × `stat('funkenGain', 1)`, capped. `boost/schub` doubles one building's output for `schub.seconds` (max `schub.max` active).
11. **Leuchtkraft and rank** (every 20 ticks): `LK = litScore + 4 × residents + 120 × restored landmarks + 60 × sealed Quellen + 25 × research done + 15 × echos + Σ level.leuchtkraft + stat('leuchtkraft', 0)`; rank up while `LK ≥ lkPerRankSq × (rank + 1)²`; apply `ranks[rank].effects`.
12. **Achievements** (every 40 ticks). **Soft-lock guard**: if Schrott < `softlock.schrottBelow` and Schrott production is 0, the Unterschlupf yields `softlock.schrottPerMin`.
13. **Auras**: stamp `gruen`, `kultur`, `rauch` from active buildings and restored landmark purposes (strength × `stat('auraStrength', 1, {aura})`, radial, max-combine per kind), recomputed on building/landmark events.

### 12.4 `sim-narrative` — expeditions, specialists, story

**Expedition state machine:** `launch` (checks: node available, a free team slot, crew within bounds and available from the workforce, leader free and not benched, supplies affordable) → `outbound` for half the duration → on arrival `event` for each of the node's events in order (the expedition **waits** indefinitely for `expedition/choose`; with feature `autonomy` and a policy other than `aus`, events are auto-resolved after 60 s or during offline time) → `inbound` for the other half → `returned` → `expedition/claim` grants the haul, clears the node (first clear) and gives XP.

- Duration `= stat('expTravelTime', node.durationMin, {})` minutes (forays: `streifzug.durationMin`).
- Supplies cost `= supplyPerMemberMin × members × min(duration, supplyMinutesCap) × supply.cost × stat('expSupplyCost', 1)` plus `lichtCostSchrott × tier × licht pool` Schrott.
- Pools: `licht` and `proviant` start at `supply[level].licht / .proviant`; option costs reduce them; if `licht` reaches 0 the expedition turns back at once (`forced`), remaining events are skipped and bulk loot is halved. Guaranteed `rewards` of the node are granted only when all its events were resolved.
- Check: `p = checkBase[difficulty] + perSkill × skill + perLeaderLevel × leaderLevel + perGear × gearTier + perExtraCrew × min(maxExtraCrew, crew − node.crew[0]) + supply.check + stat('expCheck', 0) + pechschutz × fails − tierPenalty × max(0, tier − 2 × postTier)`, clamped to `clamp`; `skill` = the leader's skill (+ trip bonus), or 1 without a leader. After two failures in a row the next check is at least 80. The roll uses `localRng(expedition.seed, eventId + option)`, so reloading never changes an outcome.
- Failure applies `fail` effects (default: `delay failDelayPct`). Uniques (echos, blueprints, specialists, Splitter) are never placed in `fail`.
- Bulk loot `= node.loot × lootMul × stat('expLoot', 1)`; forays give `streifzugLoot` of it and every 4th foray a blueprint fragment (`pityCounter`).
- Specialist talents: `schluesselbund`, `pfiff`, `kurs_halten`, `belesen` (one re-roll of a failed `wissen` check), `zaeh` (ignore the first `erschoepft`), `heilkunde` (clear one status on return), `erinnerung` (immune to `verdaemmert`), `praezision` (failed `technik` checks never cause a status).
- **Endless rings** (feature `rings`): when all nodes of ring *r* are cleared, generate ring *r + 1*: `ring.nodes` procedural nodes + 1 guardian from `content.proc` (sector × place type × state × 1–2 templates), tier `7 + r`, loot `tierLoot[6] × lootMul^r`, duration `× durMul^r` (cap 8 h). Tag cooldown: no place type, complication or encounter repeats within the last 6 expeditions (`recentTags`). Each ring expedition yields at least one never-seen element while pools last (Alltags-Echo, Fundstück, Sternbild).

**Specialists:** XP per `balance.expedition.xp` (lead: `leadPerMin`), levels 1–10 with `xpNext = curve[0] × level^curve[1]`; each level scales the `lead` modifiers by +3 %. One job at a time (`at`). Statuses bench a specialist until `statusUntil` (`stat('injuryTime', injuryMinPerTier × tier)` minutes). Fährte steps advance when their `Requirement` holds.

**Story director** (once per second): fire eligible dialogues (trigger true, chapter reached, not fired; highest priority first, at most one new modal at a time); evaluate chapter gates (emit `story/gate` on each newly met gate); when all gates hold emit `story/chapterComplete`, apply `onComplete`, advance `chapter`, apply the next `onStart`, emit `story/chapter`. Chapter 7 completion opens the Versammlung (`story/assembly`); `story/ending` applies the ending's effects, records it in `legacy.endingsSeen`, activates the epilogue modifiers and unlocks features `wunder`, `rings` (if not yet) and `legacy`. The host writes a bookmark save immediately before the choice (section 17).

**Echos:** `echo` effects append to `story.echos` (no duplicates), `alltagsEcho` appends a seed; reading (`story/readEcho`) grants `stat('echoWissen', def.wissen)` Wissen once. **Tutorial:** linear steps from `content.tutorial`; a step completes when `completeWhen` holds; `tutorial/skip` ends it. **Legacy:** `q.narrative.legacy()` computes points `= floor(LK / 1000) + 2 × endingsSeen + floor(achievements / 5)`; the host starts a new run with `createSim(content, { new: { …, legacy } })`.

---

## 13. App, host and ports (`src/core/ports.ts`, `src/app`)

### 13.1 GamePort (implemented by `src/app/GameHost.ts`)

```ts
export interface Settings {
  quality: 'auto' | 'low' | 'medium' | 'high'; fps: 30 | 60;
  music: number; sfx: number;                       // 0..1
  haptics: boolean; textScale: 0.9 | 1 | 1.15 | 1.3; reducedMotion: boolean; highContrast: boolean; leftHanded: boolean;
}
export type AppEvent =
  | { type: 'app/simReplaced' }                     // new game, load, legacy restart: everyone rebuilds from state
  | { type: 'app/settings'; settings: Settings }
  | { type: 'app/resize'; w: number; h: number; landscape: boolean }
  | { type: 'app/pause' } | { type: 'app/resume' }
  | { type: 'app/offline'; summary: OfflineSummary }
  | { type: 'app/saved' };
export interface OfflineSummary { elapsedMs: number; simulated: boolean; ruecklage: Bundle; finishedBuildings: number; expeditionsWaiting: number; expeditionsReturned: number; arrivals: number; nightBridged: boolean }

export interface GamePort {
  readonly view: SimView;                           // getter: always the current sim
  can(cmd: Command): CommandResult;
  dispatch(cmd: Command): CommandResult;
  readonly events: EventBus<SimEvent>;              // delivered after every host step and after every dispatch
  readonly app: EventBus<AppEvent>;
  readonly settings: Settings; setSettings(patch: Partial<Settings>): void;
  hasSave(): boolean; continueGame(): boolean; newGame(opts: NewGameOptions): void;
  startLegacy(perks: string[], eide: string[]): void;
  loadBookmark(): boolean;                          // "Lesezeichen am Vorabend"
  exportSave(): string; importSave(text: string): { ok: boolean; error?: string }; resetAll(): void;
  saveNow(): void;
}
```

Host loop (rAF): `acc += min(dt, 250)`; while `acc ≥ TICK_MS`: `sim.tick()` (max 8 ticks per frame); then `events.emit` for every drained event; then `render.frame(alpha = acc / TICK_MS, dtMs)`; UI bindings refresh at 10 Hz. Autosave every 30 s when dirty, on `visibilitychange: hidden`, `pagehide`, Capacitor `pause`, and on `story/chapter`, `story/assembly`.

Boot sequence (`src/main.ts`): platform → settings → strings → content → `GameHost` (load or wait for title) → `createRenderer` → `createAudio` → `createUi` + `registerHud` + `registerScreens` → title screen → first user gesture unlocks audio → game. If WebGL2 is unavailable, show the German message `common: boot.nowebgl`.

Test hook (dev and `?test=1` only): `window.__afterlight = { ready: Promise<void>, game: GamePort, render: RenderPort, ui: UiPort, advance(ticks: number): void, hash(): string }`. URL parameters in test mode: `seed`, `fixture` (`new` | `mid` | `late`, built with commands in `src/app/fixtures.ts`), `quality`, `tod` (0..1 time of day), `ui=0` (hide UI), `dpr`. In test mode the clock only advances through the hook, cosmetic randomness is seeded and dynamic resolution is off.

### 13.2 RenderPort (implemented by `render-world`)

```ts
export interface CameraState { tx: number; tz: number; distance: number; yaw: number }   // target on the ground plane, world units; yaw radians
export type PickResult =
  | { k: 'building'; id: number } | { k: 'ruin'; ruin: number } | { k: 'landmark'; id: LandmarkId } | { k: 'megaproject'; id: MegaprojectId }
  | { k: 'pickup'; id: number } | { k: 'quelle'; id: string } | { k: 'cell'; x: number; y: number };
export type OverlayMode = 'none' | 'licht' | 'energie' | 'zuversicht' | 'druck';
export interface RenderStats { drawCalls: number; triangles: number; programs: number; textures: number; geometries: number; frameMs: number; scale: number }

export interface RenderPort {
  frame(alpha: number, dtMs: number): void;
  resize(cssW: number, cssH: number): void;
  setPaused(paused: boolean): void;                 // full-screen UI screens pause 3D rendering
  readonly camera: {
    get(): CameraState; set(s: Partial<CameraState>): void;
    flyTo(s: Partial<CameraState>, ms?: number): Promise<void>;        // interruptible by touch
    focusCell(x: number, y: number, distance?: number): Promise<void>;
    setInsets(px: { top: number; right: number; bottom: number; left: number }): void;   // area covered by sheets; the focus point is centred in the rest
  };
  /** Input: the renderer owns pointer handling on the canvas (pan/zoom/rotate). Taps and long-presses are reported here. */
  onTap(fn: (hit: PickResult, clientX: number, clientY: number) => void): () => void;
  onLongPress(fn: (hit: PickResult) => void): () => void;
  pick(clientX: number, clientY: number): PickResult | null;
  project(wx: number, wy: number, wz: number): { x: number; y: number; visible: boolean };   // CSS pixels
  readonly placement: {
    begin(spec: { building: BuildingId; level: number; rot: Rot; movingId?: number }): void;   // ghost appears at screen centre
    cell(): { x: number; y: number; rot: Rot };     // current ghost position (dragging the ghost moves it; tap elsewhere moves it there)
    rotate(): void;
    onChange(fn: (c: { x: number; y: number; rot: Rot }) => void): () => void;
    setValidity(check: PlacementCheck, light?: { connected: boolean; newlyLit: number; radius: number }): void;
    end(): void;
  };
  select(target: PickResult | null): void;          // footprint ring + pulse
  setOverlay(mode: OverlayMode): void;
  setRange(preview: { x: number; y: number; radius: number } | null): void;
  thumbnail(req: { building?: BuildingId; landmark?: LandmarkId; level?: number; size: number }): Promise<string>;   // data URL, cached
  capturePhoto(): Promise<Blob>;
  cinematic(id: 'prolog' | 'chapter' | 'ending_morgen' | 'ending_abend' | 'ending_zwielicht' | 'ending_waechter'): Promise<void>;
  setQuality(preset: 'low' | 'medium' | 'high'): void;
  stats(): RenderStats;
  dispose(): void;
}
export function createRenderer(canvas: HTMLCanvasElement, game: GamePort, opts: { test: boolean; dpr?: number; timeOfDay?: number }): Promise<RenderPort>;
```

### 13.3 AudioPort (implemented by `life-fx-audio` in `src/audio`)

```ts
export type SfxId =
  | 'ui.tap' | 'ui.confirm' | 'ui.deny' | 'ui.open' | 'ui.close' | 'ui.tab'
  | 'build.place' | 'build.complete' | 'build.upgrade' | 'build.demolish' | 'rubble.clear' | 'ruin.salvage' | 'landmark.restore'
  | 'light.ignite' | 'light.fail' | 'light.pulse' | 'night.warning' | 'flood.start' | 'quelle.sealed' | 'pickup'
  | 'expedition.depart' | 'expedition.return' | 'expedition.choice' | 'check.ok' | 'check.fail'
  | 'research.done' | 'echo.found' | 'echo.open' | 'ki.blip' | 'rank.up' | 'achievement' | 'chapter' | 'funken';
export interface AudioPort {
  unlock(): void;                                   // call from the first user gesture
  play(id: SfxId, opts?: { pan?: number; pitch?: number; gain?: number }): void;
  onSimEvent(ev: SimEvent): void;                   // host forwards every sim event
  frame(info: { view: SimView; camera: CameraState; litShareOnScreen: number; dtMs: number }): void;   // drives adaptive music, ≤ 10 Hz is enough
  setMix(mix: { music: number; sfx: number }): void;
  setScene(scene: 'title' | 'game' | 'dialogue' | 'ending'): void;
  suspend(): void; resume(): void;
}
export function createAudio(opts: { test: boolean }): AudioPort;
```

### 13.4 Platform (`src/platform`)

```ts
export interface Platform {
  kind: 'web' | 'android';
  now(): number;                                    // ms epoch
  storage: { get(k: string): Promise<string | null>; set(k: string, v: string): Promise<void>; remove(k: string): Promise<void> };
  haptics: { tap(): void; impact(level: 1 | 2 | 3): void; success(): void };
  lifecycle: { onPause(f: () => void): void; onResume(f: () => void): void; onBack(f: () => boolean): void };
  share: null | { file(blob: Blob, name: string): Promise<void>; text(s: string): Promise<void> };
  safeArea(): { top: number; right: number; bottom: number; left: number };
}
export function createPlatform(): Promise<Platform>;   // capacitor if Capacitor.isNativePlatform(), else web
```

### 13.5 UiPort (`src/ui/kit/api.ts`; implemented by `ui-hud-build` in `src/ui/kit` + `src/ui/index.ts`)

```ts
export type UiScreenId =
  // owned by ui-hud-build
  | 'hud' | 'build' | 'inspector' | 'placement' | 'goals' | 'resource' | 'energy' | 'megaproject' | 'district' | 'dialogue'
  // owned by ui-screens
  | 'title' | 'newgame' | 'expeditions' | 'team' | 'event' | 'research' | 'wachbuch' | 'echo' | 'specialists' | 'stadt' | 'trade'
  | 'settings' | 'chapter' | 'offline' | 'assembly' | 'ending' | 'legacy' | 'photo' | 'credits';
export type UiAnchorId = string;                    // 'nav.build', 'nav.expeditions', 'hud.res.schrott', 'build.card.<buildingId>', 'placement.confirm', 'hud.goals', 'inspector.upgrade', … (data-anchor attribute)
export interface UiDeps { game: GamePort; render: RenderPort; audio: AudioPort; platform: Platform }
export interface ScreenDef {
  id: UiScreenId;
  layer: 'hud' | 'sheet' | 'full' | 'modal';        // sheet: bottom sheet (portrait) / side sheet (landscape); full pauses 3D
  create(ui: UiPort, params: unknown): { el: HTMLElement; scope: Scope; onBack?(): boolean };
}
export interface UiPort {
  readonly deps: UiDeps;
  register(def: ScreenDef): void;
  open(id: UiScreenId, params?: unknown): void;     // opening a sheet replaces the current sheet; full/modal push on the stack
  close(id?: UiScreenId): void;
  back(): boolean;                                  // Android back; false if nothing to close
  isOpen(id: UiScreenId): boolean;
  toast(text: string, opts?: { kind?: 'info' | 'good' | 'warn'; icon?: string; focus?: FocusTarget }): void;
  focus(target: FocusTarget): void;                 // "Zeig mir": opens the screen or flies the camera
  anchor(id: UiAnchorId): HTMLElement | null;
  setHudVisible(v: boolean): void;
}
export function createUi(root: HTMLElement, deps: UiDeps): UiPort;
```

Parameters by screen (binding, because HUD and screens open each other): `inspector: PickResult`, `resource: { id: ResourceId }`, `megaproject: { id: MegaprojectId }`, `district: { id: DistrictId }`, `dialogue: { inbox: number }`, `team: { node: NodeId }`, `event: { expedition: number }`, `echo: { index: number }`, `research: { focus?: ResearchId }`, `wachbuch: { tab?: 'echos' | 'stimmen' | 'orte' | 'fundstuecke' | 'sternbilder' | 'chronik' | 'erfolge' }`, `stadt: { tab?: 'zuversicht' | 'erlasse' | 'praegung' | 'rang' }`, `chapter: { chapter: number; phase: 'intro' | 'outro' }`, `offline: { summary: OfflineSummary }`, `ending: { ending: EndingId }`; all others take no parameters.

Who opens what automatically: the HUD module listens to sim events and opens `dialogue` (modal dialogues), `chapter`, `offline`, `assembly`; `expedition/eventPending` produces a HUD alert that opens `event`.

---

## 14. Rendering (three.js r187, WebGL2)

### 14.1 Principles

- One `WebGLRenderer` (`antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance'`), one scene, one perspective camera (FOV 30°).
- All world materials are `RawShaderMaterial` (`glslVersion: GLSL3`) built on the shared GLSL chunk. No `MeshStandardMaterial`, no shadow maps, no three.js lights. At most 16 shader programs in total, compiled during the boot screen (`renderer.compileAsync`).
- Geometry is merged per 16×16 chunk or instanced. `matrixAutoUpdate = false`, `frustumCulled = false` with own chunk culling, no per-frame allocations in update loops.
- All data textures are RGBA8 (partial uploads of other formats fail on some drivers).
- Every layer can rebuild itself completely from `game.view` (`rebuild()`), which is used for new game, load and WebGL context restore. Events only trigger animations and incremental updates.
- Style: clean low-poly futurism; dark teal/indigo night; warm amber light for life, cyan for memory and technology, violet for the Dämmer. By day, light reads as colour and clarity (unlit areas are desaturated and hazy), at night as brightness.
- Calibration rules: lit wall albedo ≤ 0.35 at night so windows are the light sources; at most 35 % lit windows, clustered by floor; sun side to shade side ≥ 2:1 by day; dithered gradients for sky, fog and ground (dark indigo bands badly in 8 bit).

### 14.2 Shared contracts (`src/render/shared`, first version by foundation, then owned by `render-world`; exported names are frozen)

```ts
// api.ts
export interface QualityConfig {
  preset: 'low' | 'medium' | 'high';
  pixelRatioCap: number;            // 1.0 | 1.5 | 2.0
  fogSheets: 1 | 2 | 3; shadowTaps: 0 | 4 | 8; lod0Radius: number;      // chunks
  citizens: number; drones: number; glowSprites: number; particles: number; bloom: boolean;
  maxDrawCalls: number;             // 70 | 110 | 150 (hard assert in tests)
}
export interface RenderContext {
  readonly renderer: THREE.WebGLRenderer; readonly scene: THREE.Scene; readonly camera: THREE.PerspectiveCamera;
  readonly game: GamePort; readonly uniforms: SharedUniforms; readonly test: boolean;
  quality: QualityConfig;
  readonly groups: { world: THREE.Group; buildings: THREE.Group; life: THREE.Group; fx: THREE.Group; overlay: THREE.Group };
  cameraState(): CameraState;
  visibleChunks(): readonly number[];               // chunk index = cy * 8 + cx, updated once per frame before layers update
  elevationAt(wx: number, wz: number): number;      // world Y of the ground
  accentColor(district: DistrictId | null): number; // resolved player accent (district accent or city accent), 0xRRGGBB
  rng(salt: string): Rng;                           // seeded cosmetic randomness
}
export interface FrameInfo { dtMs: number; alpha: number; timeSec: number; dayPhase01: number; night01: number }
export interface RenderLayer {
  init(): void | Promise<void>;
  rebuild(): void;
  onEvent(ev: SimEvent): void;
  update(frame: FrameInfo): void;
  setQuality(q: QualityConfig): void;
  dispose(): void;
}
export interface BuildingsLayer extends RenderLayer {
  thumbnail(req: { building?: BuildingId; landmark?: LandmarkId; level?: number; size: number }): Promise<string>;
  readonly ghost: {
    begin(spec: { building: BuildingId; level: number }): void;
    set(x: number, y: number, rot: Rot, valid: boolean, cells: PlacementCheck['cells']): void;
    end(): void;
  };
  setSelection(target: PickResult | null): void;
}
export function createBuildingsLayer(rc: RenderContext): BuildingsLayer;   // src/render/buildings/index.ts
export function createLifeLayer(rc: RenderContext): RenderLayer;           // src/render/life/index.ts

// uniforms.ts — one shared object; every world material references these by identity
export interface SharedUniforms {
  uTime: { value: number };                         // seconds
  uNight: { value: number };                        // 0 day .. 1 night
  uSunDir: { value: THREE.Vector3 }; uSunColor: { value: THREE.Color };
  uSkyColor: { value: THREE.Color }; uGroundColor: { value: THREE.Color };   // hemisphere light
  uFogColor: { value: THREE.Color }; uFogParams: { value: THREE.Vector4 };   // x falloff, y min, z max, w distance haze
  uDesat: { value: number }; uPressure: { value: number };                   // Dämmer presses in at night / in a deficit
  uExposure: { value: number }; uEmissiveBoost: { value: number };
  uLightTex: { value: THREE.DataTexture };          // 128², RGBA8, linear filter: R light (0..1 = level / 3, eased), G explored (eased), B network depth / 32, A reveal pulse
  uCellTex: { value: THREE.DataTexture };           // 128², RGBA8, nearest: R terrain, G top height / 16, B emissive spill, A flags (1 street, 2 blass, 4 rubble, 8 water edge)
  uInvMap: { value: THREE.Vector2 };                // 1 / 128
  uCamPos: { value: THREE.Vector3 };
  uAccent: { value: THREE.Color };                  // city accent light colour
  uDaemmer: { value: number };                      // 1 normal, 0 when an ending removed the Dämmer
}

// glsl.ts — exports GLSL_COMMON_VERT and GLSL_COMMON_FRAG (uniform declarations + functions). Function signatures are frozen:
//   vec4  al_lightField(vec2 worldXZ);                       // samples uLightTex
//   vec3  al_shade(vec3 albedo, vec3 normal, vec3 worldPos, vec4 lf);   // hemisphere + sun + warm local light from the field
//   vec3  al_emissive(vec3 color, float strength, vec4 lf);  // emissive that only wakes up where the network reaches
//   vec3  al_daemmer(vec3 color, vec3 worldPos, vec4 lf);    // desaturation + ground-hugging fog + distance haze
//   vec3  al_output(vec3 linearColor, vec2 fragCoord);       // exposure, tonemap, sRGB, dither
//   float al_hash(vec2 p);                                   // stable integer hash
// palette.ts — colour tokens of section 15.3 as numbers, plus world albedo constants.
```

Render order (`renderOrder`): sky −100 · ground 0 · water 5 · buildings 10 · ruins 11 · megastructures 12 · agents 20 · fog sheets 30–32 · beams 40 · glow sprites 41 · particles 42 · ghost and overlays 50.

Draw-call budget by owner (asserted against `maxDrawCalls` of the preset at medium; scale proportionally):

| Owner | Content | Budget (medium) |
|---|---|---|
| render-world | sky 1, ground 1, water 1, fog sheets 2, overlays ≤ 2, post 0 (high: +5) | ≤ 8 |
| render-buildings | ≤ 2 meshes per visible chunk (buildings, ruins+props), skyline/backdrop ≤ 4, megastructures ≤ 6, greenery ≤ 2, own glow batch 1, ghost ≤ 2 | ≤ 80 |
| life-fx | citizens 1, drones 1, trains 1, convoy/boats 1, beams 1, particles ≤ 2, pickups/Schemen ≤ 2, fireflies 1 | ≤ 12 |

### 14.3 `render-world`

- **Facade** `createRenderer`: creates the context, both data textures, the layers (`createBuildingsLayer`, `createLifeLayer`), handles resize, quality presets, dynamic resolution (frame-time EMA > 18.5 ms for 2 s → scale −0.1; < 13 ms for 5 s → +0.1), context loss/restore (`rebuild()` on all layers), `stats()`, `thumbnail` (delegates), photo capture, cinematics (camera paths + lighting overrides; the prologue is: black → spark → beacon ignites → camera pulls back while the first field expands).
- **Light-field texture**: follows `derived.light` (`version`); displayed light eases toward the sim value with a per-cell delay proportional to the distance from `light/changed.from` (wavefront ≈ 12 cells/s); channel A carries the ring pulse.
- **Cell texture**: terrain from `derived.world`, top heights from content (`BuildingDef.visual.height`, `RuinSite.height`, `LandmarkDef.height`), flags from state.
- **Lighting rig**: keyframed curves over the day for all shared uniforms; `uPressure` rises at night, during floods and energy shortage; epilogue visuals from `EndingDef.epilogue` (`sky: 'gold'` has no night, `'stars'` shows the full star field; stars are also visible after feature `stars` is unlocked).
- **Ground** as one quad: terrain colours from a canvas-generated array texture, curbs and road markings, warm light pool, building light spill, heightfield soft shadows (4–8 taps along the sun direction), build-mode grid, range ring, selection decal, overlay modes (`licht` shows the four light levels as contour bands, `druck` the pressure, `zuversicht` housing comfort from `derived.aura`, `energie` source modes).
- **Water** plane (harbour) with sky gradient and smeared city-light reflections. **Sky**: one full-screen triangle (gradient, stars, moon, the Kranz as a faint dashed ring, the Dämmer ceiling).
- **Dämmer**: 1–3 horizontal noise sheets whose opacity follows the warped light field; index buffers only cover chunks that still contain unlit cells.
- **Camera rig**: target/yaw/distance with a critically damped spring, pitch coupled to zoom (30°–68°), distance 12–140, clamped to the open districts plus a margin. **Gestures** (pointer events on the canvas, `touch-action: none`): one finger pans (grabbed ground point stays under the finger, inertia), pinch zooms about the midpoint, twist rotates after an 8° dead zone, tap < 250 ms and < 10 px picks, long-press 450 ms, double-tap zooms in; mouse: left-drag pan, right/middle-drag rotate, wheel zooms to cursor, Q/E rotate, WASD pan. The gesture recogniser is a pure state machine (`src/render/world/gestures.ts`, unit-tested without DOM).
- **Picking** is analytic (ray → ground cell → DDA through per-cell heights), a pure function with unit tests; pickups and Quellen are tested first with a screen-space radius of 28 px.
- **Placement input**: while `placement.begin` is active, dragging on the ghost moves it, tapping elsewhere moves it there, dragging elsewhere pans; the port reports the cell through `onChange`; the UI validates with `q.city.canPlace` and calls `setValidity`; the facade forwards to `buildings.ghost.set`.
- **Post** (high only): half-resolution bloom from an emissive mask in the alpha channel, vignette.

### 14.4 `render-buildings`

- **Procedural kit** (`procgen/`, pure TypeScript, node-testable): `compile(blueprint, level, variantSeed, lod): MeshTemplate` produces typed arrays (position, normal + material slot, window-space UV, per-vertex data, bounds, glow points). About 35 operations: primitives (box, prism, cylinder, dome, wedge, tube), modifiers (stack, ring, mirror, grid, scatter), kit parts (roofs, crowns, tanks, vents, dishes, antennas, cranes, pipe runs, chimneys, balconies, fins, columns, arcades, light strips, lenses, signs, planters, trees), ruin modifiers (shear, lean, gap, rubble, overgrowth).
- **Blueprints** (`blueprints/`): one for every `BuildingId` × level, every `LandmarkId` (ruin + 3 restoration stages; the final stage differs by purpose in at least an accent element), every chapter megaproject × stage (the megastructures: Molenfeuer lighthouse, Sternwarte dome, Schleife viaduct + stations, Wabe honeycomb megastructure, Halle der Bleibenden, Anker terminal with tether), Wunder × 5 stages, and every ruin archetype. A test asserts completeness against `BUILDING_IDS`, `LANDMARK_IDS`, `MEGAPROJECT_IDS` and `content.ruinArchetypes`.
- **Distinctness rules**: a massing language per `VisualFamily`; one hero part unique to each building type; level rule L1 base volume, L2 more mass and equipment, L3 crown + accent light signature + one animated element; footprints and heights must match `BuildingDef.size` and `visual.height` (± 15 %). Vertex budgets: L1 ≤ 500, L2 ≤ 800, L3 ≤ 1 200, landmarks and megastructure stages ≤ 3 500, ruins ≤ 160. A test rasterises silhouettes from two azimuths at 32×32 and fails if two (type, level) entries with the same footprint exceed IoU 0.8.
- **Chunk batcher**: merges templates with baked transforms into one geometry per chunk and kind; per-object dynamics (power/light state, construction clip height, accent palette row, selection pulse) come from a small state texture read in the vertex shader, so recolouring and transitions never rebuild geometry. LOD1 skips detail parts; unexplored chunks show only a skyline mesh (one box per ruin).
- **Windows** are procedural in the fragment shader (8 styles); the lit fraction depends on light level at the building, occupancy and time of day; 70 % amber, 20 % warm white, 10 % cyan.
- **Transitions**: construction and restoration rise along a clip plane with a cyan build line and scaffold; salvage dissolves top-down; upgrades swap under the clip plane. Street props (lamps, signs, wrecked pods) wake up from the light field alone.
- **Greenery**: instanced plants and moss tint whose density follows `gruen` aura, lit duration and `blass` cells (Blassland stays bare and pale). Unused lit lots green over in stages over about five game-days. This growth is purely cosmetic and render-side (not saved): it advances while a cell is lit, and after a load every lit, explored lot starts at 60 % so a returning player never sees a bare city.
- **Echo hints**: a ruin with an uncollected echo pickup on its cells shows one blinking cyan window. **Garten der Namen**: one light stele per collected Echo.
- **Thumbnails**: rendered from the same blueprints into an offscreen target, cached per (id, level, accent).

### 14.5 `life-fx-audio` (render part, `src/render/life`)

Agents are cosmetic, exist only in lit cells, and are fully derived from state (no sim involvement):
- **Citizens**: instanced capsules with a lantern dot, count ∝ residents (capped by quality), walking along a street graph built from `derived.world.terrain`; destinations weighted by time of day (homes at night, work by day, Laternenplatz/Marktplatz in the evening); beyond a small on-screen size they become a warm glow point, so streets twinkle at any zoom.
- **Drones** between depots/Drohnenhubs, construction sites and Bergungshöfe; **expedition convoy** leaving and returning through the district edge on `expedition/launched` / `expedition/returned`; **maglev trains** on `derived.world.maglev` once `mp_schleife` stages complete; **boats** at Hausboote; **fireflies** in green lit cells after chapter 5; a **fox** after flag `fuchs` is set.
- **FX**: beacon beams and the rotating Leuchtfeuer sweep, Altfeuer ignition, reveal ring pulses and shimmer on `light/changed`, construction sparks, salvage dust, Saumlichter and Treibgut pickups, **Schemen** (pale silhouettes at the Saum at dusk and dawn, always facing the lit windows), Dämmerquellen (dark vortices; sealed ones become light wells), Dämmerflut (rolling fog front particles), Zehrlampen (cold white, no warmth), ending set pieces (Abend: every collected Echo walks the streets as light for one night).

---

## 15. UI

### 15.1 Kit (`src/ui/kit`, first version by foundation, then owned by `ui-hud-build`; exported names frozen)

```ts
// dom.ts
export type Child = Node | string | number | null | undefined | false | Child[];
export function h<K extends keyof HTMLElementTagNameMap>(spec: K | `${K}.${string}`, props?: Record<string, unknown> | null, ...children: Child[]): HTMLElementTagNameMap[K];
//   h('button.k-btn.k-btn--primary', { onclick, 'data-anchor': 'placement.confirm' }, 'Bauen')
export class Scope {
  bind<T>(select: () => T, apply: (v: T) => void, equal?: (a: T, b: T) => boolean): void;   // re-evaluated at ≤ 10 Hz while the scope is active
  on<E extends { type: string }, K extends E['type']>(bus: EventBus<E>, type: K, fn: (ev: Extract<E, { type: K }>) => void): void;
  listen(el: EventTarget, type: string, fn: (ev: Event) => void, opts?: AddEventListenerOptions): void;
  add(dispose: () => void): void;
  child(): Scope;
  refresh(): void;                                  // run all bindings now
  dispose(): void;
}
export function keyedList<T>(parent: HTMLElement, scope: Scope, items: () => readonly T[], key: (t: T) => string | number, render: (t: T, s: Scope) => HTMLElement): void;
export function onTap(el: HTMLElement, fn: (ev: PointerEvent) => void, opts?: { sfx?: SfxId | null; haptic?: boolean }): void;   // 48 px targets, no 300 ms delay, plays ui.tap by default

// components.ts — every function returns an HTMLElement; dynamic values are functions bound through the scope
export function Button(s: Scope, o: { label?: string | (() => string); icon?: string; kind?: 'primary' | 'ghost' | 'danger'; disabled?: () => boolean; anchor?: UiAnchorId; onTap: () => void }): HTMLButtonElement;
export function Icon(id: string, size?: number): HTMLElement;                 // inline SVG from the icon registry
export function registerIcons(icons: Record<string, string>): void;          // id -> SVG inner markup on a 24 px grid, 1.75 px stroke
export function ResIcon(id: ResourceId): HTMLElement;                         // icon id 'res.<id>'
export function CostRow(s: Scope, bundle: () => Bundle, opts?: { showMissing?: boolean }): HTMLElement;   // red where not affordable
export function Chip(s: Scope, o: { icon?: string; text: () => string; tone?: () => 'normal' | 'good' | 'warn' | 'bad'; onTap?: () => void }): HTMLElement;
export function Meter(s: Scope, o: { value: () => number; max?: () => number; tone?: () => 'amber' | 'cyan' | 'violet' | 'danger' }): HTMLElement;
export function Tabs(s: Scope, o: { tabs: { id: string; label: string; icon?: string }[]; active: () => string; onSelect: (id: string) => void }): HTMLElement;
export function Sheet(o: { title?: string; detent?: 'peek' | 'half' | 'full'; onClose?: () => void }, body: HTMLElement): HTMLElement;
export function Modal(o: { title?: string; dismissable?: boolean; onClose?: () => void }, body: HTMLElement, actions?: HTMLElement[]): HTMLElement;
export function Stepper(s: Scope, o: { value: () => number; min: number; max: () => number; onChange: (v: number) => void }): HTMLElement;
export function Slider(s: Scope, o: { value: () => number; min: number; max: number; step?: number; onChange: (v: number) => void }): HTMLElement;
export function Toggle(s: Scope, o: { value: () => boolean; onChange: (v: boolean) => void; label: string }): HTMLElement;
export function Typewriter(s: Scope, text: string, opts?: { cps?: number; onDone?: () => void; blip?: boolean }): HTMLElement;   // tap completes
export function PanZoomSurface(s: Scope, content: HTMLElement, opts: { width: number; height: number; minScale?: number; maxScale?: number }): HTMLElement;
export function WorldLabel(s: Scope, o: { world: () => { x: number; y: number; z: number } | null; el: HTMLElement }): void;   // pooled, transform-only, max 24 visible
export function Portrait(id: SpeakerId, size: number): HTMLElement;          // generated SVG portrait (implemented by ui-screens via registerPortraits)
export function registerPortraits(fn: (id: SpeakerId, size: number) => HTMLElement): void;
// api.ts — UiPort, ScreenDef, UiDeps (section 13.5); tokens.css — CSS custom properties of 15.3
```

### 15.2 Layout rules

- Layers: canvas → world labels → HUD → sheets → full screens → modals → toasts → coach marks.
- **Portrait:** resource chips at the top; bottom navigation with five destinations (Bauen, Expeditionen, Forschung, Stadt, Wachbuch); bottom sheets so the city stays visible; primary actions in the lower 40 %.
- **Landscape:** navigation rail on the left inside the cut-out inset, side sheets on the right (320–360 px).
- Safe areas via `--sa-top/right/bottom/left: env(safe-area-inset-*, 0px)`; touch targets ≥ 48 px with ≥ 8 px gaps; left-handed option mirrors rail and sheets.
- WebView performance: no `backdrop-filter` over the canvas; animate only `transform` and `opacity`; text updates ≤ 10 Hz with tabular numerals; `contain: layout paint` on panels; full-screen screens call `render.setPaused(true)`.
- Accessibility settings: text scale 90–130 % (`--text-scale`), reduced motion (cross-fades, camera cuts), high contrast; state is never conveyed by colour alone (icon or shape as well).
- At most three alerts are visible at once; one aggregated alert per problem class.

### 15.3 Visual tokens (`tokens.css` and `render/shared/palette.ts` use the same values)

| Token | Hex | Use |
|---|---|---|
| ink-950 / 900 / 800 / 700 / 600 / 500 | `#05070D` `#080C16` `#0C1322` `#121C30` `#1A2740` `#26375A` | void, app background, panel, raised, controls, borders |
| indigo-400 | `#3A4E7E` | night horizon |
| teal-600 / 500 / 300 | `#145A63` `#1E7C86` `#63B7BC` | moonlit structure, info |
| mist-400 / 300 / 100, paper | `#7F93AB` `#9FB2C8` `#D5DFEA` `#EEF3F8` | tertiary, secondary, primary text |
| amber-300 / 400 / 500 / 600, ember | `#FFD58A` `#FFC266` `#FFB347` `#F0932B` `#FF7A3D` | Leuchtfeuer, primary actions; ember = caution |
| cyan-200 / 400 / 500 / 700 | `#B5F5F7` `#45E0E8` `#1FC8D6` `#0E7C8C` | Echo, Kandela, technology, links |
| daemmer-900 / 700 / 500 / 300 / 100 | `#120F26` `#2A2448` `#4B4273` `#8A7DB8` `#C9C0E6` | the Dämmer, night to day |
| ok / danger | `#78D98B` `#FF5468` | always paired with an icon or shape |

Text on panel `#0C1322` must keep contrast ≥ 4.5 (unit test over the token pairs used for text). Typography uses system fonts only: UI `system-ui, Roboto, "Noto Sans", sans-serif`; Kandela `ui-monospace, "Roboto Mono", monospace` in cyan; human Echos `"Noto Serif", serif` italic; scale 12/14/16/18/22/28/40 px. Logo and chapter titles use a monoline "Leuchtschrift" drawn as SVG polylines that ignite via `stroke-dashoffset` (owned by ui-screens). Panels have one chamfered corner and an amber 2 px "filament" on active elements. Things ignite rather than slide: press 90 ms, panel 180 ms, screen 320 ms.

Player accent colours (`content.accents`, also the beacon tint): Bernstein `#FFB347`, Glut `#FF7A3D`, Koralle `#FF6B8B`, Violett `#9B8CFF`, Eisblau `#6FB8FF`, Zyan `#3DE8F0`, Mint `#6DF2B0`, Weißgold `#FFE9C4`, plus story colours unlocked through the codex category `lichtfarben`.

### 15.4 `ui-hud-build`

HUD (resource chips with cap bar and net rate, energy/battery arc with night forecast, residents and Zuversicht, day dial, Funken, rank, chapter goal pill, alert stack, overlay toggle, navigation), build menu (category tabs, cards with real thumbnails, cost, lock reason), placement flow (ghost, confirm/rotate/cancel anchored near the ghost, light-range ring and "newly lit" count for light sources, repeat-place), inspector for every `PickResult` kind (building: status, factors, in/out, workers, specialist slot, upgrade/convert/move/demolish/pause/Schub/rush, accent and variant; ruin: note text, Bergen with yield; landmark: stages, the two purposes with exact numbers; megaproject: stages, deliver, pin; Dämmerquelle; pickup collects directly), district panel (Prägung, accent), resource detail (sources, sinks, ETA, "Merken"), energy panel (forecast, night mode, Lichtpuls), goals panel (chapter gates with "Zeig mir"), Kandela dialogue bubble and modal dialogue with choices, tutorial coach marks (spotlight on `UiAnchorId` or a world cell), toasts for events, Gerüchte barks, automatic opening of chapter/offline/assembly screens.

### 15.5 `ui-screens`

Title and new game (title choice Lichtwart/Lichtwartin, difficulty, continue), expedition map (SVG node graph over a canvas map drawn from the world, fog of war, active expeditions, endless rings), team builder (leader, crew stepper, supply level, forecast), event dialog (generated illustration, typewriter text, options with check hints and costs, outcome with reward chips), research tree (pan/zoom, six branches, queue), Wachbuch (Echos by thread with reader, Stimmen, Orte, Fundstücke, Sternbilder with naming, Chronik, Erfolge), specialists (generated portraits, skills, Fährte, assignment), Stadt (Zuversicht breakdown, Erlasse and Bräuche, Prägungen overview, rank and Leuchtkraft), trade, settings (graphics, audio, controls, accessibility, save export/import/reset, credits), chapter intro/outro cards, offline summary ("Während du fort warst …") with Rücklage collection, Versammlung and ending sequence, legacy / Neue Wache, photo mode (UI hidden, time-of-day preview, PNG export via `render.capturePhoto` and `platform.share`). Generated 2D art: event illustrations (seeded Canvas2D vignettes per `IllustrationId`), speaker portraits (layered SVG), the expedition map background.

---

## 16. Audio (`src/audio`, part of `life-fx-audio`)

- Graph: music, sfx and ui buses → master → compressor; reverb send through a `ConvolverNode` with a generated noise impulse (2.8 s). No AudioWorklet, no samples.
- `composer.ts` is pure and deterministic: `(seed, timeSec, tier, night01, context) → NoteEvent[]`; the backend schedules with a 120 ms look-ahead. D Dorian at night, weight shifting to the relative major by day.
- Layers by city tier (from residents): 0 wind bed, D2 drone, beacon heartbeat bell · 1 four-voice pad over a slow chord chain · 2 pentatonic plucks with delay, density ∝ residents · 3 soft pulse, sub line, maglev passes.
- Modulation from `frame()`: night lowers cut-offs and raises reverb; looking at unlit Dämmer low-passes the music and adds a quiet beating cluster; an energy shortage detunes the pads; greenery adds bird-like chirps by day and crickets at night.
- Stingers: a four-note Afterlight motif for Echos (variation per thread); Kandela "speaks" in scale-quantised blips (`ki.blip`); consecutive placements within 4 s climb the scale; flag `nocturne` (Odile's Fährte) adds a night-music layer whose colour depends on flag `nocturne_klang` (1 frog, 2 tide, 3 wind).
- All `SfxId`s implemented as synth functions with pooled voices (24 voices on low, 48 otherwise). Unit tests render the composer output and every sfx through `OfflineAudioContext`-free pure paths (note lists, envelopes), so they run in node.

---

## 17. Saving and offline progress

### 17.1 Save format (`src/sim/save`)

```ts
export interface SaveEnvelope { app: 'afterlight'; v: number; build: string; savedAtMs: number; crc: string; state: GameState }
export function serialize(sim: Sim, nowMs: number): string;
export function parseSave(text: string): { ok: true; env: SaveEnvelope } | { ok: false; error: 'parse' | 'crc' | 'newer' | 'app' };
export function migrate(env: SaveEnvelope): SaveEnvelope;            // stepwise MIGRATIONS[v](state) up to SAVE_VERSION
export function sanitize(state: GameState, content: ContentDB): GameState;   // drop unknown ids (refund buildings), clamp numbers, fill new fields with defaults
```

- Keys: `afterlight/save/0` (current), `afterlight/save/0.bak` (previous good), `afterlight/save/bookmark` (before the final decision), `afterlight/settings`, `afterlight/legacy` (carry-over across runs). On Android every write is mirrored to `@capacitor/preferences`; on load the newer valid copy wins.
- Load pipeline: parse → crc (on mismatch fall back to `.bak`) → `migrate` → `sanitize` → `createSim({ load })` → every system's `rebuild`. A save from a newer `v` is refused and left untouched.
- Every change to `GameState` after release bumps `SAVE_VERSION` and adds a migration plus a fixture under `tests/integration/saves/`. Size budget: < 300 KB for a late-game state (test).
- Export/import as text (base64 of the envelope) is in Settings from the first playable build; it is the only protection against uninstalling. `appId` (`app.afterlight.game`), `androidScheme` and hostname never change after the first APK is shared.

### 17.2 Offline model ("Nachtwache")

Offline time is **not** simulated tick by tick (design decision: no compulsion loop, nothing bad can happen while away).

`sim.applyOffline(elapsedMs)`:
1. If `elapsedMs ≤ OFFLINE_FULL_SIM_MAX_MS`: `advance(elapsedMs / TICK_MS)` and return `{ simulated: true }`.
2. Otherwise let `T = min(elapsed ticks, OFFLINE_TIMER_CAP_TICKS)`. The kernel adds `T` to `state.time.tick` (so every absolute timer — construction, upgrades, landmark stages, expedition travel, statuses, trade day — comes due), then calls every system's `offline(ctx, { ticks: T, elapsedMs })`:
   - **economy**: Rücklage `+= max(0, net rate) × min(elapsed, stat('offlineHours', balance.offline.hours)) × balance.offline.rate` for all goods and Wissen (net of consumption, at the rates on leaving); Zuzug at the same reduced rate. Stocks, Zuversicht and Funken stay frozen.
   - **light**: flood schedule shifted by `T` (never triggers offline); no Rückzug; if the game resumes at night with the battery below `minBatteryShare`, set it to that share (`nightBridged`).
   - **city**: timers that came due complete on the next tick; pickups do not expire offline.
   - **narrative**: expeditions travel; they wait at events unless autonomy resolves them.
3. Return an `OfflineSummary`; the host emits `app/offline` and the UI shows the summary with the Rücklage chest (`offline/collect`).

---

## 18. Performance budget

| Item | Budget |
|---|---|
| Frame rate | 60 fps on a mid-range Android phone at the medium preset; 30 fps option |
| Draw calls | ≤ 70 / 110 / 150 (low / medium / high), asserted in e2e on the late fixture, night, max zoom-out |
| Triangles | ≤ 100k / 220k / 400k |
| Shader programs / textures | ≤ 16 / ≤ 32 |
| Pixel ratio | capped 1.0 / 1.5 / 2.0, dynamic resolution below the cap |
| GPU memory | < 60 MB |
| JS per frame | render CPU ≤ 8 ms, sim ≤ 0.5 ms per tick (late game), UI ≤ 1 ms |
| Sim tick (node, late fixture) | `advance(2400)` (one game-day) < 250 ms |
| Bundle | ≤ 450 KB gzip JS total, three in its own chunk |
| Boot | first frame < 3 s on the test machine; shaders precompiled behind the boot screen |
| Save | < 300 KB, written in < 10 ms |

SwiftShader frame times say nothing about phones: CI asserts the proxies above; the in-game perf overlay (Settings → Grafik → Leistungsanzeige) shows fps, draw calls and resolution scale on the device.

---

## 19. Tests

- **Unit tests** (vitest, node environment, no DOM): `tests/<module-id>/**/*.test.ts`. Sim modules test against `tests/fixtures` (`makeTestContent()` — a small but complete `ContentDB`; `makeTestSim(opts)` — kernel with the real systems registry; `fastForward(sim, seconds)`), never against the real content, so they stay independent of the content modules.
- **Required per sim module:** every command's success path and each rejection reason; the invariants listed in section 12; determinism (same seed + same command list ⇒ same `sim.hash()`); save round trip of its own slices (`serialize → createSim({ load })` ⇒ same hash); line coverage of the module ≥ 80 %.
- **Content tests** (`tests/content/city.test.ts`, `tests/content/story.test.ts`): ids unique and complete against the unions; every reference resolves; every implied string key exists; research graph acyclic and every node reachable; every building unlockable; bootstrapping invariant (the first building of a chain never costs its own output or a later tier's good); no cost above 80 % of the storage cap achievable at its unlock chapter; every authored node reachable; critical path has no checks that can block (rewards never in `fail`); every chapter's gates satisfiable; text budgets (event intro ≤ 450 characters, option label ≤ 40, outcome ≤ 320).
- **Render/UI unit tests**: blueprint completeness, vertex budgets, silhouette IoU; gesture recogniser; picker math; composer; token contrast; `t()` coverage of UI keys.
- **Integration** (`tests/integration`, app-integration): a greedy balance bot plays the authored arc with the real content in fast-forward and must reach every chapter gate without soft-lock and within 0.5–1.6× of the target active time; reference-city fixtures per chapter (net Nahrung/Wasser ≥ 0, jobs 85–100 % of workforce, night coverage); save fixtures and migrations; architecture/import test.
- **E2E** (`tests/e2e/*.cjs`, Playwright against `vite preview`, test mode): boot without `pageerror`, `console.error` or shader error; core loop through real input (place a Lichtmast → lit-cell count rises; clear rubble → Schrott rises); camera gestures (wheel, drag, CDP pinch and twist); layout at 412×915, 915×412, 360×640 and text scale 130 % (no overflow, targets ≥ 48 px, no overlapping interactive boxes); expedition event flow; reload gives an equal state hash; a two-hour gap produces an offline summary; draw-call/triangle budgets; context loss and restore; 200 place/remove cycles return `renderer.info.memory` to baseline. Frames are stepped explicitly through the test hook, never by waiting on fps.
- **Screenshots** (`npm run shots`): about ten pinned views (prologue, first night, mid city day/night, each district, late city night) written as PNG for review. Semantic checks protect the core promise: mean luminance of unlit areas below a bound, lit areas above it, amber hue near the beacon. Every render and UI module must look at its own screenshots before declaring done.

Definition of done for every module: `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` pass; no file outside the owned paths changed; no `TODO` placeholders in shipped behaviour; German text complete for everything the module shows.

---

## 20. Android, PWA, CI

- `capacitor.config.ts`: `appId: 'app.afterlight.game'`, `appName: 'AFTERLIGHT'`, `webDir: 'dist'`, `android.backgroundColor: '#080C16'`, SystemBars hidden with CSS inset handling (immersive mode without custom Java).
- The Android template diff stays minimal: app id and name, a vector adaptive icon, legacy mipmap PNGs generated by `scripts/gen-icons.mjs` (also emits PWA icons), splash replaced by a theme background colour, orientation unlocked, `android:allowBackup="true"`. `android/app/src/main/assets/public` is not committed; CI runs `npm run build && npx cap sync android` before Gradle. `gradlew` keeps its exec bit.
- A fixed **debug keystore** is committed at `android/afterlight-debug.keystore` (debug-only, not a secret) and wired into the debug signing config, so that every CI build can be installed over the previous one without wiping the save.
- `.github/workflows/android.yml`: on push to `main` and `claude/**` and on manual dispatch — checkout, Node 22, Temurin 21, `npm ci`, typecheck, test, build, `npx cap sync android`, `./gradlew assembleDebug`, upload `app-debug.apk` as an artifact; on tags attach it to a GitHub Release.
- `.github/workflows/ci.yml`: typecheck, lint, vitest, build, bundle-size check, e2e (CI installs Playwright ad hoc), upload screenshots.
- PWA: `public/manifest.webmanifest`, a small hand-written service worker with a precache list generated at build time; it is registered only when not running natively.

---

## 21. Module acceptance summary

| Module | Done when |
|---|---|
| `sim-city` | World generation meets all invariants for 50 seeds; all city commands and queries implemented and tested; megaprojects, landmarks, ruins, rubble, pickups and fixed buildings work against the fixture content; determinism and save round trip pass. |
| `sim-light` | Field, network, energy, Rückzug, night modes, forecast, Quellen, Flut, Lichtpuls and Zehrlampe implemented; the worked examples of the design document are tests; no fail state is reachable (the Leuchtfeuer always lights its radius). |
| `sim-economy` | Production chains, storage, workforce, auras, Zuversicht (with breakdown), Zuzug, research, trade, edicts, Funken, rank, achievements, soft-lock guard and Rücklage implemented and tested. |
| `sim-narrative` | Expeditions playable end to end (launch → events → return → claim, forays, autonomy, endless rings), specialists, story director, echos, tutorial, Versammlung, four endings with epilogues, legacy carry-over; outcomes are reload-stable. |
| `content-city` | All city data of the design document entered, all strings present, content tests green. |
| `content-story` | Full authored arc as data: 8 chapters, 48 nodes, 40 events, 62 Echos, 8 specialists, dialogues, endings, grammar tables; all strings present in the voice of the design document; content tests green. |
| `render-world` | Boots to a lit city in the fog at 60 fps budget proxies; day/night, reveal wave, overlays, camera and gestures, picking, placement input, quality presets, context restore, cinematics; screenshots match the style guide. |
| `render-buildings` | Every building/level, landmark, megastructure and ruin has a distinct blueprint within budgets; chunk batching, transitions, windows, greenery, ghost, selection and thumbnails work; completeness and silhouette tests green. |
| `life-fx-audio` | The city visibly lives (citizens, drones, trains, convoy), all listed FX exist, budgets hold; adaptive music and all `SfxId`s implemented; audio unlock/suspend/resume work. |
| `ui-hud-build` | The whole build loop is playable by touch in portrait and landscape; inspector covers every pick kind; goals, dialogue, tutorial and alerts work; layout tests green. |
| `ui-screens` | Every listed screen implemented and reachable; expedition and event flow, research, Wachbuch, Stadt, settings with save export/import, endings and legacy work in both orientations. |
| `app-integration` | All contract gaps resolved; balance bot finishes the arc; e2e and screenshot runs green; `npx cap sync android` succeeds; CI workflows valid; README explains how to play, test and get the APK. |
