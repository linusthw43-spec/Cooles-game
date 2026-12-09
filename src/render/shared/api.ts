// Render layer contracts (ARCHITECTURE 14.2). Exported names are frozen.
import type * as THREE from 'three';
import type { SharedUniforms } from './uniforms';
import type { BuildingId, DistrictId, LandmarkId } from '../../core/ids';
import type { Rot } from '../../core/types';
import type { Rng } from '../../core/rng';
import type { EdictLook, EndingDef } from '../../core/content';
import type { SimEvent } from '../../core/events';
import type { PlacementCheck } from '../../core/queries';
import type { CameraState, GamePort, PickResult } from '../../core/ports';
export interface QualityConfig {
  preset: 'low' | 'medium' | 'high';
  pixelRatioCap: number;            // 1.0 | 1.5 | 2.0
  minScale: number;                 // 0.6: dynamic resolution never goes below this share of the cap
  fogSheets: 1 | 2 | 3; shadowTaps: 0 | 4 | 8;
  lod0Radius: number;               // 2 | 3 | 4 chunks (Chebyshev) around the camera target
  lod0Distance: number;             // 50 | 70 | 90: beyond this camera distance everything is LOD1
  lod0MaxChunks: number;            // 16 | 28 | 40 chunks drawn at LOD0, nearest first
  meshesPerChunk: 1 | 2;            // low: buildings + ruins + props in ONE mesh per chunk; otherwise two
  citizens: number; drones: number; glowSprites: number; particles: number; bloom: boolean;   // 120/40/400/300 · 300/80/900/800 · 600/120/1600/1500
  maxDrawCalls: number;             // 70 | 110 | 150 (hard assert in tests)
  maxTriangles: number;             // 100 000 | 220 000 | 400 000 (hard assert in tests)
}
export interface RenderContext {
  readonly renderer: THREE.WebGLRenderer; readonly scene: THREE.Scene; readonly camera: THREE.PerspectiveCamera;
  readonly game: GamePort; readonly uniforms: SharedUniforms; readonly test: boolean;
  quality: QualityConfig;
  readonly groups: { world: THREE.Group; buildings: THREE.Group; life: THREE.Group; fx: THREE.Group; overlay: THREE.Group };
  cameraState(): CameraState;
  visibleChunks(): readonly number[];               // chunk index = cy * 8 + cx, updated once per frame before layers update
  lod0Chunks(): readonly number[];                  // subset of visibleChunks drawn at LOD0 this frame (rule above); everything else is LOD1
  accentColor(district: DistrictId | null): number; // resolved player accent (district accent or city accent), 0xRRGGBB
  styleOf(district: DistrictId): 0 | 1 | 2 | 3 | 4; // Baustil index: 0 none, 1..3 the Prägung's `style`, 4 Bezirksgewand
  edictLooks(): ReadonlySet<EdictLook>;             // looks of the edicts and Bräuche active right now
  epilogue(): EndingDef['epilogue'] | null;
  rng(salt: string): Rng;                           // seeded cosmetic randomness
}
export interface FrameInfo { dtMs: number; alpha: number; timeSec: number; dayPhase01: number; night01: number }
export interface RenderLayer {
  init(): void | Promise<void>;
  rebuild(): void;
  onEvent(ev: SimEvent): void;
  update(frame: FrameInfo): void;
  setQuality(q: QualityConfig): void;
  dispose(): void;
}
export interface BuildingsLayer extends RenderLayer {
  thumbnail(req: { building?: BuildingId; landmark?: LandmarkId; purpose?: 'a' | 'b'; level?: number; style?: number; size: number }): Promise<string>;
  readonly ghost: {
    begin(spec: { building: BuildingId; level: number }): void;
    set(x: number, y: number, rot: Rot, valid: boolean, cells: PlacementCheck['cells']): void;
    end(): void;
  };
  setSelection(target: PickResult | null): void;
  topHeightAt(x: number, y: number): number;        // world-unit height of whatever stands on the cell (0 if nothing); render-world writes it into uCellTex and uses it for picking
}
