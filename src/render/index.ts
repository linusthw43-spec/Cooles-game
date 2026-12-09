// Render composition (ARCHITECTURE 14.2): the one file that imports several render layers.
import type { GamePort, RenderPort } from '../core/ports';
import { createBuildingsLayer } from './buildings';
import { createLifeLayer } from './life';
import { createRendererCore } from './world';

export function createRenderer(canvas: HTMLCanvasElement, game: GamePort, opts: { test: boolean; dpr?: number; timeOfDay?: number }): Promise<RenderPort> {
  return createRendererCore(canvas, game, opts, { buildings: createBuildingsLayer, life: createLifeLayer });
}
