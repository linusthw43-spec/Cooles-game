// Foundation stub: pins the frozen export of ui-screens (ARCHITECTURE 3.1, 13.5). The module replaces this file with its real suite.
import { describe, expect, it } from 'vitest';
import { registerScreens } from '../../src/ui/screens';

describe('ui-screens contract', () => {
  it('exports registerScreens(ui)', () => {
    expect(typeof registerScreens).toBe('function');
    expect(registerScreens.length).toBe(1);
  });
});
