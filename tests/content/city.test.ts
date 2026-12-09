// Foundation stub for the content-city validation suite (ARCHITECTURE 19). Runs against the module's own half plus the fixture's other half.
import { describe, expect, it } from 'vitest';
import { BUILDING_IDS, DIFFICULTY_IDS, DISTRICTS, LANDMARK_IDS, MEGAPROJECT_IDS, RESOURCES } from '../../src/core';
import { cityContent } from '../../src/content/city';
import { cityStrings } from '../../src/content/strings/de/city';

describe('content-city', () => {
  it('has an entry for every id of the closed unions', () => {
    for (const id of RESOURCES) expect(cityContent.resources[id]?.id, id).toBe(id);
    for (const id of BUILDING_IDS) expect(cityContent.buildings[id]?.id, id).toBe(id);
    for (const id of DISTRICTS) expect(cityContent.districts[id]?.id, id).toBe(id);
    for (const id of LANDMARK_IDS) expect(cityContent.landmarks[id]?.id, id).toBe(id);
    for (const id of MEGAPROJECT_IDS) expect(cityContent.megaprojects[id]?.id, id).toBe(id);
    for (const id of DIFFICULTY_IDS) expect(cityContent.difficulties[id], id).toBeDefined();
  });

  it('names every building, district, landmark and megaproject', () => {
    for (const id of BUILDING_IDS) expect(cityStrings['building.' + id + '.name'], id).toBeTruthy();
    for (const id of DISTRICTS) expect(cityStrings['district.' + id + '.name'], id).toBeTruthy();
    for (const id of LANDMARK_IDS) expect(cityStrings['landmark.' + id + '.name'], id).toBeTruthy();
    for (const id of MEGAPROJECT_IDS) expect(cityStrings['mega.' + id + '.name'], id).toBeTruthy();
  });

  it('no megaproject stage costs Datenkerne', () => {
    for (const mp of Object.values(cityContent.megaprojects)) for (const stage of mp.stages) expect(stage.cost.datenkerne ?? 0, mp.id).toBe(0);
  });
});
