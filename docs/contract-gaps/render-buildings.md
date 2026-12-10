# Contract gaps: render-buildings

- src/core/state.ts:111 — `RuinState` has `timerEnd` but no start tick or total duration, and `CityQueries.timer(id)` only answers for buildings, so the progress of a running salvage cannot be read — the layer remembers the tick at which it first saw the timer and interpolates to `timerEnd` (after a load the sinking restarts from the top); marked `// CONTRACT-GAP` in src/render/buildings/index.ts.
- src/app/fixtures.ts:47 — the `late` fixture opens all districts but only builds around the Leuchtfeuer, so "screenshots of every district" cannot be taken from a fixture alone — the screenshots of this module were taken by driving `debug/*` and `build/*` commands through the test hook in the page (script kept out of the repo); no code depends on it.
