// Validation suite of content-story (ARCHITECTURE 19, table 5.2a): the shipped story half, joined with the fixture's city half where a rule
// spans both. Nothing here imports src/content/city.
import { describe, expect, it } from 'vitest';
import {
  BLUEPRINT_IDS, BUILDING_IDS, CODEX_CATEGORIES, DISTRICTS, ENDING_IDS, FEATURE_IDS, MEGAPROJECT_IDS, POOL_IDS, POOL_KINDS, RESOURCES, SHARED_FLAGS,
  SKILL_IDS, SPECIALIST_IDS, UI_NOTE_IDS,
} from '../../src/core';
import type { Effect, ExpeditionEventDef, ExpeditionNodeDef, Requirement } from '../../src/core';
import { storyContent } from '../../src/content/story';
import { chapters } from '../../src/content/story/chapters';
import { dialogues, NIGHT_TALKS } from '../../src/content/story/dialogues';
import { echos } from '../../src/content/story/echos';
import { endings, ENDING_TEXT_LINES } from '../../src/content/story/endings';
import { events, proc } from '../../src/content/story/events';
import { eide, legacyPerks } from '../../src/content/story/legacy';
import { nodes, SIDE_CAP_MIN, TIER_CAP_MIN } from '../../src/content/story/nodes';
import { specialists } from '../../src/content/story/specialists';
import { tutorial } from '../../src/content/story/tutorial';
import { ANDENKEN_IDS } from '../../src/content/story/collection';
import { storyStrings } from '../../src/content/strings/de/story';
import { makeTestCityContent } from '../fixtures';

const s = storyContent;
const city = makeTestCityContent();
const S = storyStrings;
const eventById = new Map<string, ExpeditionEventDef>(s.events.map((e) => [e.id, e]));
const nodeById = new Map<string, ExpeditionNodeDef>(s.nodes.map((n) => [n.id, n]));
const echoIds = new Set(s.echos.map((e) => e.id));
const dialogueIds = new Set(s.dialogues.map((d) => d.id));

// ---------------------------------------------------------------------------------------------- collectors
interface Tagged<T> { where: string; v: T }
function flatReq(r: Requirement | undefined, out: Requirement[] = []): Requirement[] {
  if (!r) return out;
  if (r.k === 'all' || r.k === 'any') for (const sub of r.of) flatReq(sub, out);
  else if (r.k === 'not') flatReq(r.of, out);
  else out.push(r);
  return out;
}
const effects: Tagged<Effect>[] = [];
const reqs: Tagged<Requirement>[] = [];
const addE = (where: string, list: readonly Effect[] | undefined): void => { for (const v of list ?? []) effects.push({ where, v }); };
const addR = (where: string, r: Requirement | undefined): void => { for (const v of flatReq(r)) reqs.push({ where, v }); };
for (const ch of s.chapters) {
  for (const g of ch.gates) addR('chapter ' + ch.chapter + ' gate ' + g.id, g.req);
  addE('chapter ' + ch.chapter + ' start', ch.onStart); addE('chapter ' + ch.chapter + ' complete', ch.onComplete);
}
for (const d of s.dialogues) {
  addR('dlg ' + d.id, d.trigger); addE('dlg ' + d.id, d.onShown);
  for (const c of d.choices ?? []) { addE('dlg ' + d.id + '.' + c.id, c.effects); addR('dlg ' + d.id + '.' + c.id, c.requires); }
}
for (const sp of Object.values(s.specialists)) {
  sp.faehrte.steps.forEach((r, i) => addR('faehrte ' + sp.id + ' ' + (i + 1), r));
  sp.faehrte.rewards.forEach((r, i) => addE('faehrte ' + sp.id + ' ' + (i + 1), r));
}
for (const n of s.nodes) { addR('node ' + n.id, n.requires); addE('node ' + n.id, n.rewards); }
for (const e of s.events) for (const o of e.options) {
  const w = 'event ' + e.id + '.' + o.id;
  addR(w, o.requires); addE(w, o.ok); addE(w, o.fail); for (const r of o.rolled ?? []) addE(w, r.effects);
}
for (const en of Object.values(s.endings)) { addR('ending ' + en.id, en.requires); addE('ending ' + en.id, en.effects); }
for (const p of s.legacyPerks) addE('perk ' + p.id, p.effects);
for (const t of s.tutorial) { addR('tut ' + t.id, t.completeWhen); addE('tut ' + t.id, t.effects); }
const allEffects = (pred: (e: Effect) => boolean): Tagged<Effect>[] => effects.filter((t) => pred(t.v));

const dup = (ids: readonly string[]): string[] => ids.filter((id, i) => ids.indexOf(id) !== i);
const has = (key: string): boolean => typeof S[key] === 'string' && S[key]!.trim().length > 0;
const missing = (keys: readonly string[]): string[] => keys.filter((k) => !has(k));

