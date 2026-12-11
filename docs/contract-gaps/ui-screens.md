# Contract gaps — ui-screens

One line per gap (format: `docs/contract-gaps/README.md`).

- src/ui/kit/components.ts:222 — `PanZoomSurface` cannot be centred on a point (focus a map node or research node) and its view cannot be read back — the screens use their own pan/zoom surface with the same gestures plus `focus(x, y, k)` (src/ui/screens/panzoom.ts:17)
- src/core/ports.ts:40 — `GamePort.importSave` returns `error?: string` without naming the codes — `parse`, `crc`, `newer`, `app`, `empty` get their own text, any other code a generic one (src/ui/screens/settings.ts:99)
- src/core/ports.ts:87 — `RenderPort.capturePhoto()` takes no framing or time of day, so photo mode has no Tageszeit slider — photo mode hides the HUD and shoots the current view (src/ui/screens/settings.ts:152)
- src/core/ports.ts (UiPort, 13.5) — the HUD navigation has no entry to `trade`, `photo`, `settings` or `legacy` — the Stadt header carries trade (once unlocked), photo and settings; legacy is reachable from the Stadt rank tab, the Wachbuch header after an ending and the ending card (src/ui/screens/stadt.ts:196)
- src/core/commands.ts (story/ending) — no event or host step opens the `ending` screen after `story/ending` — the assembly opens `ending` itself on success (src/ui/screens/story.ts:186)
- src/core/content.ts (BlueprintId) — content keeps no blueprint names — a blueprint is named after the research node that needs it, Zierpläne get a generic name (src/ui/screens/model.ts:155)
- src/core/content.ts (codex) — codex entries carry no »nameable« flag for constellations — every found constellation can be named via `story/constellation` (src/ui/screens/wachbuch.ts:161)
- src/core/ports.ts (UiPort.open) — `chapterComplete` and the next `chapter` open the `chapter` screen in the same burst and the second open replaces the first — the chapter screen queues cards (outro before intro) and shows them one after the other (src/ui/screens/story.ts:31)
- src/core/commands.ts (expedition/claim) — the claim returns no list of what it granted, and ring extras (Wunderteil, Fundstück, Sternbild, Alltags-Echo) and foray blueprints are rolled inside the sim — the report listens to the events of the claim dispatch (synchronous on `game.events`) and builds the unpacked chest from them, the stock gain and the silent haul effects (src/ui/screens/event.ts:143)
