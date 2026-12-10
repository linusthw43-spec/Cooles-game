// content-story: resident pools (GAME_DESIGN 10.1). Sizes follow the reference city of 21.1 (12 / 40 / 110 / 240 / 420 / 750 / 1 100 / 1 400):
// every chapter gate is reachable without the Stille, who only move into a Wabensegment at Kerzenhöhe.
// Opened by: chapter starts and node rewards of this half (k0, all `gefundene`, glutleute, ring) and megaproject stages of content-city.
import type { PoolDef, PoolId, PoolKind } from '../../core';

const pool = (id: PoolId, kind: PoolKind, size: number, needs?: PoolDef['needs']): PoolDef => (needs ? { id, size, kind, needs } : { id, size, kind });

export const pools: Record<PoolId, PoolDef> = {
  pool_k0_lichtsucher: pool('pool_k0_lichtsucher', 'lichtsucher', 6),
  pool_k1_lichtsucher: pool('pool_k1_lichtsucher', 'lichtsucher', 16),
  pool_k1_gefundene: pool('pool_k1_gefundene', 'gefundene', 14),
  pool_k2_heimkehrer: pool('pool_k2_heimkehrer', 'heimkehrer', 40),
  pool_k2_gefundene: pool('pool_k2_gefundene', 'gefundene', 30),
  pool_k3_lichtsucher: pool('pool_k3_lichtsucher', 'lichtsucher', 60),
  pool_k3_gefundene: pool('pool_k3_gefundene', 'gefundene', 70),
  pool_k4_glutleute: pool('pool_k4_glutleute', 'glutleute', 110),
  pool_k4_gefundene: pool('pool_k4_gefundene', 'gefundene', 70),
  pool_k5_stille: pool('pool_k5_stille', 'stille', 150, { building: 'wabensegment', maxLight: 2 }),
  pool_k5_gefundene: pool('pool_k5_gefundene', 'gefundene', 180),
  pool_k6_heimkehrer: pool('pool_k6_heimkehrer', 'heimkehrer', 350),
  pool_k7_heimkehrer: pool('pool_k7_heimkehrer', 'heimkehrer', 300),
  pool_ring: pool('pool_ring', 'heimkehrer', 0),     // topped up by sim-narrative for every cleared ring
  pool_wunder: pool('pool_wunder', 'heimkehrer', 0), // topped up by Wunder stages 2 and 4
};
