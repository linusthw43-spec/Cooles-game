// registerScreens registers every screen of the module (13.5) on the layer the design asks for, with a create() for each.
import { describe, expect, it } from 'vitest';
import { registerScreens } from '../../src/ui/screens';
import { SCREEN_IDS } from '../../src/ui/screens/model';
import type { ScreenDef, UiPort } from '../../src/ui/kit';

describe('registerScreens', () => {
  it('exports registerScreens(ui) only', async () => {
    const mod = await import('../../src/ui/screens');
    expect(Object.keys(mod)).toEqual(['registerScreens']);
    expect(registerScreens.length).toBe(1);
  });

  it('registers each screen once on its layer', () => {
    const defs: ScreenDef[] = [];
    const ui = { register: (d: ScreenDef) => { defs.push(d); }, deps: {} } as unknown as UiPort;
    registerScreens(ui);
    const ids = defs.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual([...SCREEN_IDS].sort());
    const layer = Object.fromEntries(defs.map((d) => [d.id, d.layer]));
    expect(layer).toMatchObject({
      title: 'full', newgame: 'modal', expeditions: 'full', team: 'full', event: 'modal', report: 'modal', research: 'full', wachbuch: 'full', echo: 'modal',
      stadt: 'full', trade: 'full', chapter: 'modal', offline: 'modal', assembly: 'full', ending: 'modal', legacy: 'full', settings: 'full', photo: 'full', credits: 'full', specialists: 'full',
    });
    for (const d of defs) expect(typeof d.create).toBe('function');
  });
});
