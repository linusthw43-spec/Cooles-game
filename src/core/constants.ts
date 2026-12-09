// Core constants (ARCHITECTURE 4.1). Frozen contract.
export const TICK_MS = 250;                 // 4 Hz fixed timestep
export const TICKS_PER_SECOND = 4;
export const TICKS_PER_MINUTE = 240;        // all content rates are "per minute"; per tick = rate / 240
export const DAY_TICKS = 2400;              // one game-day = 10 real minutes; phases are functions of the DAY CLOCK (tick − clockOffset), section 7.4
export const PHASE_START = { tag: 0, daemmerung: 1320, nacht: 1440, morgengrauen: 2280 } as const;
export const MAP_W = 128, MAP_H = 128, CHUNK = 16;   // 8 x 8 chunks
export const SAVE_VERSION = 1;
export const OFFLINE_FULL_SIM_MAX_MS = 5 * 60_000;   // shorter absences are simulated tick by tick
export const OFFLINE_TIMER_CAP_TICKS = 16 * 60 * TICKS_PER_MINUTE;
export const OFFLINE_ELAPSED_MAX_MS = 7 * 24 * 3_600_000;   // the host clamps wall-clock gaps to 0..this (clock changes, negative gaps)
export const EPS = 1e-6;
