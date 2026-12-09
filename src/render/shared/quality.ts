// Quality presets (ARCHITECTURE 14.2, 18). Constants only.
import type { QualityConfig } from './api';

export const QUALITY: Record<'low' | 'medium' | 'high', QualityConfig> = {
  low: {
    preset: 'low', pixelRatioCap: 1.0, minScale: 0.6, fogSheets: 1, shadowTaps: 0, lod0Radius: 2, lod0Distance: 50, lod0MaxChunks: 16, meshesPerChunk: 1,
    citizens: 120, drones: 40, glowSprites: 400, particles: 300, bloom: false, maxDrawCalls: 70, maxTriangles: 100_000,
  },
  medium: {
    preset: 'medium', pixelRatioCap: 1.5, minScale: 0.6, fogSheets: 2, shadowTaps: 4, lod0Radius: 3, lod0Distance: 70, lod0MaxChunks: 28, meshesPerChunk: 2,
    citizens: 300, drones: 80, glowSprites: 900, particles: 800, bloom: false, maxDrawCalls: 110, maxTriangles: 220_000,
  },
  high: {
    preset: 'high', pixelRatioCap: 2.0, minScale: 0.6, fogSheets: 3, shadowTaps: 8, lod0Radius: 4, lod0Distance: 90, lod0MaxChunks: 40, meshesPerChunk: 2,
    citizens: 600, drones: 120, glowSprites: 1600, particles: 1500, bloom: true, maxDrawCalls: 150, maxTriangles: 400_000,
  },
};
