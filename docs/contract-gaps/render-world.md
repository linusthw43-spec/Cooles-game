# Contract gaps — render-world

One line per gap (format: `docs/contract-gaps/README.md`).

- src/render/world/index.ts:242 — `DistrictDef.palette.ground` has no defined relation to the terrain albedos of `PALETTE.ground` — used as a half-strength hue hint on top of the terrain albedo, never as the ground colour itself
- src/render/world/index.ts:556 — 14.2 asks for the fog sheet at half resolution on `low`; that needs a depth texture plus a composite pass, which costs more draw calls and a program than the budget of 6 allows — `low` draws a single full-resolution sheet with the cheapest shader path instead
- src/render/world/index.ts:574 — the host loop only knows `Settings.fps`; step 5 of the quality ladder (30 fps cap) has no channel to it — the renderer skips frames itself inside `frame()` and reports the effective cap in `RenderStats.fpsCap`
- src/render/world/parts.ts:273 — there is no shared contract for an emissive mask in the alpha channel across render-world/buildings/actors — bloom on `high` extracts by a luminance threshold that follows `night01` (0.8 by day, 0.6 at night)
- src/render/world/controls.ts:208 — megaproject and wonder sites have no pick index in the view — picked by footprint through `derived.world.sites`
- src/render/world/controls.ts:413 — gesture timing (tap, long press, double tap) is not specified against main-thread jank — the handlers use `event.timeStamp` instead of the arrival time
- src/render/world/controls.ts:551 — the 30 degree FOV of 14.3 is too narrow in portrait — it is applied across the shorter side (vertical FOV up to 50 degrees in portrait)
