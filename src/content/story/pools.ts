// content-story data file (foundation stub: re-exports the placeholder data of ./_stub).
import type { PoolDef, PoolId } from '../../core';
import { stub } from './_stubData';

export const pools: Record<PoolId, PoolDef> = stub.pools;