// ---------------------------------------------------------------------------------------------- ids
describe('content-story: ids', () => {
  it('has exactly the entries of the closed unions and the authored counts', () => {
    expect(Object.keys(s.specialists).sort()).toEqual([...SPECIALIST_IDS].sort());
    expect(Object.keys(s.pools).sort()).toEqual([...POOL_IDS].sort());
    expect(Object.keys(s.endings).sort()).toEqual([...ENDING_IDS].sort());
    for (const id of SPECIALIST_IDS) expect(s.specialists[id].id).toBe(id);
    for (const id of POOL_IDS) expect(s.pools[id].id).toBe(id);
    for (const id of ENDING_IDS) expect(s.endings[id].id).toBe(id);
    expect(s.chapters.map((c) => c.chapter)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(s.nodes).toHaveLength(48);
    expect(s.echos).toHaveLength(62);
    expect(s.echos.filter((e) => e.thread === 'P')).toHaveLength(24);
    expect(s.nightTalks.authored).toHaveLength(40);
    expect(NIGHT_TALKS).toBe(40);
    expect(s.fundstuecke).toHaveLength(30);
    expect(ANDENKEN_IDS).toHaveLength(12);
    expect(s.codex.andenken).toEqual([...ANDENKEN_IDS]);
  });

  it('the index assembles the data files', () => {
    expect(s.chapters).toBe(chapters); expect(s.dialogues).toBe(dialogues); expect(s.echos).toBe(echos); expect(s.endings).toBe(endings);
    expect(s.events).toBe(events); expect(s.proc).toBe(proc); expect(s.nodes).toBe(nodes); expect(s.specialists).toBe(specialists);
    expect(s.tutorial).toBe(tutorial); expect(s.legacyPerks).toBe(legacyPerks); expect(s.eide).toBe(eide);
  });

  it('the 30 events of GAME_DESIGN 12.6 (incl. follow-ups) and the 14 templates exist', () => {
    for (let i = 1; i <= 30; i++) expect(eventById.get('ev' + String(i).padStart(2, '0'))?.kind, 'ev' + i).toBe('authored');
    expect(eventById.has('ev13b')).toBe(true);
    const templates = s.events.filter((e) => e.kind === 'template').map((e) => e.id);
    expect(templates).toHaveLength(14);
    expect(templates).toContain('pt_fund');
    for (const id of [...s.proc.templates, ...Object.values(s.proc.templatesByEnding).flat()]) expect(eventById.get(id)?.kind, id).toBe('template');
    expect(new Set([...s.proc.templates, ...Object.values(s.proc.templatesByEnding).flat()])).toEqual(new Set(templates));
    expect(s.proc.templatesByEnding.abend).toEqual(['pt_altdunkel', 'pt_nachleuchten']);
    expect(s.proc.templatesByEnding.morgen).toEqual(['pt_fensterbitte', 'pt_bleibende']);
  });

  it('ids are unique and well formed', () => {
    expect(dup(s.nodes.map((n) => n.id))).toEqual([]);
    expect(dup(s.events.map((e) => e.id))).toEqual([]);
    expect(dup(s.echos.map((e) => e.id))).toEqual([]);
    expect(dup(s.dialogues.map((d) => d.id))).toEqual([]);
    expect(dup(s.tutorial.map((t) => t.id))).toEqual([]);
    expect(dup(s.fundstuecke.map((f) => f.id))).toEqual([]);
    expect(dup(s.legacyPerks.map((p) => p.id))).toEqual([]);
    expect(dup(s.eide.map((e) => e.id))).toEqual([]);
    for (const cat of CODEX_CATEGORIES) expect(dup(s.codex[cat]), cat).toEqual([]);
    expect(dup(s.ambient.names)).toEqual([]);
    const snake = /^[a-z][a-z0-9_]*$/;
    for (const id of [...s.nodes.map((n) => n.id), ...s.events.map((e) => e.id), ...s.dialogues.map((d) => d.id), ...s.tutorial.map((t) => t.id)]) expect(id, id).toMatch(snake);
    for (const e of s.echos) expect(e.id).toMatch(/^([A-F]\d|P-[A-Z]\d)$/);
    for (const n of s.nodes) expect(n.id).toMatch(new RegExp('^n' + Math.max(1, n.chapter) + '_'));
    expect(s.fundstuecke.filter((f) => ANDENKEN_IDS.includes(f.id))).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------- references
describe('content-story: references resolve', () => {
  it('every effect names an existing thing', () => {
    const bad: string[] = [];
    const codex = new Map(CODEX_CATEGORIES.map((c) => [c, new Set(s.codex[c])]));
    for (const { where, v } of effects) {
      const ok = ((): boolean => {
        switch (v.k) {
          case 'res': return Object.entries(v.bundle).every(([k, n]) => (RESOURCES as readonly string[]).includes(k) && k !== 'funken' && Number.isFinite(n) && n! > 0);
          case 'unlockBuilding': return BUILDING_IDS.includes(v.id);
          case 'unlockFeature': return FEATURE_IDS.includes(v.id);
          case 'blueprint': return BLUEPRINT_IDS.includes(v.id);
          case 'echo': return echoIds.has(v.id);
          case 'pool': return POOL_IDS.includes(v.id);
          case 'specialist': return SPECIALIST_IDS.includes(v.id);
          case 'sightDistrict': case 'openDistrict': case 'igniteAltfeuer': return DISTRICTS.includes(v.id);
          case 'revealNode': return nodeById.has(v.id);
          case 'codex': return codex.get(v.category)?.has(v.id) ?? false;
          case 'dialogue': return dialogueIds.has(v.id);
          case 'chronik': return has('chronik.' + v.key);
          case 'zuversicht': return has('z.ev.' + v.key) || v.key.length > 0;
          case 'skill': return SKILL_IDS.includes(v.id);
          default: return true;
        }
      })();
      if (!ok) bad.push(where + ' ' + JSON.stringify(v));
    }
    expect(bad).toEqual([]);
  });

  it('every requirement names an existing thing', () => {
    const bad: string[] = [];
    for (const { where, v } of reqs) {
      const ok = ((): boolean => {
        switch (v.k) {
          case 'node': return nodeById.has(v.id);
          case 'building': case 'specialistAt': return BUILDING_IDS.includes(v.k === 'building' ? v.id : v.building);
          case 'specialist': return SPECIALIST_IDS.includes(v.id);
          case 'megaproject': return MEGAPROJECT_IDS.includes(v.id) && (v.stage === undefined || (v.stage >= 1 && v.stage <= 6));
          case 'district': return DISTRICTS.includes(v.id);
          case 'feature': return FEATURE_IDS.includes(v.id);
          case 'ending': return v.id === undefined || ENDING_IDS.includes(v.id);
          case 'chapter': return v.min >= 0 && v.min <= 7;
          case 'splitter': return v.min >= 0 && v.min <= 7;
          default: return true;
        }
      })();
      if (!ok) bad.push(where + ' ' + JSON.stringify(v));
    }
    expect(bad).toEqual([]);
  });

  it('nodes, events, dialogues and tables point at existing entries', () => {
    for (const n of s.nodes) {
      for (const l of n.links) expect(nodeById.has(l), n.id + ' -> ' + l).toBe(true);
      expect(n.events.length, n.id).toBeGreaterThanOrEqual(1);
      expect(n.events.length, n.id).toBeLessThanOrEqual(3);
      for (const ev of n.events) expect(eventById.has(ev), n.id + ' -> ' + ev).toBe(true);
      expect(n.tier).toBe(Math.max(1, n.chapter));
      expect(n.pos.every((p) => p >= 0 && p <= 1000), n.id).toBe(true);
      expect(n.crew[0] <= n.crew[1], n.id).toBe(true);
      expect(Object.values(n.loot).every((x) => x! > 0), n.id).toBe(true);
    }
    for (const e of s.events) for (const o of e.options) if (o.then) expect(eventById.has(o.then), e.id + ' then ' + o.then).toBe(true);
    for (const id of [...Object.values(s.proc.ringEvents).flat(), ...s.proc.wunderOrte]) expect(eventById.has(id), id).toBe(true);
    for (const id of Object.keys(s.proc.ringEvents)) expect(city.megaprojects[id as keyof typeof city.megaprojects]?.kind, id).toBe('wunder');
    for (const id of s.nightTalks.authored) expect(dialogueIds.has(id), id).toBe(true);
    expect(dialogueIds.has(s.nightTalks.askAt.dialogue)).toBe(true);
    expect(s.nightTalks.askAt).toMatchObject({ dialogue: 'und_du', splitter: 7 });
    for (const sp of Object.values(s.specialists)) for (const k of SKILL_IDS) expect(sp.skills[k], sp.id + ' ' + k).toBeGreaterThanOrEqual(0);
    for (const sp of Object.values(s.specialists)) for (const b of sp.lead.buildings ?? []) expect(BUILDING_IDS).toContain(b);
    for (const e of s.echos) if (e.specialist) expect(SPECIALIST_IDS).toContain(e.specialist);
    for (const f of s.proc.fensterbitten) { if (f.want.building) expect(BUILDING_IDS).toContain(f.want.building); if (f.want.accent !== undefined) expect(f.want.accent).toBeLessThan(city.accents.length + 4); }
    for (const p of Object.values(s.pools)) { expect(POOL_KINDS).toContain(p.kind); if (p.needs) expect(BUILDING_IDS).toContain(p.needs.building); }
    expect(s.codex.fundstuecke).toEqual(s.fundstuecke.map((f) => f.id));
    expect(s.codex.orte).toEqual([...DISTRICTS]);
  });

  it('every pool is opened by an effect (the story half or a megaproject of the city half)', () => {
    const opened = new Set<string>(allEffects((e) => e.k === 'pool').map((t) => (t.v as Extract<Effect, { k: 'pool' }>).id));
    for (const mp of Object.values(city.megaprojects)) for (const st of mp.stages) for (const e of st.effects) if (e.k === 'pool') opened.add(e.id);
    const real = new Set(['pool_k1_lichtsucher', 'pool_k2_heimkehrer', 'pool_k3_lichtsucher', 'pool_k5_stille', 'pool_k6_heimkehrer', 'pool_k7_heimkehrer', 'pool_wunder']);   // megaproject stages of the real city half
    for (const id of POOL_IDS) expect(opened.has(id) || real.has(id), id).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------- strings
describe('content-story: every implied string key exists', () => {
  it('chapters, dialogues, Echos, specialists', () => {
    const keys: string[] = [];
    for (const ch of s.chapters) {
      keys.push(...['title', 'intro', 'outro'].map((k) => 'chapter.' + ch.chapter + '.' + k));
      for (const g of ch.gates) keys.push('chapter.' + ch.chapter + '.gate.' + g.id);
    }
    for (const sp of ['ki', 'erzaehler', 'bewohner', 'elin', ...SPECIALIST_IDS]) keys.push('speaker.' + sp);
    for (const d of s.dialogues) {
      for (let i = 1; i <= d.lines; i++) keys.push('dlg.' + d.id + '.' + i);
      for (const c of d.choices ?? []) keys.push('dlg.' + d.id + '.choice.' + c.id);
    }
    for (const e of s.echos) keys.push(...['title', 'place', 'body'].map((k) => 'echo.' + e.id + '.' + k));
    for (const th of ['A', 'B', 'C', 'D', 'E', 'F', 'P']) keys.push('thread.' + th);
    for (const sp of Object.values(s.specialists)) {
      keys.push(...['name', 'role', 'bio', 'quote', 'lead', 'talent', 'faehrte.1', 'faehrte.2', 'faehrte.3'].map((k) => 'spec.' + sp.id + '.' + k));
      for (const en of [sp.stance.default, sp.stance.afterFaehrte]) for (const n of [1, 2]) keys.push('assembly.' + sp.id + '.' + en + '.' + n);
    }
    expect(missing(keys)).toEqual([]);
  });

  it('nodes, events, grammar tables', () => {
    const keys: string[] = [];
    for (const n of s.nodes) keys.push('node.' + n.id + '.name', 'node.' + n.id + '.desc');
    for (const e of s.events) {
      keys.push('ev.' + e.id + '.title', 'ev.' + e.id + '.intro');
      if (e.kind === 'template') keys.push('ev.' + e.id + '.intro@morgen', 'ev.' + e.id + '.intro@abend');
      for (const o of e.options) {
        keys.push('ev.' + e.id + '.' + o.id + '.label');
        if (o.rolled) for (const r of o.rolled) keys.push('ev.' + e.id + '.' + o.id + '.' + r.key);
        else keys.push('ev.' + e.id + '.' + o.id + '.ok');
        if (o.check) keys.push('ev.' + e.id + '.' + o.id + '.fail');
      }
    }
    for (const o of s.proc.ortstypen) keys.push('proc.ort.' + o.key);
    keys.push(...s.proc.adjektive, ...s.proc.zustaende, ...s.proc.begegnungen, ...s.proc.komplikationen, ...s.proc.fensterbitten.map((f) => f.key));
    for (const [kind, n] of [['rolle', s.proc.alltag.rollen], ['moment', s.proc.alltag.momente], ['detail', s.proc.alltag.details], ['geste', s.proc.alltag.gesten]] as const) {
      for (let i = 0; i < n; i++) keys.push('alltag.' + kind + '.' + i);
    }
    expect(missing(keys)).toEqual([]);
    expect(s.proc.ortstypen).toHaveLength(46);
    expect([s.proc.adjektive.length, s.proc.zustaende.length, s.proc.begegnungen.length, s.proc.komplikationen.length]).toEqual([20, 11, 12, 12]);
    expect(s.proc.wunderOrte).toHaveLength(8);
  });

  it('endings, legacy, tutorial, ambient, codex, chronik', () => {
    const keys: string[] = [];
    for (const en of Object.values(s.endings)) {
      keys.push(...['name', 'summary', 'hint', 'last'].map((k) => 'ending.' + en.id + '.' + k));
      for (let i = 1; i <= ENDING_TEXT_LINES; i++) keys.push('ending.' + en.id + '.text.' + i);
    }
    for (const p of s.legacyPerks) keys.push('perk.' + p.id + '.name', 'perk.' + p.id + '.desc');
    for (const e of s.eide) keys.push('eid.' + e.id + '.name', 'eid.' + e.id + '.desc');
    for (const t of s.tutorial) keys.push('tut.' + t.id);
    for (const g of s.ambient.geruechte) keys.push(...g.keys);
    for (let i = 0; i < s.ambient.ruinNotes; i++) keys.push('ruin.note.' + i);
    for (const cat of CODEX_CATEGORIES) for (const id of s.codex[cat]) keys.push('codex.' + cat + '.' + id + '.name', 'codex.' + cat + '.' + id + '.desc');
    for (const t of allEffects((e) => e.k === 'chronik')) keys.push('chronik.' + (t.v as Extract<Effect, { k: 'chronik' }>).key);
    expect(missing(keys)).toEqual([]);
    expect(s.ambient.ruinNotes).toBe(60);
    expect(s.ambient.geruechte.map((g) => g.chapter)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('every string is non-empty German text without placeholders or stray stub markers', () => {
    const bad = Object.entries(S).filter(([, t]) => !t.trim() || /TODO|TBD|lorem|⟦/i.test(t) || /\bundefined\b|\bNaN\b/.test(t));
    expect(bad.map(([k]) => k)).toEqual([]);
    const tokens = new Set(['KI', 'Titel', 'Stadt', 'Anführer', 'Name', 'Bewohner', 'n', 'Ort', 'Zustand', 'Begegnung', 'Erschwernis']);
    const unknown = Object.entries(S).flatMap(([k, t]) => [...t.matchAll(/\{([^}]*)\}/g)].map((m) => m[1]!).filter((tok) => !tokens.has(tok)).map((tok) => k + ' {' + tok + '}'));
    expect(unknown).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------- expedition map
describe('content-story: expedition map', () => {
  it('every authored node is reachable from the start along links, never before its chapter', () => {
    const roots = s.nodes.filter((n) => n.links.length === 0).map((n) => n.id);
    expect(roots).toEqual(['n1_apotheke']);
    const reached = new Set(roots);
    for (let changed = true; changed;) {
      changed = false;
      for (const n of s.nodes) if (!reached.has(n.id) && n.links.some((l) => reached.has(l))) { reached.add(n.id); changed = true; }
    }
    expect(s.nodes.filter((n) => !reached.has(n.id)).map((n) => n.id)).toEqual([]);
    for (const n of s.nodes) for (const l of n.links) expect(nodeById.get(l)!.chapter, n.id + ' <- ' + l).toBeLessThanOrEqual(n.chapter);
    // the main path alone reaches every critical node (side trips never block the story)
    const main = new Set(roots);
    for (let changed = true; changed;) {
      changed = false;
      for (const n of s.nodes) if (n.critical && !main.has(n.id) && n.links.some((l) => main.has(l))) { main.add(n.id); changed = true; }
    }
    expect(s.nodes.filter((n) => n.critical && !main.has(n.id)).map((n) => n.id)).toEqual([]);
  });

  it('critical nodes hold the tier caps and the 60 % chapter time budget; side trips stay within their caps', () => {
    for (const n of s.nodes) {
      if (n.critical) expect(n.durationMin, n.id).toBeLessThanOrEqual(TIER_CAP_MIN[n.tier - 1]!);
      else expect(n.durationMin, n.id).toBeLessThanOrEqual(SIDE_CAP_MIN[n.tier - 1]!);
      if (n.streifzug) expect(n.streifzug.durationMin, n.id).toBeGreaterThan(0);
    }
    expect(TIER_CAP_MIN).toEqual([8, 15, 20, 22, 23, 30, 30]);
    for (let ch = 0; ch <= 7; ch++) {
      const sum = s.nodes.filter((n) => n.critical && n.chapter === ch).reduce((a, n) => a + n.durationMin, 0);
      expect(sum, 'chapter ' + ch).toBeLessThanOrEqual(0.6 * city.balance.chapterTargetMinutes[ch]!);
    }
    expect(s.nodes.find((n) => n.id === 'n1_apotheke')).toMatchObject({ free: true, critical: true });
  });

  it('every blueprint is granted exactly once, on a critical node no later than its research tier', () => {
    const grants = new Map<string, ExpeditionNodeDef[]>();
    for (const n of s.nodes) for (const e of n.rewards) if (e.k === 'blueprint') grants.set(e.id, [...(grants.get(e.id) ?? []), n]);
    for (const id of BLUEPRINT_IDS) {
      if (id.startsWith('bp_zier_')) { expect(grants.has(id), id).toBe(false); continue; }
      expect(grants.get(id)?.length, id).toBe(1);
      const n = grants.get(id)![0]!;
      if (id !== 'bp_dachgaerten') expect(n.critical, id + ' on ' + n.id).toBe(true);
    }
    for (const r of city.research) if (r.blueprint && grants.has(r.blueprint)) expect(grants.get(r.blueprint)![0]!.chapter, r.blueprint).toBeLessThanOrEqual(r.tier);
    // story buildings come with their blueprint
    for (const [bp, b] of [['bp_hausboot', 'hausboot'], ['bp_labor', 'labor'], ['bp_zehrlampe', 'zehrlampe']] as const) {
      const n = grants.get(bp)![0]!;
      expect(n.rewards.some((e) => e.k === 'unlockBuilding' && e.id === b), bp).toBe(true);
    }
  });

  it('uniques live only on critical nodes; every specialist and all seven Splitter are on the main path', () => {
    const unique = (e: Effect): boolean => ['blueprint', 'specialist', 'splitter', 'openDistrict', 'unlockBuilding', 'unlockFeature'].includes(e.k) && !(e.k === 'blueprint' && e.id === 'bp_dachgaerten');
    for (const n of s.nodes) if (!n.critical) expect(n.rewards.filter(unique).map((e) => e.k), n.id).toEqual([]);
    for (const n of s.nodes) if (!n.critical) expect(['tor', 'splitter']).not.toContain(n.kind);
    const gateNodes = new Set(reqs.filter((t) => t.where.startsWith('chapter') && t.v.k === 'node').map((t) => (t.v as { id: string }).id));
    for (const id of gateNodes) expect(nodeById.get(id)?.critical, id).toBe(true);
    const splitterNodes = s.nodes.filter((n) => n.rewards.some((e) => e.k === 'splitter'));
    expect(splitterNodes).toHaveLength(6);   // + the Docht of the prologue (chapter 0 onStart) = 7
    expect(splitterNodes.every((n) => n.critical && n.kind === 'splitter')).toBe(true);
    expect(s.chapters[0]!.onStart.filter((e) => e.k === 'splitter')).toHaveLength(1);
    const joins = allEffects((e) => e.k === 'specialist');
    expect(new Set(joins.map((t) => (t.v as { id: string }).id))).toEqual(new Set(SPECIALIST_IDS));
    for (const t of joins) expect(t.where.startsWith('chapter') || nodeById.get(t.where.slice(5))?.critical, t.where).toBe(true);
    for (const n of s.nodes) if (n.kind === 'tor') expect(n.rewards.some((e) => e.k === 'openDistrict'), n.id).toBe(true);
    for (const d of DISTRICTS) if (d !== 'laternenviertel') expect(allEffects((e) => e.k === 'openDistrict' && e.id === d), d).toHaveLength(1);
  });

  it('Datenkerne: 48 in total, 3/6/5/5/3/6 on the main path of chapters 2–7; the ledger covers story research', () => {
    const dk = (n: ExpeditionNodeDef): number => n.rewards.reduce((a, e) => a + (e.k === 'res' ? e.bundle.datenkerne ?? 0 : 0), 0);
    expect(s.nodes.reduce((a, n) => a + dk(n), 0)).toBe(48);
    const main = [2, 3, 4, 5, 6, 7].map((ch) => s.nodes.filter((n) => n.critical && n.chapter === ch).reduce((a, n) => a + dk(n), 0));
    expect(main).toEqual([3, 6, 5, 5, 3, 6]);
    expect(s.nodes.filter((n) => n.chapter < 2).reduce((a, n) => a + dk(n), 0)).toBe(0);
    for (const e of s.events) for (const o of e.options) for (const fx of [...o.ok, ...(o.fail ?? []), ...(o.rolled ?? []).flatMap((r) => r.effects)]) {
      if (fx.k === 'res') expect(fx.bundle.datenkerne, e.id).toBeUndefined();
    }
    let have = 0; let need = 0;
    for (let ch = 0; ch <= 7; ch++) {
      have += s.nodes.filter((n) => n.critical && n.chapter === ch).reduce((a, n) => a + dk(n), 0);
      need += city.research.filter((r) => r.story && r.tier === ch).reduce((a, r) => a + (r.datenkerne ?? 0), 0);
      expect(have, 'chapter ' + ch).toBeGreaterThanOrEqual(need);
    }
    // the real city half asks for 1 / 2 / 2 / 5 / 3 story Datenkerne in tiers 2..6 (cumulative 1 3 5 10 13 ≤ 3 9 14 19 22)
  });
});

// ---------------------------------------------------------------------------------------------- events
describe('content-story: events', () => {
  it('every non-manual event has an auto map onto existing options and one free option', () => {
    for (const e of s.events) {
      expect(e.options.length, e.id).toBeGreaterThanOrEqual(2);
      expect(e.options.length, e.id).toBeLessThanOrEqual(4);
      expect(dup(e.options.map((o) => o.id)), e.id).toEqual([]);
      for (const o of e.options) expect(['a', 'b', 'c', 'd']).toContain(o.id);
      const free = e.options.filter((o) => !o.cost && !o.check && !o.requires);
      expect(free.length, e.id + ' free option').toBeGreaterThanOrEqual(1);
      if (e.manual) { expect(e.kind, e.id).toBe('authored'); continue; }
      expect(e.auto, e.id).toBeDefined();
      for (const p of ['vorsichtig', 'ausgewogen', 'riskant'] as const) {
        const opt = e.options.find((o) => o.id === e.auto![p]);
        expect(opt, e.id + ' ' + p).toBeDefined();
        expect(opt!.requires, e.id + ' ' + p + ' picks a locked option').toBeUndefined();
      }
      expect(e.options.find((o) => o.id === e.auto!.vorsichtig)!.check?.difficulty, e.id + ' vorsichtig').not.toBe('schwer');
    }
  });

  it('no unique reward inside an option; no option grants Funken; follow-ups resolve and do not loop', () => {
    const forbidden = new Set(['blueprint', 'specialist', 'splitter', 'echo', 'unlockBuilding', 'unlockFeature', 'openDistrict', 'sightDistrict', 'igniteAltfeuer', 'pool', 'revealNode', 'maxLevel', 'beaconLevel', 'placeFixed', 'dialogue']);
    for (const t of effects) if (t.where.startsWith('event ')) expect(forbidden.has(t.v.k), t.where + ' ' + t.v.k).toBe(false);
    for (const t of effects) if (t.where.startsWith('event ') && t.v.k === 'flag') expect(t.v.id, t.where).not.toBe('these_gefunden');
    for (const t of effects) if (t.v.k === 'res') expect(t.v.bundle.funken, t.where).toBeUndefined();
    for (const e of s.events) {
      const seen = new Set([e.id]); let cur = e;
      for (;;) {
        const next = cur.options.map((o) => o.then).find(Boolean);
        if (!next) break;
        expect(seen.has(next), e.id + ' loops').toBe(false);
        seen.add(next); cur = eventById.get(next)!;
      }
    }
    for (const e of s.events) for (const o of e.options) {
      if (o.rolled) { expect(o.rolled.length, e.id).toBeGreaterThanOrEqual(2); expect(o.rolled.every((r) => r.weight > 0), e.id).toBe(true); }
      if (o.cost) expect((o.cost.licht ?? 0) + (o.cost.proviant ?? 0), e.id).toBeGreaterThan(0);
    }
  });

  it('templates are generic: never manual, tagged, personal options hidden; ring-only templates keep the Dämmer optional', () => {
    for (const e of s.events.filter((x) => x.kind === 'template')) {
      expect(e.manual, e.id).toBeFalsy();
      expect(e.tags?.length, e.id).toBeGreaterThan(0);
      for (const o of e.options) if (o.requires) expect(o.hideIfLocked, e.id + '.' + o.id).toBe(true);
    }
    for (const id of Object.values(s.proc.templatesByEnding).flat()) expect(eventById.get(id)!.needsDaemmer, id).toBeFalsy();
    for (const id of [...Object.values(s.proc.ringEvents).flat(), ...s.proc.wunderOrte]) expect(eventById.get(id)!.needsDaemmer, id).toBeFalsy();
    for (const e of s.events.filter((x) => x.kind === 'template')) {
      expect(has('ev.' + e.id + '.intro@morgen'), e.id + '@morgen').toBe(true);
      expect(has('ev.' + e.id + '.intro@abend'), e.id + '@abend').toBe(true);
    }
  });

  it('text budgets: intro ≤ 450, option label ≤ 40, outcome ≤ 320 characters', () => {
    const over: string[] = [];
    for (const [k, t] of Object.entries(S)) {
      if (!k.startsWith('ev.')) continue;
      const base = k.split('@')[0]!;
      const max = base.endsWith('.intro') ? 450 : base.endsWith('.label') ? 40 : base.endsWith('.title') ? 60 : 320;
      if (t.length > max) over.push(k + ' ' + t.length + '/' + max);
    }
    expect(over).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------- story rules
describe('content-story: chapters, features, flags', () => {
  it('chapter gates use content of their own chapter; chapters 1–7 have a district and a projekt gate', () => {
    for (const ch of s.chapters) {
      expect(ch.gates.length, 'chapter ' + ch.chapter).toBeGreaterThan(0);
      expect(dup(ch.gates.map((g) => g.id))).toEqual([]);
      for (const g of ch.gates) for (const r of flatReq(g.req)) {
        if (r.k === 'node') expect(nodeById.get(r.id)!.chapter, g.id).toBeLessThanOrEqual(ch.chapter);
        if (r.k === 'megaproject') { expect(city.megaprojects[r.id].kind, g.id).toBe('chapter'); expect(city.megaprojects[r.id].chapter).toBe(ch.chapter); }
        if (r.k === 'splitter') {
          const avail = 1 + s.nodes.filter((n) => n.chapter <= ch.chapter && n.rewards.some((e) => e.k === 'splitter')).length;
          expect(r.min, 'chapter ' + ch.chapter).toBeLessThanOrEqual(avail);
        }
      }
      if (ch.chapter > 0) {
        expect(ch.district).toBe(DISTRICTS[ch.chapter - 1]);
        expect(ch.gates.some((g) => g.id === 'projekt')).toBe(true);
      }
    }
    expect(s.chapters[7]!.onStart).toContainEqual({ k: 'unlockBuilding', id: 'schwellenhaus' });
    expect(s.chapters[1]!.onComplete).toContainEqual({ k: 'unlockBuilding', id: 'garten_der_namen' });
    expect(allEffects((e) => e.k === 'unlockBuilding' && e.id === 'fundsockel')).toHaveLength(1);
  });

  it('features of table 5.2a are unlocked by the story half, none twice in the same chapter', () => {
    const story = ['expeditions', 'forecast', 'research', 'specialists', 'funken', 'preserve', 'bulkTools', 'trade', 'edicts', 'flood', 'stimmung', 'bedding', 'nightTalks', 'weather', 'rings', 'wunder', 'legacy'];
    const unlocked = allEffects((e) => e.k === 'unlockFeature');
    const ids = unlocked.map((t) => (t.v as { id: string }).id);
    for (const f of story) expect(ids, f).toContain(f);
    for (const f of ['nightModes', 'pressureOverlay', 'sealing', 'gradients', 'stars']) expect(ids, f).not.toContain(f);
    const chapterOf = (where: string): string => /^chapter (\d)/.exec(where)?.[1] ?? (where.startsWith('tut') ? '0' : where);
    const perChapter = unlocked.filter((t) => !t.where.startsWith('ending')).map((t) => chapterOf(t.where) + ':' + (t.v as { id: string }).id);
    expect(dup(perChapter)).toEqual([]);
    for (const en of Object.values(s.endings)) for (const f of ['rings', 'wunder', 'legacy']) expect(en.effects, en.id + ' ' + f).toContainEqual({ k: 'unlockFeature', id: f });
  });

  it('flags come from SharedFlag, faehrte_*, ui_* — or are set and read in the same file', () => {
    const shared = new Set<string>(SHARED_FLAGS);
    const files: Record<string, unknown> = { chapters, dialogues, echos, endings, events, proc, legacyPerks, eide, nodes, specialists, tutorial };
    const set = new Map<string, Set<string>>(); const read = new Map<string, Set<string>>();
    const walk = (file: string, x: unknown): void => {
      if (Array.isArray(x)) { for (const y of x) walk(file, y); return; }
      if (!x || typeof x !== 'object') return;
      const o = x as Record<string, unknown>;
      if (o.k === 'flag' && typeof o.id === 'string') {
        const into = 'op' in o ? set : read;
        if (!into.has(file)) into.set(file, new Set());
        into.get(file)!.add(o.id);
      }
      for (const v of Object.values(o)) walk(file, v);
    };
    for (const [file, data] of Object.entries(files)) walk(file, data);
    const bad: string[] = [];
    for (const [file, ids] of [...set, ...read]) for (const id of ids) {
      if (shared.has(id) || /^faehrte_[a-z]+$/.test(id) || (id.startsWith('ui_') && UI_NOTE_IDS.includes(id.slice(3) as never))) continue;
      if (!(set.get(file)?.has(id) && read.get(file)?.has(id))) bad.push(file + ': ' + id);
    }
    expect(bad).toEqual([]);
    for (const id of SPECIALIST_IDS) expect(has('spec.' + id + '.faehrte.1')).toBe(true);
  });

  it('nothing is missable: every story Echo has a certain source, every dialogue trigger is monotone', () => {
    const sources = new Set<string>();
    for (const t of allEffects((e) => e.k === 'echo')) if (!t.where.startsWith('event ') && !t.where.includes('.choice')) sources.add((t.v as { id: string }).id);
    for (const e of s.echos) if (e.citySite) sources.add(e.id);
    expect(s.echos.filter((e) => !sources.has(e.id)).map((e) => e.id)).toEqual([]);
    for (const d of s.dialogues) for (const r of flatReq(d.trigger)) {
      expect(['not', 'chapterMinutes'], d.id).not.toContain(r.k);
      if (r.k === 'flag') expect(r.max, d.id).toBeUndefined();
    }
    for (const t of reqs) if (t.where.startsWith('faehrte ')) expect(['not', 'chapterMinutes', 'res'], t.where).not.toContain(t.v.k);
  });

  it('Andenken: the twelve ids exist and each comes into the city through a choice or a moment of the story', () => {
    const given = new Set(allEffects((e) => e.k === 'codex' && e.category === 'andenken').map((t) => (t.v as { id: string }).id));
    expect(ANDENKEN_IDS.filter((id) => !given.has(id))).toEqual([]);
  });
});

describe('content-story: specialists, pools, endings, legacy, tutorial', () => {
  it('specialists: chapter, skills 0..5, three Fährte steps with personal Echos, stance', () => {
    const order = ['ilka', 'yaro', 'nuri', 'sunniva', 'tome', 'jorinde', 'odile', 'wenzel'];
    expect(Object.keys(s.specialists).sort()).toEqual([...order].sort());
    for (const sp of Object.values(s.specialists)) {
      for (const k of SKILL_IDS) { expect(sp.skills[k]).toBeGreaterThanOrEqual(0); expect(sp.skills[k]).toBeLessThanOrEqual(5); }
      expect(sp.faehrte.steps).toHaveLength(3);
      sp.faehrte.rewards.forEach((r, i) => expect(r.some((e) => e.k === 'echo' && echoIds.has(e.id) && s.echos.find((x) => x.id === e.id)!.specialist === sp.id), sp.id + ' ' + (i + 1)).toBe(true));
      expect(sp.stance.default).not.toBe(sp.stance.afterFaehrte);
    }
    expect(new Set(Object.values(s.specialists).map((sp) => sp.expeditionTalent)).size).toBe(8);
    expect(s.specialists.ilka.onLeuchtfeuer?.length).toBeGreaterThan(0);
  });

  it('pools: sizes, needs of the Stille, assembly mood for every kind', () => {
    expect(s.pools.pool_k5_stille.needs).toEqual({ building: 'wabensegment', maxLight: 2 });
    for (const p of Object.values(s.pools)) expect(p.size).toBeGreaterThanOrEqual(0);
    for (const k of POOL_KINDS) {
      const m = s.assemblyMood[k];
      for (const en of ENDING_IDS) { expect(m[en], k + ' ' + en).toBeGreaterThanOrEqual(0); expect(m[en], k + ' ' + en).toBeLessThanOrEqual(1); }
    }
  });

  it('endings transform the loop instead of ending it', () => {
    const { morgen, abend, zwielicht, waechter } = s.endings;
    expect(morgen.epilogue).toMatchObject({ sky: 'gold', daemmer: false, night: 'window', windowSeconds: 90, saum: 'bitte', flood: 'none' });
    expect(abend.epilogue).toMatchObject({ sky: 'stars', daemmer: false, darkPressure: 0.75, night: 'cycle', saum: 'flocke', flood: 'sternennacht' });
    expect(zwielicht.epilogue).toMatchObject({ daemmer: true, saum: 'saumlicht', flood: 'flut' });
    expect(waechter.epilogue).toMatchObject({ daemmer: true, kiVoice: false, saum: 'saumlicht' });
    expect(morgen.requires).toBeUndefined(); expect(abend.requires).toBeUndefined();
    expect(flatReq(zwielicht.requires).some((r) => r.k === 'flag' && r.id === 'these_gefunden')).toBe(true);
    expect(flatReq(waechter.requires).some((r) => r.k === 'flag' && r.id === 'und_du')).toBe(true);
    expect(flatReq(waechter.requires).find((r) => r.k === 'flag' && r.id === 'kandela_bindung')).toMatchObject({ min: s.nightTalks.askAt.bindung });
    for (const en of Object.values(s.endings)) expect(has('ending.' + en.id + '.hint')).toBe(true);
    // Bindung reachable: 7 Splittergespräche + up to 2 per Splitter event + 40 Nachtgespräche (≥ 12 without them is not required)
    const splitterTalks = s.dialogues.filter((d) => d.id.startsWith('splitter_'));
    expect(splitterTalks).toHaveLength(7);
    expect(s.nightTalks.askAt.bindung).toBeLessThanOrEqual(19);
  });

  it('Aufholhilfe and »Und was willst du?« are well-known dialogues', () => {
    const auf = s.dialogues.find((d) => d.id === 'aufholhilfe')!;
    expect(auf.choices?.map((c) => c.id)).toEqual(['ja', 'nein']);
    expect(auf.trigger).toBeUndefined();
    const und = s.dialogues.find((d) => d.id === 'und_du')!;
    expect(und.trigger).toBeUndefined();
    for (const id of s.nightTalks.authored) expect(s.dialogues.find((d) => d.id === id)!.trigger, id).toBeUndefined();
  });

  it('Nachleuchten: an authored step per chapter that only sinks; Zehrlicht loss bounded', () => {
    const p = s.nachleuchten.pctByChapter;
    expect(p).toHaveLength(8);
    for (let i = 1; i < p.length; i++) expect(p[i]!).toBeLessThanOrEqual(p[i - 1]!);
    expect(p[0]).toBeLessThanOrEqual(62);
    expect(s.nachleuchten.zehrLossPerLampHour).toBeGreaterThan(0);
    expect(p[7]! - s.nachleuchten.maxZehrLoss).toBeGreaterThan(0);
  });

  it('legacy perks cost 5–40, Eide raise the points', () => {
    for (const p of s.legacyPerks) { expect(p.cost).toBeGreaterThanOrEqual(5); expect(p.cost).toBeLessThanOrEqual(40); }
    for (const e of s.eide) { expect(e.pointsMul).toBeGreaterThan(1); expect(e.mods.length).toBeGreaterThan(0); }
  });

  it('Eid »Ohne Zehrlicht« really puts the Zehrlampe out under the radius rule of 5.3', () => {
    // r = spec.k > 0 ? max(0, spec.k + bonus) : 0 with bonus = (0 + Σ add) × Π(1 + mul): a `mul` alone never touches spec.k.
    const mods = s.eide.find((e) => e.id === 'ohne_zehrlicht')!.mods.filter((m) => m.stat === 'lightRadius' && m.building === 'zehrlampe');
    const helpers = 3;   // Ilka's lead, a Lichtpuls and more: any plausible positive bonus
    const bonus = (helpers + mods.filter((m) => m.op === 'add').reduce((a, m) => a + m.value, 0))
      * mods.filter((m) => m.op === 'mul').reduce((a, m) => a * (1 + m.value), 1);
    const spec = city.buildings.zehrlampe.levels.flatMap((l) => (l.light ? [l.light.core, l.light.bright, l.light.dim] : []));
    expect(spec.length).toBeGreaterThan(0);
    for (const k of spec) expect(k > 0 ? Math.max(0, k + bonus) : 0).toBe(0);
  });

  it('no modifier multiplies a stat that is queried with base 0 (it would be a silent no-op)', () => {
    const base0 = new Set(['lightRadius', 'expCheck', 'zuversicht', 'energyFlat']);
    const all = [
      ...s.legacyPerks.flatMap((p) => p.mods), ...s.eide.flatMap((e) => e.mods),
      ...Object.values(s.endings).flatMap((e) => e.epilogue.mods),
      ...Object.values(s.specialists).flatMap((sp) => [...sp.lead.mods, ...(sp.passive ?? []), ...(sp.onLeuchtfeuer ?? [])]),
    ];
    expect(all.filter((m) => m.op === 'mul' && base0.has(m.stat))).toEqual([]);
  });

  it('tutorial: prompts, UI-note steps, the clock release, first Echo and first expedition early', () => {
    const ids = s.tutorial.map((t) => t.id);
    expect(s.tutorial.filter((t) => t.prompt === 'accent')).toHaveLength(1);
    expect(s.tutorial.filter((t) => t.prompt === 'name')).toHaveLength(1);
    const clocks = s.tutorial.filter((t) => t.effects?.some((e) => e.k === 'clock' && e.hold === false));
    expect(clocks).toHaveLength(1);
    for (const t of s.tutorial) for (const r of flatReq(t.completeWhen)) if (r.k === 'flag') expect(UI_NOTE_IDS.map((u) => 'ui_' + u)).toContain(r.id);
    const echoStep = s.tutorial.findIndex((t) => flatReq(t.completeWhen).some((r) => r.k === 'echos'));
    const expStep = s.tutorial.findIndex((t) => flatReq(t.completeWhen).some((r) => r.k === 'stat' && r.id === 'expeditionsLaunched'));
    expect(echoStep).toBeGreaterThanOrEqual(0); expect(expStep).toBeGreaterThan(echoStep);
    expect(ids.indexOf(clocks[0]!.id)).toBeGreaterThan(expStep);
    expect(s.tutorial[echoStep]!.effects).toContainEqual({ k: 'unlockFeature', id: 'expeditions' });
    expect(s.echos.find((e) => e.citySite === 'start')).toBeDefined();
    const apotheke = nodeById.get('n1_apotheke')!;
    expect(apotheke.durationMin).toBeLessThanOrEqual(2);
  });
});

// ---------------------------------------------------------------------------------------------- story constants (Anhang C.4)
describe('content-story: story constants', () => {
  const all = Object.entries(S);
  it('never contradicts the fixed numbers', () => {
    const rules: [RegExp, string][] = [
      [/\b87\s?%/, 'old share 87 %'], [/\b13\s?%/, 'old share 13 %'], [/siebenundachtzig/i, 'old share 87'],
      [/(?<![+−-])\b(?!58\b)\d{2}\s?% an das Archiv/, 'Archiv share other than 58 %'],
      [/(?<![+−-])\b(?!42\b)\d{2}\s?% an die Lebenden/, 'share of the living other than 42 %'],
      [/\b(?!62\b|38\b|58\b|42\b|71\b|29\b)\d{2}\s?%[^.]{0,40}(Kranz|Einschlag|verfügbar)/i, 'Kranz availability other than 62 / 38 %'],
      [/\b(?!4,1\b|11,3\b)\d+,\d\s?Millionen/, 'population other than 4,1 / 11,3 Millionen'],
      [/Verlöschen\D{0,30}\b(?!03:12)\d{2}:\d{2}/, 'Verlöschen not at 03:12'],
      [/(?<!\d)(?!40 ?212)\d{2} ?\d{3}[^.]{0,30}Antrag/, 'Antrag der Müden other than 40 212'],
      [/\b(?!12 240)\d{1,2} ?\d{3} Dunkelstunden/, 'Dunkelstunden other than 12 240'],
      [/\b(?!31\b)\d{2} Jahre (?:lang )?(?:gewartet|vergangen|im Nebel)/, 'years passed other than 31'],
      [/\b(?!123\b)\d{3} Jahre (?:im )?Dienst/, 'service years other than 123'],
      [/\b(?!6:6)\d:\d\b[^.]{0,20}Rat/, 'council other than 6:6'],
    ];
    const hits: string[] = [];
    for (const [k, t] of all) for (const [re, why] of rules) if (re.test(t)) hits.push(k + ': ' + why);
    expect(hits).toEqual([]);
  });

  it('names the fixed numbers where the story tells them', () => {
    const text = all.map(([, t]) => t).join('\n');
    for (const needle of [/58\s?%/, /62\s?%|zweiundsechzig/i, /03:12/, /4,1 Millionen/, /11,3 Millionen/, /12\s240/, /Sechs zu sechs/, /Einundsiebzig von hundert/]) expect(text, String(needle)).toMatch(needle);
  });
});
