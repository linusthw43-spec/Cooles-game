// Foundation stub: pins the frozen exports of ui-hud-build (ARCHITECTURE 3.1, 13.5, 15.1). The module replaces this file with its real suite.
import { describe, expect, it } from 'vitest';
import { createUi } from '../../src/ui';
import { registerHud } from '../../src/ui/hud';
import * as kit from '../../src/ui/kit';

describe('ui-hud-build contract', () => {
  it('exports createUi(root, deps) and registerHud(ui)', () => {
    expect(typeof createUi).toBe('function');
    expect(createUi.length).toBe(2);
    expect(typeof registerHud).toBe('function');
    expect(registerHud.length).toBe(1);
  });

  it('the kit exports every frozen name of 15.1', () => {
    const names = [
      'h', 'Scope', 'keyedList', 'onTap', 'Button', 'Icon', 'registerIcons', 'ResIcon', 'CostRow', 'Chip', 'Meter', 'Tabs', 'Sheet', 'Modal', 'Stepper', 'Slider', 'Toggle',
      'TextField', 'Swatches', 'Typewriter', 'PanZoomSurface', 'WorldLabel', 'Portrait', 'registerPortraits',
    ] as const;
    for (const name of names) expect(typeof kit[name], name).toBe('function');
  });
});
