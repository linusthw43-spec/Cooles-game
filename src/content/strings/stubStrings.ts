// FOUNDATION STUB: placeholder strings generated from ids, used by de/city.ts and de/story.ts until the content modules write the real text. app-integration deletes this file.
import { BUILD_CATEGORIES, CODEX_CATEGORIES, RESEARCH_BRANCHES, SPECIALIST_IDS, ENDING_IDS } from '../../core';
import type { CityContent, StoryContent, StringTable } from '../../core';

function label(id: string): string {
  const s = id.replace(/_/g, ' ').replace(/ae/g, 'ä').replace(/oe/g, 'ö').replace(/ue/g, 'ü');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function makeCityStrings(c: CityContent): StringTable {
  const s: StringTable = {};
  for (const cat of BUILD_CATEGORIES) s['cat.' + cat] = label(cat);
  for (const br of RESEARCH_BRANCHES) s['branch.' + br] = label(br);
  for (const def of Object.values(c.buildings)) {
    s['building.' + def.id + '.name'] = label(def.id);
    s['building.' + def.id + '.desc'] = label(def.id) + ': ein Gebäude der Stadt.';
    if (def.levels.length > 1) s['building.' + def.id + '.lv2'] = 'Mehr Masse, mehr Licht.';
    if (def.levels.length > 2) s['building.' + def.id + '.lv3'] = 'Kronenlicht in der Akzentfarbe.';
  }
  for (const d of Object.values(c.districts)) {
    s['district.' + d.id + '.name'] = label(d.id);
    s['district.' + d.id + '.desc'] = 'Ein Bezirk von Nimmernacht.';
    s['district.' + d.id + '.rule'] = 'Grundregeln.';
    s['altfeuer.' + d.id + '.name'] = 'Altfeuer ' + d.altfeuer.nr;
  }
  for (const l of Object.values(c.landmarks)) {
    s['landmark.' + l.id + '.name'] = label(l.id);
    s['landmark.' + l.id + '.ruin'] = 'Hier stand einmal etwas Großes.';
    for (const p of ['a', 'b']) {
      s['landmark.' + l.id + '.' + p + '.name'] = label(l.id) + ' ' + p.toUpperCase();
      s['landmark.' + l.id + '.' + p + '.desc'] = 'Bestimmung ' + p.toUpperCase() + '.';
    }
  }
  for (const m of Object.values(c.megaprojects)) {
    s['mega.' + m.id + '.name'] = label(m.id);
    s['mega.' + m.id + '.desc'] = 'Ein Großprojekt.';
    m.stages.forEach((st, i) => {
      s['mega.' + m.id + '.stage.' + (i + 1)] = 'Stufe ' + (i + 1);
      if (st.requires) s['mega.' + m.id + '.deed.' + (i + 1)] = 'Eine Tat für Stufe ' + (i + 1) + '.';
    });
  }
  for (const r of c.research) {
    s['research.' + r.id + '.name'] = label(r.id);
    s['research.' + r.id + '.desc'] = 'Etwas wird wiedergefunden.';
  }
  for (const e of c.edicts) {
    s['edict.' + e.id + '.name'] = label(e.id);
    s['edict.' + e.id + '.desc'] = 'Ein Erlass oder Brauch.';
  }
  for (const p of c.praegungen) {
    s['praegung.' + p.id + '.name'] = label(p.id);
    s['praegung.' + p.id + '.desc'] = 'Eine Prägung.';
  }
  for (const a of c.achievements) {
    s['ach.' + a.id + '.name'] = label(a.id);
    s['ach.' + a.id + '.desc'] = 'Ein Erfolg.';
  }
  c.ranks.forEach((_, i) => { s['rank.' + i + '.title'] = 'Rang ' + i; });
  for (const v of c.verbuende) s['verbund.' + v.id + '.name'] = label(v.id);
  for (const a of c.accents) s['accent.' + a.id] = label(a.id);
  for (const k of ['base', 'nahrung', 'wasser', 'vielfalt', 'wohnen', 'enge', 'licht', 'strahlend', 'dunkel', 'gruen', 'kultur', 'rauch', 'klinik', 'kantine', 'schule', 'arbeit', 'ereignisse', 'erlasse']) s['z.' + k] = label(k);
  for (const k of Object.keys(c.balance.rank.lk)) s['lk.' + k] = label(k);
  return s;
}

export function makeStoryStrings(c: StoryContent): StringTable {
  const s: StringTable = {};
  c.chapters.forEach((ch) => {
    s['chapter.' + ch.chapter + '.title'] = ch.chapter === 0 ? 'Prolog' : 'Kapitel ' + ch.chapter;
    s['chapter.' + ch.chapter + '.intro'] = 'Es beginnt.';
    s['chapter.' + ch.chapter + '.outro'] = 'Es ist getan.';
    for (const g of ch.gates) s['chapter.' + ch.chapter + '.gate.' + g.id] = 'Ziel: ' + label(g.id);
  });
  for (const sp of ['ki', 'erzaehler', 'bewohner', 'elin', ...SPECIALIST_IDS]) s['speaker.' + sp] = sp === 'ki' ? '{KI}' : label(sp);
  for (const d of c.dialogues) {
    for (let i = 1; i <= d.lines; i++) s['dlg.' + d.id + '.' + i] = '{Titel}, hier spricht {KI}. (' + d.id + ' ' + i + ')';
    for (const ch of d.choices ?? []) s['dlg.' + d.id + '.choice.' + ch.id] = label(ch.id);
  }
  for (const e of c.echos) {
    s['echo.' + e.id + '.title'] = 'Echo ' + e.id;
    s['echo.' + e.id + '.place'] = 'Irgendwo in {Stadt}';
    s['echo.' + e.id + '.body'] = 'Eine Stimme aus der Nacht des Verlöschens.';
  }
  for (const th of ['A', 'B', 'C', 'D', 'E', 'F', 'P']) s['thread.' + th] = 'Faden ' + th;
  for (const sp of Object.values(c.specialists)) {
    s['spec.' + sp.id + '.name'] = label(sp.id);
    for (const k of ['role', 'bio', 'quote', 'lead', 'talent', 'faehrte.1', 'faehrte.2', 'faehrte.3']) s['spec.' + sp.id + '.' + k] = label(sp.id) + ' ' + k;
    for (const en of ENDING_IDS) for (const n of [1, 2]) s['assembly.' + sp.id + '.' + en + '.' + n] = label(sp.id) + ' spricht für ' + label(en) + '.';
  }
  for (const n of c.nodes) {
    s['node.' + n.id + '.name'] = label(n.id.replace(/^n\d+_/, ''));
    s['node.' + n.id + '.desc'] = 'Ein Ort im Dunkel.';
  }
  for (const e of c.events) {
    s['ev.' + e.id + '.title'] = label(e.id);
    s['ev.' + e.id + '.intro'] = '{Anführer} bleibt stehen. {KI} flüstert im Funk.';
    if (e.kind === 'template') {
      s['ev.' + e.id + '.intro@morgen'] = '{Anführer} blinzelt ins Gold.';
      s['ev.' + e.id + '.intro@abend'] = '{Anführer} sieht zu den Sternen.';
    }
    for (const o of e.options) {
      s['ev.' + e.id + '.' + o.id + '.label'] = 'Wahl ' + o.id.toUpperCase();
      s['ev.' + e.id + '.' + o.id + '.ok'] = 'Es gelingt.';
      if (o.check) s['ev.' + e.id + '.' + o.id + '.fail'] = 'Es misslingt.';
      for (const r of o.rolled ?? []) s['ev.' + e.id + '.' + o.id + '.' + r.key] = 'Ausgang: ' + r.key + '.';
    }
  }
  for (const o of c.proc.ortstypen) s['proc.ort.' + o.key] = label(o.key);
  for (const k of [...c.proc.adjektive, ...c.proc.zustaende, ...c.proc.begegnungen, ...c.proc.komplikationen]) s[k] = label(k.split('.').slice(1).join(' '));
  for (const f of c.proc.fensterbitten) s[f.key] = 'Eine Bitte im Fenster.';
  for (const [kind, n] of [['rolle', c.proc.alltag.rollen], ['moment', c.proc.alltag.momente], ['detail', c.proc.alltag.details], ['geste', c.proc.alltag.gesten]] as const) {
    for (let i = 0; i < n; i++) s['alltag.' + kind + '.' + i] = label(kind) + ' ' + i;
  }
  for (const en of Object.values(c.endings)) {
    s['ending.' + en.id + '.name'] = label(en.id);
    s['ending.' + en.id + '.summary'] = 'Ein Ende.';
    s['ending.' + en.id + '.hint'] = 'Für diesen Platz fehlt noch etwas.';
    s['ending.' + en.id + '.text.1'] = 'Die Stadt hält den Atem an.';
    s['ending.' + en.id + '.last'] = 'Und das Licht bleibt.';
  }
  for (const p of c.legacyPerks) { s['perk.' + p.id + '.name'] = label(p.id); s['perk.' + p.id + '.desc'] = 'Ein Vermächtnis.'; }
  for (const e of c.eide) { s['eid.' + e.id + '.name'] = label(e.id); s['eid.' + e.id + '.desc'] = 'Ein Eid.'; }
  for (const t of c.tutorial) s['tut.' + t.id] = 'Schritt: ' + label(t.id);
  for (const g of c.ambient.geruechte) for (const k of g.keys) s[k] = 'Man erzählt sich etwas.';
  for (let i = 0; i < c.ambient.ruinNotes; i++) s['ruin.note.' + i] = 'Eine Notiz an der Wand.';
  for (const k of ['kapitel_0', 'ende_morgen', 'ende_abend']) s['chronik.' + k] = 'Tag {n}: ' + label(k);
  for (const cat of CODEX_CATEGORIES) for (const id of c.codex[cat]) { s['codex.' + cat + '.' + id + '.name'] = label(id); s['codex.' + cat + '.' + id + '.desc'] = 'Ein Eintrag im Wachbuch.'; }
  return s;
}
