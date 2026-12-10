# Contract gaps — life-fx-audio

One line per gap (format: `docs/contract-gaps/README.md`).

- src/audio/mood.ts:23 — `AudioPort.frame` gets `litShareOnScreen`, but src/app/boot.ts always passes the constant 0.5 — the audio module samples the unlit share (and greenery) itself in a disc around `info.camera` whose radius follows the zoom, and ignores the field.
- src/audio/engine.ts:172 — `createAudio(opts: { test })` gets no quality preset, and audio may not read `navigator` (ARCHITECTURE 22) to guess the device — voice budget starts at 48 (music 26 / sfx 16 / ui 6) and drops to 24 (12 / 8 / 4) when the 40 ms scheduler is late three times within 10 s.
- src/render/life/index.ts:254 — GameState does not record the day on which the ending was chosen, so "the Echos walk the streets as light on the night of the ending" (14.6, ending `abend`) cannot be pinned to that night across reloads — the layer shows the light walk on the first night it sees the `abend` ending (the night of the choice in a running session, the first night after a reload otherwise).
