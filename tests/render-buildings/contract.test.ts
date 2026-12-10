// The frozen export of render-buildings (ARCHITECTURE 3.1) and the shape of its shaders.
import { describe, expect, it } from 'vitest';
import { createBuildingsLayer } from '../../src/render/buildings';
import { BUILDING_FRAG, BUILDING_VERT, GLOW_FRAG, GLOW_VERT, HOLO_FRAG, HOLO_VERT, OBJ_SLOTS, OBJ_TEX_H, OBJ_TEX_W } from '../../src/render/buildings/shaders';

describe('render-buildings contract', () => {
  it('exports createBuildingsLayer(rc)', () => {
    expect(typeof createBuildingsLayer).toBe('function');
    expect(createBuildingsLayer.length).toBe(1);
  });
  it('builds every material on the shared chunk and wakes emissives through al_emissive only', () => {
    for (const src of [BUILDING_VERT, GLOW_VERT, HOLO_VERT]) expect(src).toContain('uniform mat4 projectionMatrix;');
    for (const src of [BUILDING_FRAG, GLOW_FRAG, HOLO_FRAG]) expect(src).toContain('vec3 al_output(');
    expect(BUILDING_FRAG).toContain('al_emissive(glowCol, glow, lf)');
    expect(BUILDING_FRAG).toContain('al_daemmer(c, vWorld, lf)');
    expect(BUILDING_FRAG).not.toMatch(/\bpatch\b|\bsample\b|\bfilter\b/);     // GLSL ES 3.0 reserved words
  });
  it('sizes the object state texture for two texels per object', () => {
    expect(OBJ_SLOTS).toBe((OBJ_TEX_W / 2) * OBJ_TEX_H);
    expect(OBJ_SLOTS).toBeGreaterThanOrEqual(8192);
  });
});
