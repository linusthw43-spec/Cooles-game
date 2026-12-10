// content-city: resources (GAME_DESIGN 7). Tier = depth in the production chain; Wissen, Datenkerne and Funken are stocks without storage.
import type { ResourceDef, ResourceId } from '../../core';

export const resources: Record<ResourceId, ResourceDef> = {
  schrott: { id: 'schrott', tier: 0, storable: true },
  wasser: { id: 'wasser', tier: 0, storable: true },
  nahrung: { id: 'nahrung', tier: 0, storable: true },
  bauteile: { id: 'bauteile', tier: 1, storable: true },
  lichtglas: { id: 'lichtglas', tier: 1, storable: true },
  legierung: { id: 'legierung', tier: 2, storable: true },
  photonik: { id: 'photonik', tier: 3, storable: true },
  kernzellen: { id: 'kernzellen', tier: 4, storable: true },
  wissen: { id: 'wissen', tier: 0, storable: false },
  datenkerne: { id: 'datenkerne', tier: 0, storable: false },
  funken: { id: 'funken', tier: 0, storable: false },
};
