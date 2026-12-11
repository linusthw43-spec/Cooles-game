// Cross-content suite (ARCHITECTURE 5.2a, owner app-integration): the joins between the city half and the story half,
// checked on the assembled real ContentDB.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BLUEPRINT_IDS, BUILDING_IDS, FEATURE_IDS, POOL_IDS, SHARED_FLAGS } from '../../src/core';
import type { BuildingId, Effect, FeatureId, NodeId, Requirement } from '../../src/core';
import { content } from '../../src/content';
import { duplicateKeys } from '../../src/content/strings';

const ROOT = resolve(__dirname, '..', '..');
function readdirRecursive(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? readdirRecursive(p) : [p]; });
}

/** Where an effect comes from, with the chapter in which a player can first meet it. */
interface Site { src: string; chapter: number; effect: Effect }

const nodeById = new Map(content.nodes.map((n) => [n.id, n] as const));
const eventChapter = new Map<string, number>();
for (const n of content.nodes) for (const e of n.events) eventChapter.set(e, Math.min(eventChapter.get(e) ?? 99, n.chapter));

/** Every effect of the content with its source and chapter. */
function allEffects(): Site[] {
  const out: Site[] = [];
  const add = (src: string, chapter: number, list: readonly Effect[] | undefined): void => { for (const effect of list ?? []) out.push({ src, chapter, effect }); };
  content.chapters.forEach((c, i) => { add(`chapter ${i} onStart`, i, c.onStart); add(`chapter ${i} onComplete`, i, c.onComplete); });
  for (const s of content.tutorial) add(`tutorial ${s.id}`, 0, s.effects);
  for (const n of content.nodes) add(`node ${n.id}`, n.chapter, n.rewards);
  for (const ev of content.events) {
    const ch = eventChapter.get(ev.id) ?? 8;
    for (const o of ev.options) {
      add(`event ${ev.id}.${o.id}`, ch, o.ok);
      add(`event ${ev.id}.${o.id} fail`, ch, o.fail);
      for (const r of o.rolled ?? []) add(`event ${ev.id}.${o.id} ${r.key}`, ch, r.effects);
    }
  }
  for (const r of content.research) add(`research ${r.id}`, r.tier, r.effects);
  for (const mp of Object.values(content.megaprojects)) mp.stages.forEach((s, i) => add(`megaproject ${mp.id}.${i + 1}`, mp.chapter, s.effects));
  content.ranks.forEach((r, i) => add(`rank ${i}`, 0, r.effects));
  for (const a of content.achievements) add(`achievement ${a.id}`, 0, a.reward);
  for (const d of content.dialogues) {
    add(`dialogue ${d.id}`, d.chapter ?? 0, d.onShown);
    for (const c of d.choices ?? []) add(`dialogue ${d.id}.${c.id}`, d.chapter ?? 0, c.effects);
  }
  for (const e of Object.values(content.endings)) add(`ending ${e.id}`, 8, e.effects);
  for (const p of content.legacyPerks) add(`perk ${p.id}`, 0, p.effects);
  for (const l of Object.values(content.landmarks)) for (const p of [l.purposes.a, l.purposes.b]) add(`landmark ${l.id}`, 0, p.effects);
  for (const s of Object.values(content.specialists)) s.faehrte.rewards.forEach((r, i) => add(`faehrte ${s.id}.${i + 1}`, s.chapter, r));
  add('quelle reward', 4, content.balance.quelle.reward);
  add('quelle bedReward', 5, content.balance.quelle.bedReward);
  return out;
}

/** Every requirement of the content with its source. */
function allRequirements(): { src: string; req: Requirement }[] {
  const out: { src: string; req: Requirement }[] = [];
  const add = (src: string, req: Requirement | undefined): void => {
    if (!req) return;
    out.push({ src, req });
    if (req.k === 'all' || req.k === 'any') for (const r of req.of) add(src, r);
    if (req.k === 'not') add(src, req.of);
  };
  content.chapters.forEach((c, i) => { for (const g of c.gates) add(`chapter ${i} gate ${g.id}`, g.req); });
  for (const mp of Object.values(content.megaprojects)) { add(`megaproject ${mp.id}`, mp.requires); mp.stages.forEach((s, i) => add(`megaproject ${mp.id}.${i + 1}`, s.requires)); }
  for (const r of content.research) add(`research ${r.id}`, r.gate);
  for (const a of content.achievements) add(`achievement ${a.id}`, a.req);
  for (const b of Object.values(content.buildings)) add(`building ${b.id}`, b.unlockWhen);
  for (const e of content.edicts) add(`edict ${e.id}`, e.requires);
  for (const n of content.nodes) add(`node ${n.id}`, n.requires);
  for (const d of content.dialogues) { add(`dialogue ${d.id}`, d.trigger); for (const c of d.choices ?? []) add(`dialogue ${d.id}.${c.id}`, c.requires); }
  for (const e of Object.values(content.endings)) add(`ending ${e.id}`, e.requires);
  for (const s of content.tutorial) add(`tutorial ${s.id}`, s.completeWhen);
  for (const s of Object.values(content.specialists)) s.faehrte.steps.forEach((r, i) => add(`faehrte ${s.id}.${i + 1}`, r));
  for (const ev of content.events) for (const o of ev.options) add(`event ${ev.id}.${o.id}`, o.requires);
  return out;
}

