# Contract gaps — sim-economy

One line per gap (format: `docs/contract-gaps/README.md`).

- src/sim/economy/index.ts:153 — ARCHITECTURE 5.3 names no collector for `balance.baseMods` — sim-economy contributes them in `collectModifiers` (together with difficulty, research, edict, rank, building and Schub modifiers).
- src/sim/economy/people.ts:133 — the `residents` effect (core/types.ts:51) carries no `PoolKind` for the part of a group that has to wait — sources starting with `exp`/`node`/`event`/`ev<n>` count as Gefundene, all others as Lichtsucher; the waiting numbers per kind live in `state.ext.economy` (`wait.<kind>`).
- src/sim/economy/index.ts:122 — `balance.zuversicht.floodHeld`/`floodLost` have no named owner — sim-economy applies them on `flood/ended` as a temporary Zuversicht entry `flut` for one game-day (shown under `z.ereignisse`).
- src/sim/economy/rt.ts:18 — the module brief speaks of five HUD chips, ARCHITECTURE 22.3 and core/queries.ts:70 of at most three resources — `hudResources()` returns at most three (pinned first, then what the active megaproject lacks most by SE, then the basics).
- src/sim/economy/people.ts:133 — `zuversicht().target` is not specified as clamped or unclamped — the target is the exact sum of the parts (so the breakdown always adds up); only the value itself is clamped to 0..100.
- src/sim/economy/progress.ts:191 — `rank().parts` needs two keys that `balance.rank.lk` does not have: `dekor` (decoration buildings) and `bonus` (the `leuchtkraft` stat) — returned with these keys; the UI needs strings `lk.dekor` and `lk.bonus`.
- src/sim/economy/queries.ts:144 — `wissenSources()` keys are not specified — the key is the BuildingId (label = building name) plus `handeln` for Wissen from actions (slow average); the UI needs a string for `handeln`.
- src/core/queries.ts:71 — `workforceImpact` does not say what `before`/`after` measure — staffing ratio employed/needed (0..1) of the running workplaces; `lost` = workers a building loses.
- src/core/queries.ts:63 — `research().progress` unit is not specified — absorbed Wissen of the active node (same unit as `cost`), 0 for every other node; research is not gated by tier, only by requirements, blueprint and chapter.
- src/sim/economy/rt.ts:10 — GAME_DESIGN gives the on-demand generator rule ("starts when the battery runs low") without a balance key — fixed share `ON_DEMAND_SHARE` = 30 % of the battery capacity; above it the generator idles with status `bereit` and burns nothing.
- src/sim/economy/structure.ts:309 — `balance.zuversicht.kantineFood` exists only in the real content, not in the test fixture — read with the default 0.2.
- src/sim/economy/trade.ts:1 — where goods go that a trade buys beyond the storage cap is not specified — they wait in the Ruecklage (same rule as `res/overflow`), so a trade never destroys value silently.
- src/sim/economy/structure.ts:199 — `derived.aura` is Int8 but `auraStrength` makes strengths fractional — a float field is kept inside the module for Zuversicht; the shared Int8 field holds the rounded value.
- src/sim/economy/progress.ts:51 — the anti-loop rule for Funken needs memory that the state has no field for — `state.ext.economy` keeps `fp.<type>.<x>.<y>` (highest level ever paid on that spot) next to `funken.paid`; other ext keys in use: `short.<res>`, `zMin`, `poolRot`, `in.<pool>`, `trickle`, `seen.<res>`, `wait.<kind>`.
- src/sim/kernel/index.ts:447 — after a load the modifier index is collected once before `edictSlots` is known, so edict modifiers are missing in the first pass — sim-economy re-invalidates once on `mods/changed` when the slot count differs from the collected one (same for building `mods`, tracked by a signature on building events).
