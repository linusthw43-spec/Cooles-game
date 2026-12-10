// Pools and draw calls of the life layer per quality preset (ARCHITECTURE 14.2 table, column life-fx: 8 / 12 / 16).
// Pure: index.ts builds exactly these meshes, so the plan is the layer's draw-call ceiling.
import type { QualityConfig } from '../shared';

/** Instanced agent meshes (one draw call each when non-empty). */
export type AgentMeshId = 'citizens' | 'drones' | 'trains' | 'convoy' | 'props';
export const AGENT_MESHES: readonly AgentMeshId[] = ['citizens', 'drones', 'trains', 'convoy', 'props'];
/** Logical sprite channels; the plan maps them onto 2 (low) to 7 (high) sprite meshes. */
export type SpriteChannel = 'sparks' | 'atmos' | 'pickups' | 'schemen' | 'fireflies' | 'rings' | 'ending';
export const SPRITE_CHANNELS: readonly SpriteChannel[] = ['sparks', 'atmos', 'pickups', 'schemen', 'fireflies', 'rings', 'ending'];

export interface SpriteMeshPlan { channels: SpriteChannel[]; cap: number }
export interface LifePlan {
  agents: Record<AgentMeshId, number>;               // instance capacity per agent mesh
  sprites: SpriteMeshPlan[];
  channelCap: Record<SpriteChannel, number>;         // 0 = channel off on this preset
  beams: number;
  drawCallCeiling: number;                           // the column of 14.2
}

/** The life-fx column of the draw-call table. */
export const LIFE_DRAW_CALLS: Record<QualityConfig['preset'], number> = { low: 8, medium: 12, high: 16 };

export function lifePlan(q: QualityConfig): LifePlan {
  const preset = q.preset;
  const particles = q.particles;
  const glow = q.glowSprites;
  const channelCap: Record<SpriteChannel, number> = {
    sparks: preset === 'low' ? Math.round(particles * 0.7) : Math.round(particles * 0.6),
    atmos: preset === 'low' ? particles - Math.round(particles * 0.7) : particles - Math.round(particles * 0.6),
    pickups: 96,
    schemen: preset === 'low' ? 32 : preset === 'medium' ? 64 : 96,
    fireflies: preset === 'low' ? 0 : preset === 'medium' ? 120 : 240,
    rings: 48,
    ending: Math.round(glow * 0.25),
  };
  // low: particles 1, pickups + Schemen (+ rings and the ending set piece) 1 · medium: 2, 2, fireflies 1, set pieces 2 · high: set pieces 3
  const groups: SpriteChannel[][] = preset === 'low'
    ? [['sparks', 'atmos'], ['pickups', 'schemen', 'rings', 'ending']]
    : preset === 'medium'
      ? [['sparks'], ['atmos'], ['pickups'], ['schemen'], ['fireflies'], ['rings', 'ending']]
      : [['sparks'], ['atmos'], ['pickups'], ['schemen'], ['fireflies'], ['rings'], ['ending']];
  const sprites = groups.map((channels) => ({ channels, cap: channels.reduce((s, c) => s + channelCap[c], 0) }));
  return {
    agents: { citizens: q.citizens, drones: q.drones, trains: 36, convoy: 44, props: 48 },
    sprites,
    channelCap,
    beams: preset === 'low' ? 16 : 32,
    drawCallCeiling: LIFE_DRAW_CALLS[preset],
  };
}

/** Upper bound of the draw calls the plan can issue (every mesh non-empty). */
export function planDrawCalls(plan: LifePlan): number {
  return AGENT_MESHES.length + plan.sprites.length + 1;
}