const EFFECTS = allEffects();
const REQUIREMENTS = allRequirements();
const critical = (id: NodeId): boolean => nodeById.get(id)?.critical === true;

describe('cross-content joins (ARCHITECTURE 5.2a)', () => {
  it('the string tables of the five owners do not overlap', () => {
    expect(duplicateKeys()).toEqual([]);
  });

  it('every research blueprint is granted exactly once, on a critical node no later than the research tier', () => {
    const grants = new Map<string, Site[]>();
    for (const s of EFFECTS) if (s.effect.k === 'blueprint' && s.src.startsWith('node ')) grants.set(s.effect.id, [...(grants.get(s.effect.id) ?? []), s]);
    for (const r of content.research) {
      if (!r.blueprint) continue;
      const sites = grants.get(r.blueprint) ?? [];
      expect(sites.length, `${r.id} needs ${r.blueprint}`).toBe(1);
      const node = nodeById.get(sites[0]!.src.slice(5) as NodeId)!;
      if (r.blueprint !== 'bp_dachgaerten' && !r.blueprint.startsWith('bp_zier_')) expect(node.critical, `${r.blueprint} on ${node.id}`).toBe(true);
      expect(node.chapter, `${r.blueprint} on ${node.id} (chapter ${node.chapter}) for ${r.id} (tier ${r.tier})`).toBeLessThanOrEqual(r.tier);
    }
  });

  it('every blueprint id is reachable: named by research, granted by the story, or a Zierplan', () => {
    const known = new Set<string>([...content.research.flatMap((r) => (r.blueprint ? [r.blueprint] : [])), ...EFFECTS.flatMap((s) => (s.effect.k === 'blueprint' ? [s.effect.id] : []))]);
    for (const id of BLUEPRINT_IDS) expect(known.has(id) || id.startsWith('bp_zier_'), id).toBe(true);
  });

  it('every building has exactly one way to be unlocked', () => {
    const unlockers = new Map<BuildingId, string[]>();
    for (const s of EFFECTS) {
      if (s.effect.k !== 'unlockBuilding') continue;
      // repeated unlocks by endings or perks are harmless re-grants; what counts are the first sources a player meets
      if (s.src.startsWith('ending ') || s.src.startsWith('perk ')) continue;
      unlockers.set(s.effect.id, [...(unlockers.get(s.effect.id) ?? []), s.src]);
    }
    const problems: string[] = [];
    for (const id of BUILDING_IDS) {
      const def = content.buildings[id];
      const by = unlockers.get(id) ?? [];
      const ways = (def.startUnlocked ? 1 : 0) + (def.unlockWhen ? 1 : 0) + (def.placement === 'fixed' ? 1 : 0) + by.length;
      if (ways === 0) problems.push(`${id}: never unlocked`);
      else if (by.length > 1) problems.push(`${id}: unlocked by ${by.join(', ')}`);
      else if (def.startUnlocked && by.length > 0) problems.push(`${id}: startUnlocked and unlocked by ${by.join(', ')}`);
    }
    expect(problems).toEqual([]);
  });

  it('the story unlocks its buildings (hausboot, labor, zehrlampe, schwellenhaus, garten_der_namen, fundsockel), research does not', () => {
    for (const id of ['hausboot', 'labor', 'zehrlampe', 'schwellenhaus', 'garten_der_namen', 'fundsockel'] as const) {
      expect(content.buildings[id].startUnlocked ?? false, id).toBe(false);
      const sites = EFFECTS.filter((s) => s.effect.k === 'unlockBuilding' && s.effect.id === id);
      expect(sites.length, id).toBeGreaterThan(0);
      expect(sites.some((s) => s.src.startsWith('research ')), id).toBe(false);
    }
    expect(content.chapters[7]!.onStart.some((e) => e.k === 'unlockBuilding' && e.id === 'schwellenhaus')).toBe(true);
    expect(content.chapters[1]!.onComplete.some((e) => e.k === 'unlockBuilding' && e.id === 'garten_der_namen')).toBe(true);
  });

  it('every feature is unlocked somewhere and never twice in the same chapter', () => {
    const byFeature = new Map<FeatureId, Site[]>();
    for (const s of EFFECTS) if (s.effect.k === 'unlockFeature') byFeature.set(s.effect.id, [...(byFeature.get(s.effect.id) ?? []), s]);
    for (const id of FEATURE_IDS) {
      const sites = (byFeature.get(id) ?? []).filter((s) => !s.src.startsWith('ending ') && !s.src.startsWith('perk '));
      // the three features of the endless game are opened by every ending (sim-narrative grants them as well)
      if (sites.length === 0 && ['rings', 'wunder', 'legacy'].includes(id)) continue;
      expect(sites.length, `${id} is never unlocked`).toBeGreaterThan(0);
      const story = sites.filter((s) => s.src.startsWith('chapter ') || s.src.startsWith('tutorial '));
      const chapters = story.map((s) => s.chapter);
      expect(new Set(chapters).size, `${id} unlocked twice in one chapter: ${story.map((s) => s.src).join(', ')}`).toBe(chapters.length);
    }
  });

  it('every resident pool is opened by some effect, and every pool effect names a pool that exists', () => {
    const opened = new Set<string>();
    for (const s of EFFECTS) if (s.effect.k === 'pool') { opened.add(s.effect.id); expect(content.pools[s.effect.id], `${s.src}: ${s.effect.id}`).toBeDefined(); }
    for (const id of POOL_IDS) expect(opened.has(id), `${id} is never opened`).toBe(true);
  });

  it('megaproject deeds name critical nodes, existing research and shared flags', () => {
    const research = new Set(content.research.map((r) => r.id));
    const shared = new Set<string>(SHARED_FLAGS);
    for (const mp of Object.values(content.megaprojects)) {
      for (const [i, st] of mp.stages.entries()) {
        const walk = (r: Requirement | undefined): void => {
          if (!r) return;
          if (r.k === 'all' || r.k === 'any') { r.of.forEach(walk); return; }
          if (r.k === 'not') { walk(r.of); return; }
          if (r.k === 'node') { expect(nodeById.has(r.id), `${mp.id}.${i + 1}: ${r.id}`).toBe(true); expect(critical(r.id), `${mp.id}.${i + 1}: ${r.id} critical`).toBe(true); }
          if (r.k === 'research') expect(research.has(r.id), `${mp.id}.${i + 1}: ${r.id}`).toBe(true);
          if (r.k === 'flag') expect(shared.has(r.id) || r.id.startsWith('faehrte_') || r.id.startsWith('ui_'), `${mp.id}.${i + 1}: flag ${r.id}`).toBe(true);
        };
        walk(st.requires);
        expect(st.cost.datenkerne ?? 0, `${mp.id}.${i + 1} costs Datenkerne`).toBe(0);
      }
    }
  });

  it('every node and research named by any requirement exists', () => {
    const research = new Set(content.research.map((r) => r.id));
    for (const { src, req } of REQUIREMENTS) {
      if (req.k === 'node') expect(nodeById.has(req.id), `${src}: node ${req.id}`).toBe(true);
      if (req.k === 'research') expect(research.has(req.id), `${src}: research ${req.id}`).toBe(true);
      if (req.k === 'megaproject') expect(content.megaprojects[req.id], `${src}: ${req.id}`).toBeDefined();
    }
  });

  it('chapter gates are satisfiable with the content of that chapter', () => {
    content.chapters.forEach((c, i) => {
      for (const g of c.gates) {
        const walk = (r: Requirement): void => {
          if (r.k === 'all' || r.k === 'any') { r.of.forEach(walk); return; }
          if (r.k === 'node') { const n = nodeById.get(r.id)!; expect(n.critical, `chapter ${i} gate ${g.id}: ${r.id} critical`).toBe(true); expect(n.chapter, `chapter ${i} gate ${g.id}: ${r.id}`).toBeLessThanOrEqual(i); }
          if (r.k === 'megaproject') { const mp = content.megaprojects[r.id]; expect(mp.kind).toBe('chapter'); expect(mp.chapter, `chapter ${i} gate ${g.id}: ${r.id}`).toBeLessThanOrEqual(i); }
          if (r.k === 'splitter') {
            const guaranteed = (s: Site): boolean => s.src.startsWith('chapter ') || (s.src.startsWith('node ') && critical(s.src.slice(5) as NodeId));
            const splitter = EFFECTS.filter((s) => s.effect.k === 'splitter' && s.chapter <= i && guaranteed(s) && !(s.src.endsWith('onComplete') && s.chapter === i)).length;
            expect(splitter, `chapter ${i} gate ${g.id}: Splitter on critical nodes up to chapter ${i}`).toBeGreaterThanOrEqual(r.min);
          }
        };
        walk(g.req);
      }
    });
  });

  it('Datenkern ledger: story research up to each chapter never needs more Datenkerne than the critical nodes up to it give', () => {
    const fromNodes = (ch: number): number => content.nodes.filter((n) => n.critical && n.chapter <= ch).reduce((s, n) => s + (n.loot.datenkerne ?? 0) + n.rewards.reduce((a, e) => a + (e.k === 'res' ? (e.bundle.datenkerne ?? 0) : 0), 0), 0);
    for (let ch = 1; ch < content.chapters.length; ch++) {
      const need = content.research.filter((r) => r.story && r.tier <= ch).reduce((s, r) => s + (r.datenkerne ?? 0), 0);
      expect(fromNodes(ch), `chapter ${ch}: story research needs ${need}`).toBeGreaterThanOrEqual(need);
    }
  });

  it('expedition time budget: critical nodes stay inside the tier caps and 60 % of the chapter target', () => {
    const caps = [8, 8, 15, 20, 22, 23, 30, 30];
    const target = content.balance.chapterTargetMinutes;
    for (let ch = 0; ch < content.chapters.length; ch++) {
      const crit = content.nodes.filter((n) => n.critical && n.chapter === ch);
      for (const n of crit) expect(n.durationMin, n.id).toBeLessThanOrEqual(caps[n.tier] ?? 30);
      const sum = crit.reduce((s, n) => s + n.durationMin, 0);
      if (target[ch] !== undefined && target[ch]! > 0) expect(sum, `chapter ${ch}`).toBeLessThanOrEqual(0.6 * target[ch]!);
    }
  });

  it('flags: content only sets or reads shared flags, faehrte_* and ui_* (or a flag the same table both sets and reads)', () => {
    const shared = new Set<string>(SHARED_FLAGS);
    const set = new Set<string>();
    for (const s of EFFECTS) if (s.effect.k === 'flag') set.add(s.effect.id);
    const read = new Set<string>();
    for (const { req } of REQUIREMENTS) if (req.k === 'flag') read.add(req.id);
    const ok = (id: string): boolean => shared.has(id) || id.startsWith('faehrte_') || id.startsWith('ui_') || (set.has(id) && read.has(id));
    expect([...read].filter((id) => !ok(id))).toEqual([]);
  });

  it('every counter named in a requirement is written by a simulation system', () => {
    // a counter is written where its id appears as a string literal in src/sim (kernel counters.ts, or a system that
    // bumps its own counter); per-district counters appear as their prefix followed by a dot
    const source = readdirRecursive(join(ROOT, 'src', 'sim')).filter((f) => f.endsWith('.ts')).map((f) => readFileSync(f, 'utf8')).join('\n');
    const missing = new Set<string>();
    for (const { src, req } of REQUIREMENTS) {
      if (req.k !== 'stat') continue;
      const dot = req.id.indexOf('.');
      const needle = dot > 0 ? req.id.slice(0, dot + 1) : req.id;
      const written = dot > 0 ? ['\'', '`', '"'].some((q) => source.includes(q + needle)) : new RegExp(`\\b${needle}\\b`).test(source);
      if (!written) missing.add(`${req.id} (${src})`);
    }
    expect([...missing].sort()).toEqual([]);
  });

  it('Andenken named by effects exist in the codex', () => {
    const andenken = new Set(content.codex.andenken);
    for (const s of EFFECTS) if (s.effect.k === 'codex' && s.effect.category === 'andenken') expect(andenken.has(s.effect.id), `${s.src}: ${s.effect.id}`).toBe(true);
    for (const s of EFFECTS) if (s.effect.k === 'codex') expect(content.codex[s.effect.category].includes(s.effect.id), `${s.src}: ${s.effect.category}/${s.effect.id}`).toBe(true);
  });

  it('every echo with a city site of the start exists exactly once (the prologue Echo)', () => {
    expect(content.echos.filter((e) => e.citySite === 'start').length).toBe(1);
  });
});
