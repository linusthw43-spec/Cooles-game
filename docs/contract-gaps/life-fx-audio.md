# Contract gaps — life-fx-audio

One line per gap (format: `docs/contract-gaps/README.md`).

- src/audio/mood.ts:23 — `AudioPort.frame` gets `litShareOnScreen`, but src/app/boot.ts always passes the constant 0.5 — the audio module samples the unlit share (and greenery) itself in a disc around `info.camera` whose radius follows the zoom, and ignores the field.
- src/audio/engine.ts:176 — `createAudio(opts: { test })` gets no quality preset, and audio may not read `navigator` (ARCHITECTURE 22) to guess the device — voice budget starts at 48 (music 34 / sfx 11 / ui 3) and drops to 24 (17 / 5 / 2) when the 40 ms scheduler is late three times within 10 s.
- src/render/life/index.ts:266 — GameState does not record the day on which the ending was chosen; the night of the Abend Echo walk (14.6) is taken from the `ende_abend` entry of `story.chronik` (written by the ending's effects, kept in the save). If that entry has been trimmed from the chronicle, the ending lies far back and no walk is shown. A dedicated `story.endingDay` would make this independent of the chronicle content and its length cap.
