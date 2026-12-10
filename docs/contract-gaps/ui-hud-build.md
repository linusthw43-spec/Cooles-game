# Contract gaps — ui-hud-build

One line per gap (format: `docs/contract-gaps/README.md`).

- src/core/queries.ts:70 — no query lists the resources the player knows (resource sheet, Lager list, Merken); `hudResources()` returns at most three — `knownResources()` mirrors the rule locally: tier-0 goods, anything in stock, produced or shown in the HUD, Wissen with research or stock, Funken with the feature (src/ui/hud/panels.ts:25)
- src/core/ports.ts:50 — `PlacementSpec.at` is optional and nothing says where a new placement starts; without it the ghost can start in the Daemmer — the HUD passes the nearest cell around the camera target that `q.city.canPlace` accepts (or rejects only for cost), within 12 rings (src/ui/hud/build.ts:323)
- src/core/commands.ts:14 — `build/rush` and `q.city.timer` take one numeric id although ruins and landmark stages have timers — the HUD follows the sim-city convention `-1 - ruinId` for ruin and landmark timers (src/ui/hud/shared.ts:107)
- src/core/ports.ts:17 — events of the opening host steps of a new, loaded or fixture city (district opened, arrivals, specialists) are not marked as replay, so the HUD would toast them and open the district panel at once — a 1.5 s settle window after `app/simReplaced` mutes toasts and the automatic district panel; chapter, dialogue and assembly screens still open (src/ui/hud/index.ts:54)
- docs/ARCHITECTURE.md (15.2) — the Lager chip belongs to the top row, but five chips plus the day arc do not fit 360 px at 130 % text — `.hud-chips` holds the (at most three) resource chips and the Funken chip, the day arc is the energy control, and Lager leads the second row next to the goal and people pills (src/ui/hud/top.ts:212)
- src/core/content.ts:340 — the name prompt (`prompt: 'name'`) needs suggestions but content has none — sixteen settlement names are authored as `hud.prompt.name.s.<n>` and picked deterministically from the seed (src/ui/hud/talk.ts:13)
