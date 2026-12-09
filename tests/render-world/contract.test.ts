// Foundation stub: pins the frozen exports of render-world (ARCHITECTURE 3.1, 14.2). The module replaces this file with its real suite.
import { describe, expect, it } from 'vitest';
import { createRenderer } from '../../src/render';
import { GLSL_COMMON_FRAG, GLSL_COMMON_VERT, PALETTE, QUALITY, RENDER_ORDER, createSharedUniforms } from '../../src/render/shared';
import { createRendererCore } from '../../src/render/world';

describe('render-world contract', () => {
  it('exports the two renderer factories', () => {
    expect(typeof createRenderer).toBe('function');
    expect(createRenderer.length).toBe(3);
    expect(typeof createRendererCore).toBe('function');
    expect(createRendererCore.length).toBe(4);
  });

  it('has the three quality presets with the hard caps of section 18', () => {
    expect([QUALITY.low.maxDrawCalls, QUALITY.medium.maxDrawCalls, QUALITY.high.maxDrawCalls]).toEqual([70, 110, 150]);
    expect([QUALITY.low.maxTriangles, QUALITY.medium.maxTriangles, QUALITY.high.maxTriangles]).toEqual([100_000, 220_000, 400_000]);
    expect([QUALITY.low.pixelRatioCap, QUALITY.medium.pixelRatioCap, QUALITY.high.pixelRatioCap]).toEqual([1, 1.5, 2]);
    for (const preset of ['low', 'medium', 'high'] as const) expect(QUALITY[preset].preset).toBe(preset);
  });

  it('shares one uniform object and the frozen GLSL functions', () => {
    const u = createSharedUniforms();
    for (const name of ['uTime', 'uNight', 'uSunDir', 'uLightTex', 'uCellTex', 'uInvMap', 'uAccent', 'uDaemmer', 'uDim'] as const) expect(u[name], name).toBeDefined();
    for (const fn of ['al_lightField', 'al_shade', 'al_emissive', 'al_daemmer', 'al_output', 'al_hash']) expect(GLSL_COMMON_FRAG, fn).toContain(fn + '(');
    expect(GLSL_COMMON_VERT).toContain('projectionMatrix');
    expect(PALETTE.amber500).toBe(0xffb347);
    expect(RENDER_ORDER.ground).toBe(0);
  });
});
