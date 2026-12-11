// Life layer entry (ARCHITECTURE 14.5, 14.6): citizens, drones, convoys, boats and trains, beams, particles, pickups,
// Schemen, Quellen, the visible edicts and Andenken of the life-fx column, and the ending set pieces. Everything is
// cosmetic, derived from state through RenderContext / SimView, pooled and instanced; randomness only from rc.rng.
import * as THREE from 'three';
import { DAY_TICKS, MAP_H, MAP_W, PHASE_START } from '../../core/constants';
import { footprintRect } from '../../core/grid';
import { DISTRICTS } from '../../core/ids';
import type { DistrictId } from '../../core/ids';
import type { Rng } from '../../core/rng';
import type { SimEvent } from '../../core/events';
import type { FrameInfo, QualityConfig, RenderContext, RenderLayer } from '../shared';
import { RENDER_ORDER } from '../shared';
import { AGENT_MESHES, SPRITE_CHANNELS, lifePlan } from './budget';
import type { AgentMeshId, LifePlan, SpriteChannel } from './budget';
import { Crowd, ROLE_CART, ROLE_CHILD, ROLE_LIGHT, ROLE_WALKER } from './crowd';
import { Particles, RING_BOW, RING_DONE, RING_PULSE, RING_REVEAL, RING_WAECHTER, Rings } from './effects';
import type { SpriteSink } from './effects';
import { AgentBatch, BeamBatch, SpriteBatch, createMaterials } from './gpu';
import { scanCity, emptyScan } from './scan';
import type { Site } from './scan';
import { SK } from './shaders';
import { SHAPE_CART, SHAPE_FOX, citizenShape, convoyShape, droneShape, propShape, trainShape } from './shapes';
import { StreetNet } from './streets';
import { Boats, Convoys, Drones, Trains, drawBanner } from './traffic';

const SPRITE_ORDER: Record<SpriteChannel, number> = {
  sparks: RENDER_ORDER.particles, atmos: RENDER_ORDER.particles, pickups: RENDER_ORDER.glow, schemen: RENDER_ORDER.agents + 1,
  fireflies: RENDER_ORDER.glow, rings: RENDER_ORDER.glow, ending: RENDER_ORDER.glow,
};
const COATS = [0.3, 0.22, 0.17, 0.17, 0.22, 0.3, 0.3, 0.29, 0.22, 0.27, 0.17, 0.21, 0.19, 0.26, 0.24, 0.33, 0.25, 0.15];
const FLAG_LIGHT = 1, FLAG_WALK = 4, FLAG_HOLD = 8, FLAG_PENNANT = 2;
const TICK = (p01: number): number => p01 * DAY_TICKS;
const WAECHTER_TICKS: readonly number[] = [1560, 1760, 1960];   // three pulses from the fog every night
const RING_KINDS = { ring: SK.ring, bow: SK.bow };
const ABEND_CHRONIK = 'ende_abend';

/** A sprite channel: forwards to its batch until the channel's own cap is reached. */
class Channel implements SpriteSink {
  n = 0;
  constructor(public batch: SpriteBatch | null, public cap: number) {}
  push(x: number, y: number, z: number, size: number, r: number, g: number, b: number, alpha: number, kind: number, phase: number, param: number, minPx: number): void {
    if (!this.batch || this.n >= this.cap) return;
    this.n++;
    this.batch.push(x, y, z, size, r, g, b, alpha, kind, phase, param, minPx);
  }
}

interface QuelleView { x: number; z: number; strength: number; mode: 'offen' | 'lichtquell' | 'schlafstatt'; progress: number; holding: boolean }

export function createLifeLayer(rc: RenderContext): RenderLayer {
  const uPxK = { value: 900 };
  const mats = createMaterials({ shared: rc.uniforms, uPxK });
  const shapes = { citizens: citizenShape(), drones: droneShape(), trains: trainShape(), convoy: convoyShape(), props: propShape() };
  let quality: QualityConfig = rc.quality;
  let plan: LifePlan = lifePlan(quality);
  let agents = {} as Record<AgentMeshId, AgentBatch>;
  let sprites: SpriteBatch[] = [];
  let beams: BeamBatch | null = null;
  const channels = {} as Record<SpriteChannel, Channel>;
  for (const c of SPRITE_CHANNELS) channels[c] = new Channel(null, 0);
  let sparks = new Particles(1);
  let atmos = new Particles(1);

  const crowd = new Crowd(600);
  const drones = new Drones(120);
  const convoys = new Convoys();
  const boats = new Boats();
  const trains = new Trains();
  const rings = new Rings();
  const net = new StreetNet();
  const scan = emptyScan();

  let rng: Rng = rc.rng('life');
  const rnd = (): number => rng.next();
  const chunkOn = new Uint8Array(64);
  const visible = (x: number, z: number): boolean => {
    const cx = Math.floor(x / 16), cz = Math.floor(z / 16);
    if (cx < 0 || cz < 0 || cx > 7 || cz > 7) return cx >= -1 && cz >= -1 && cx <= 8 && cz <= 8;   // convoys leave the map edge
    return chunkOn[cz * 8 + cx] === 1;
  };
  const accent = new Float32Array((DISTRICTS.length + 1) * 3);
  const lampOf = (cell: number, out: Float32Array, o: number): void => {
    const d = rc.game.view.derived.world.district[cell] ?? 0;
    // warm amber, a quarter of the district's light colour
    out[o] = 1.0 * 0.75 + accent[d * 3] * 0.25;
    out[o + 1] = 0.62 * 0.75 + accent[d * 3 + 1] * 0.25;
    out[o + 2] = 0.28 * 0.75 + accent[d * 3 + 2] * 0.25;
  };
  const targets = new Int32Array(4);
  const tmpV2 = new THREE.Vector2();

  // ---- cached state (refreshed on events, throttled; never per frame)
  let time = 0;
  let scanDirty = true, netDirty = true, pickupsDirty = true, quellenAt = -1e9, schemenAt = -1e9, ambientAt = -1e9;
  let lastScan = -1e9, lastNet = -1e9;
  let lightVersion = -1;
  let pickups = new Float32Array(0);          // x, z, kind, id
  let pickupCount = 0;
  let quellen: QuelleView[] = [];
  const schemen = new Float32Array(96 * 4);   // x, z, facing x, facing z
  let schemenCount = 0;
  const fireflies = new Float32Array(240 * 2);
  let fireflyCount = 0;
  let looks: ReadonlySet<string> = new Set();
  const ankerRect = { x: 0, z: 0, w: 0, d: 0 };
  const ambient = { chapter: 0, fuchs: false, dunkelstunde: false, flood: false, storm: false, anker: null as null | typeof ankerRect, schleife: 0, ending: null as null | string, daemmer: true, echos: 0, morgenP: 0, nightWindow: false };
  let abendNight = -1;                         // day whose night the Echos walk as light (Abend ending); -2 = none
  let abendLive = false;                       // the ending was chosen while this layer was running
  const ignitions: { x: number; z: number; t: number }[] = [];
  let lastTickInDay = 0;
  let emitAcc = 0;

  // ---- batches
  function buildBatches(): void {
    disposeBatches();
    plan = lifePlan(quality);
    agents = {
      citizens: new AgentBatch(shapes.citizens, mats.agent, plan.agents.citizens),
      drones: new AgentBatch(shapes.drones, mats.agent, plan.agents.drones),
      trains: new AgentBatch(shapes.trains, mats.agent, plan.agents.trains),
      convoy: new AgentBatch(shapes.convoy, mats.agent, plan.agents.convoy),
      props: new AgentBatch(shapes.props, mats.agent, plan.agents.props),
    };
    for (const id of AGENT_MESHES) rc.groups.life.add(agents[id].mesh);
    sprites = plan.sprites.map((s) => new SpriteBatch(mats.sprite, s.cap, SPRITE_ORDER[s.channels[0]]));
    for (const c of SPRITE_CHANNELS) { channels[c].batch = null; channels[c].cap = 0; }
    plan.sprites.forEach((s, i) => { for (const c of s.channels) { channels[c].batch = sprites[i]; channels[c].cap = plan.channelCap[c]; } });
    for (const s of sprites) rc.groups.fx.add(s.mesh);
    beams = new BeamBatch(mats.beam, plan.beams);
    rc.groups.fx.add(beams.mesh);
    sparks = new Particles(plan.channelCap.sparks);
    atmos = new Particles(plan.channelCap.atmos);
  }
  function disposeBatches(): void {
    for (const id of AGENT_MESHES) agents[id]?.dispose();
    for (const s of sprites) s.dispose();
    beams?.dispose();
    sprites = [];
    beams = null;
  }

  // ---- refresh from state
  function refreshAccents(): void {
    const city = rc.accentColor(null);
    accent[0] = ((city >> 16) & 255) / 255; accent[1] = ((city >> 8) & 255) / 255; accent[2] = (city & 255) / 255;
    DISTRICTS.forEach((d, i) => {
      const c = rc.accentColor(d);
      accent[(i + 1) * 3] = ((c >> 16) & 255) / 255;
      accent[(i + 1) * 3 + 1] = ((c >> 8) & 255) / 255;
      accent[(i + 1) * 3 + 2] = (c & 255) / 255;
    });
  }
  function doScan(): void {
    scanCity(rc.game.view, scan);
    looks = rc.edictLooks();
    refreshAccents();
    scanDirty = false;
    lastScan = time;
    netDirty = true;
    // greenery for the fireflies: a stable, spread-out sample
    fireflyCount = 0;
    const cap = Math.min(240, plan.channelCap.fireflies);
    if (cap > 0 && scan.greenCount > 0) {
      const step = Math.max(1, scan.greenCount / cap);
      for (let k = 0; k < scan.greenCount && fireflyCount < cap; k += step) {
        const c = scan.green[Math.floor(k)];
        fireflies[fireflyCount * 2] = (c % MAP_W) + 0.5;
        fireflies[fireflyCount * 2 + 1] = Math.floor(c / MAP_W) + 0.5;
        fireflyCount++;
      }
    }
  }
  function doNet(): void {
    const view = rc.game.view;
    net.build(view.derived.world.terrain, view.derived.light.level, view.derived.light.explored, scan.marks);
    netDirty = false;
    lastNet = time;
    lightVersion = view.derived.light.version;
  }
  function doPickups(): void {
    const list = rc.game.view.state.pickups.list;
    const explored = rc.game.view.derived.light.explored;
    if (pickups.length < list.length * 4) pickups = new Float32Array(Math.max(64, list.length * 4 * 2));
    let n = 0;
    for (const p of list) {
      if (p.x < 0 || p.y < 0 || p.x >= MAP_W || p.y >= MAP_H || !explored[p.y * MAP_W + p.x]) continue;
      const kind = p.kind === 'saumlicht' ? SK.saumlicht : p.kind === 'flocke' ? SK.flocke : p.kind === 'bitte' ? SK.bitte : p.kind === 'treibgut' ? SK.treibgut : p.kind === 'cache' ? SK.cache : SK.echo;
      pickups[n * 4] = p.x + 0.5; pickups[n * 4 + 1] = p.y + 0.5; pickups[n * 4 + 2] = kind; pickups[n * 4 + 3] = p.id;
      n++;
    }
    pickupCount = n;
    pickupsDirty = false;
  }
  function doQuellen(): void {
    const view = rc.game.view;
    quellen = view.q.light.quellen().filter((q) => q.visible).map((q) => ({ x: q.x + 0.5, z: q.y + 0.5, strength: q.strength, mode: q.state.mode, progress: q.progress, holding: q.holding }));
    quellenAt = time;
  }
  function doSchemen(): void {
    const view = rc.game.view;
    schemenCount = 0;
    schemenAt = time;
    if (!ambient.daemmer) return;
    const cap = Math.min(96, plan.channelCap.schemen);
    const level = view.derived.light.level;
    // they gather at the Schlafstaetten
    for (const q of quellen) {
      if (q.mode !== 'schlafstatt') continue;
      for (let k = 0; k < 4 && schemenCount < cap; k++) {
        const a = (k / 4) * Math.PI * 2 + q.x;
        putSchemen(q.x + Math.cos(a) * 1.3, q.z + Math.sin(a) * 1.3, -Math.cos(a), -Math.sin(a));
      }
    }
    const cells = view.q.light.saumCells(Math.max(0, cap - schemenCount) * 2);
    for (let k = 0; k < cells.length && schemenCount < cap; k += 2) {
      const c = cells[k];
      // face the light: the lit neighbour; in Kerzenhoehe districts they stand closer
      let fx = 0, fz = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = c.x + dx, y = c.y + dy;
        if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) continue;
        const l = level[y * MAP_W + x];
        if (l > 0) { fx += dx * l; fz += dy * l; }
      }
      const len = Math.hypot(fx, fz) || 1;
      fx /= len; fz /= len;
      const d = view.derived.world.district[c.y * MAP_W + c.x];
      const kerze = d > 0 && view.state.light.stimmung[DISTRICTS[d - 1]]?.mode === 'kerze';
      const step = kerze ? 0.55 : 0.1;
      putSchemen(c.x + 0.5 + fx * step + (rnd() - 0.5) * 0.3, c.y + 0.5 + fz * step + (rnd() - 0.5) * 0.3, fx, fz);
    }
  }
  function putSchemen(x: number, z: number, fx: number, fz: number): void {
    const o = schemenCount * 4;
    schemen[o] = x; schemen[o + 1] = z; schemen[o + 2] = fx; schemen[o + 3] = fz;
    schemenCount++;
  }
  function doAmbient(): void {
    const view = rc.game.view;
    const st = view.state;
    const ep = rc.epilogue();
    const anker = st.districts.anker?.state === 'open' ? view.content.districts.anker?.rect : undefined;
    const dk = view.q.light.dunkelstunde();
    // refreshed in place once a second: no allocation in the steady state
    ambient.chapter = st.story.chapter;
    ambient.fuchs = st.codex.andenken.includes('fuchs');
    ambient.dunkelstunde = dk.active;
    ambient.flood = st.light.flood.active && view.q.light.flood().kind === 'flut';
    ambient.storm = st.light.weather.today === 'sturm';
    if (anker) { ankerRect.x = anker.x; ankerRect.z = anker.y; ankerRect.w = anker.w; ankerRect.d = anker.h; }
    ambient.anker = anker ? ankerRect : null;
    ambient.schleife = st.megaprojects.progress.mp_schleife?.stage ?? 0;
    ambient.ending = st.story.ending;
    ambient.daemmer = ep ? ep.daemmer : true;
    ambient.echos = st.story.echos.length;
    ambient.morgenP = dk.window && dk.active ? 1 - dk.remainingSec / Math.max(1, dk.window.lengthSec) : 0;
    ambient.nightWindow = ep?.night === 'window';
    if (ambient.ending === 'abend' && abendNight === -1) abendNight = abendNightOf();
    ambientAt = time;
  }
  /**
   * The night of the Abend ending: the day of its chronicle entry (kept in the save), or the next night when it was
   * chosen live after dawn. An ending whose entry has already left the chronicle lies far back: no walk.
   */
  function abendNightOf(): number {
    // CONTRACT-GAP: GameState does not record the day the ending was chosen; the chronicle entry of the ending stands in.
    const view = rc.game.view;
    const chronik = view.state.story.chronik;
    let day = -2;
    for (let i = chronik.length - 1; i >= 0; i--) if (chronik[i].key === ABEND_CHRONIK) { day = chronik[i].day; break; }
    if (abendLive && (day < 0 || day === view.clock.day)) {
      day = view.clock.tickInDay < PHASE_START.morgengrauen ? view.clock.day : view.clock.day + 1;
    }
    return day;
  }
  function resetTraffic(): void {
    drones.reset();
    boats.reset(scan, rnd);
    const stage = ambient.schleife;
    trains.reset(scan, stage >= 3 ? (stage >= 5 ? 2 : 1) : 0);
  }

  // ---- targets
  function citizenTargets(night01: number, p01: number): void {
    const residents = scan.residents;
    const cap = Math.max(0, plan.agents.citizens - staticBudget());
    const storyCap = ambient.ending ? cap : Math.floor(cap * 0.75);   // after the story only the preset limits the crowd
    let walkers = Math.min(storyCap, Math.max(residents > 0 ? 6 : 0, Math.round(residents * 0.55)), net.count * 2);
    if (night01 > 0.5) walkers = Math.round(walkers * (looks.has('gedaempft') ? 0.3 : 0.8));
    const tid = TICK(p01);
    const lauf = looks.has('laternenlauf') && tid > 1290 && tid < 1530 && net.hasDest[3];
    const children = lauf ? Math.min(12, Math.max(4, Math.round(residents / 25))) : 0;
    const light = ambient.ending === 'abend' && night01 > 0.5 && rc.game.view.clock.day === abendNight ? Math.min(60, ambient.echos) : 0;
    const carts = looks.has('wimpel') && night01 < 0.6 && scan.hubs.length > 0 ? Math.min(8, scan.hubs.length * 2) : 0;
    targets[ROLE_WALKER] = Math.max(0, walkers - children - light);
    targets[ROLE_CHILD] = children;
    targets[ROLE_LIGHT] = light;
    targets[ROLE_CART] = carts;
  }
  /** Citizens reserved for the standing roles of the active edicts (queues, roofs, musicians). */
  function staticBudget(): number {
    let n = 0;
    if (looks.has('ausgabe')) n += scan.depots.length * 5;
    if (looks.has('dunkelstunde')) n += 40;
    if (looks.has('konzert')) n += Math.min(6, scan.plazas.length) * 4;
    return Math.min(90, n);
  }

  // ---- event effects
  function centreOf(id: number): Site | null {
    const view = rc.game.view;
    const b = view.derived.buildingIndex.get(id);
    const def = b ? view.content.buildings[b.type] : undefined;
    if (!b || !def) return null;
    const r = footprintRect(def.size, b.x, b.y, b.rot);
    const h = def.visual.height[Math.max(0, Math.min(def.visual.height.length - 1, b.level - 1))] ?? 1;
    return { x: r.x + r.w / 2, z: r.y + r.h / 2, w: r.w, d: r.h, h, district: null };
  }
  function burst(p: Particles, n: number, kind: number, x: number, y: number, z: number, spread: number, up: number, life: number, size: number, r: number, g: number, b: number, grav: number): void {
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, s = spread * (0.3 + rnd() * 0.7);
      p.emit(kind, x + (rnd() - 0.5) * 0.3, y, z + (rnd() - 0.5) * 0.3, Math.cos(a) * s, up * (0.5 + rnd() * 0.7), Math.sin(a) * s, life * (0.6 + rnd() * 0.6), size * (0.7 + rnd() * 0.6), r, g, b, grav, 0.8);
    }
  }
  /** Index into the accent cache: 0 = city accent, 1.. = districts. */
  function accentIndex(district: DistrictId | null): number {
    return district ? DISTRICTS.indexOf(district) + 1 : 0;
  }

  // ---- per-frame drawing
  function drawCitizens(night01: number): void {
    const batch = agents.citizens, carts = agents.convoy;
    const L = crowd.lamp;
    const lampBase = 0.25 + 0.75 * night01;
    for (let i = 0; i < crowd.cap; i++) {
      if (!crowd.active[i]) continue;
      const x = crowd.x[i], z = crowd.z[i];
      if (!visible(x, z)) continue;
      const role = crowd.role[i];
      const f = crowd.fade[i];
      const s = crowd.seed[i];
      const ci = Math.floor(s * 6) * 3;
      const walking = crowd.wait[i] <= 0;
      if (role === ROLE_CART) {
        carts.push(x, 0, z, crowd.heading[i], 0.95 * f, SHAPE_CART, lampBase * f, s, 1, 0.7, 0.35, FLAG_PENNANT, 0.3, 0.26, 0.2, crowd.anim[i]);
      } else if (role === ROLE_LIGHT) {
        batch.push(x, 0, z, crowd.heading[i], f, -1, 1.2 * f, s, 0.6, 0.9, 1.0, FLAG_LIGHT | FLAG_WALK, 0.5, 0.8, 1, crowd.anim[i]);
      } else if (role === ROLE_CHILD) {
        const held = !walking ? FLAG_HOLD : 0;
        batch.push(x, 0, z, crowd.heading[i], 0.7 * f, -1, 1.5 * f * (0.5 + 0.5 * night01 + 0.3), s, L[i * 3], L[i * 3 + 1], L[i * 3 + 2], (walking ? FLAG_WALK : 0) | held, COATS[ci + 2], COATS[ci], COATS[ci + 1], crowd.anim[i]);
      } else {
        // not everyone carries a lit lantern by day
        const lamp = s < 0.75 || night01 > 0.4 ? lampBase : 0;
        batch.push(x, 0, z, crowd.heading[i], (0.92 + s * 0.16) * f, -1, lamp * f, s, L[i * 3], L[i * 3 + 1], L[i * 3 + 2], walking ? FLAG_WALK : 0, COATS[ci], COATS[ci + 1], COATS[ci + 2], crowd.anim[i]);
      }
    }
  }
  function drawStatics(night01: number): void {
    const batch = agents.citizens;
    // Rationierung: short queues in front of the depots (by day and in the evening)
    if (looks.has('ausgabe') && night01 < 0.7) {
      for (let d = 0; d < scan.depots.length; d++) {
        const q = scan.depots[d];
        const heading = Math.atan2(-q.dx, -q.dz);
        const shuffle = (time * 0.25 + d * 0.37) % 1;
        for (let k = 0; k < 5; k++) {
          const off = k * 0.42 + 0.25 - (shuffle > 0.85 ? (shuffle - 0.85) * 2.8 : 0);
          const x = q.x + q.dx * off + (k % 2 ? 0.05 : -0.05) * q.dz, z = q.z + q.dz * off + (k % 2 ? 0.05 : -0.05) * q.dx;
          if (!visible(x, z)) continue;
          const s = (d * 5 + k) * 0.137 % 1, ci = Math.floor(s * 6) * 3;
          batch.push(x, 0, z, heading, 0.95 + s * 0.1, -1, 0.25 + 0.6 * night01, s, 1, 0.66, 0.3, shuffle > 0.85 ? FLAG_WALK : 0, COATS[ci], COATS[ci + 1], COATS[ci + 2], time * 8);
        }
      }
    }
    // the new Dunkelstunde: people stand on the roofs while every light sinks
    if (looks.has('dunkelstunde') && ambient.dunkelstunde) {
      let n = 0;
      for (let r = 0; r < scan.roofs.length && n < 40; r++) {
        const s = scan.roofs[r];
        const count = 1 + ((r * 7) % 2);
        for (let k = 0; k < count; k++, n++) {
          const x = s.x + (k ? 0.3 : -0.25) * Math.min(1, s.w / 2), z = s.z + (k ? -0.2 : 0.25) * Math.min(1, s.d / 2);
          if (!visible(x, z)) continue;
          const seed = (r * 3 + k) * 0.211 % 1, ci = Math.floor(seed * 6) * 3;
          batch.push(x, s.h, z, seed * 6.28, 1, -1, 0.18, seed, 1, 0.66, 0.3, FLAG_HOLD, COATS[ci], COATS[ci + 1], COATS[ci + 2], 0);
        }
      }
    }
    // Nachklang-Konzert: musicians on the plazas at night, bobbing to the score's tempo
    if (looks.has('konzert') && night01 > 0.5) {
      for (let p = 0; p < scan.plazas.length && p < 6; p++) {
        const s = scan.plazas[p];
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2 + p;
          const x = s.x + Math.cos(a) * 0.75, z = s.z + Math.sin(a) * 0.75;
          if (!visible(x, z)) continue;
          const pulse = 0.7 + 0.5 * Math.max(0, Math.sin(time * Math.PI * 1.2 + k * 1.7));
          const ci = ((p + k) % 6) * 3;
          batch.push(x, 0, z, Math.atan2(-Math.cos(a), -Math.sin(a)), 1, -1, pulse, k * 0.25, k % 2 ? 0.45 : 1, k % 2 ? 0.9 : 0.7, k % 2 ? 1 : 0.35, FLAG_WALK, COATS[ci], COATS[ci + 1], COATS[ci + 2], time * Math.PI * 2.4);
        }
      }
    }
  }
  function drawFox(p01: number): void {
    if (!ambient.fuchs || scan.lanternPlazas.length === 0) return;
    const tid = TICK(p01);
    const start = PHASE_START.daemmerung + 30, dur = 200;           // every evening, about fifty seconds at dusk
    if (tid < start || tid > start + dur) return;
    // the nearest Laternenplatz to the beacon (or the first one)
    const b = scan.beacon;
    let plaza = scan.lanternPlazas[0];
    if (b) for (const s of scan.lanternPlazas) if (Math.hypot(s.x - b.x, s.z - b.z) < Math.hypot(plaza.x - b.x, plaza.z - b.z)) plaza = s;
    const day = rc.game.view.clock.day;
    const flip = day % 2 === 0 ? 1 : -1;
    const ax = plaza.x - flip * (plaza.w / 2 + 2), az = plaza.z - (plaza.d / 2 + 1.2);
    const bx = plaza.x + flip * (plaza.w / 2 + 2), bz = plaza.z + (plaza.d / 2 + 1.2);
    const u = (tid - start) / dur;
    // trot, a pause in the middle to look around, trot on
    const k = u < 0.42 ? u / 0.42 * 0.5 : u < 0.58 ? 0.5 : 0.5 + (u - 0.58) / 0.42 * 0.5;
    const x = ax + (bx - ax) * k, z = az + (bz - az) * k;
    if (!visible(x, z)) return;
    const moving = u < 0.42 || u >= 0.58;
    const heading = Math.atan2(bx - ax, bz - az) + (moving ? 0 : Math.sin(time * 1.5) * 0.7);
    agents.props.push(x, 0, z, heading, 1.15, SHAPE_FOX, 0, 0.5, 0, 0, 0, 0, 0.62, 0.26, 0.08, moving ? time * 11 : 0);
  }

  function drawPickups(night01: number): void {
    const ch = channels.pickups;
    for (let i = 0; i < pickupCount; i++) {
      const x = pickups[i * 4], z = pickups[i * 4 + 1], kind = pickups[i * 4 + 2], id = pickups[i * 4 + 3];
      if (!visible(x, z)) continue;
      const k = 0.7 + 0.5 * night01;
      if (kind === SK.saumlicht) ch.push(x, 0.75, z, 0.5, 1.0 * k, 0.7 * k, 0.32 * k, 0, kind, id * 0.37, 0, 10);
      else if (kind === SK.flocke) ch.push(x, 0.8, z, 0.42, 1.0 * k, 0.92 * k, 0.75 * k, 0, kind, id * 0.37, 0, 9);
      else if (kind === SK.bitte) ch.push(x, 0.9, z, 0.36, 1.0 * k, 0.72 * k, 0.38 * k, 0, kind, id * 0.37, 0, 10);
      else if (kind === SK.treibgut) ch.push(x, 0.45, z, 0.4, 0.35 * k, 0.85 * k, 1.0 * k, 0, kind, id * 0.37, 0, 9);
      else if (kind === SK.cache) ch.push(x, 0.5, z, 0.42, 0.4 * k, 0.9 * k, 1.0 * k, 0, kind, id * 0.37, 0, 9);
      else ch.push(x, 0.7, z, 0.45, 0.45 * k, 0.95 * k, 1.0 * k, 0, kind, id * 0.37, 0, 10);
    }
  }
  function schemenWeight(p01: number): number {
    const t = TICK(p01);
    return Math.max(win(t, PHASE_START.daemmerung - 40, PHASE_START.nacht + 60), win(t, PHASE_START.morgengrauen - 40, DAY_TICKS + 20), t < 20 ? (20 - t) / 40 : 0);
  }
  function drawSchemen(p01: number): void {
    const w = ambient.daemmer ? schemenWeight(p01) : 0;
    if (w <= 0) return;
    const ch = channels.schemen;
    const e = rc.camera.matrixWorld.elements;
    const rx = e[0], rz = e[2];
    for (let i = 0; i < schemenCount; i++) {
      const x = schemen[i * 4], z = schemen[i * 4 + 1];
      if (!visible(x, z)) continue;
      const lean = schemen[i * 4 + 2] * rx + schemen[i * 4 + 3] * rz;
      ch.push(x, 0, z, 0.42, 0.8, 0.82, 0.98, w * (0.8 + 0.2 * Math.sin(i * 1.7)), SK.schemen, i * 0.618, lean, 3);
    }
  }
  function drawQuellen(night01: number): void {
    if (!ambient.daemmer) return;
    const ch = channels.rings;
    for (const q of quellen) {
      if (!visible(q.x, q.z)) continue;
      if (q.mode === 'offen') {
        ch.push(q.x, 0.04, q.z, 0.8 + q.strength * 0.35, 0.42, 0.32, 0.7, 0.85, SK.vortex, q.x * 0.31, 0, 6);
        if (q.progress > 0 && q.progress < 1) {
          const c = q.holding ? 1 : 0.55;
          ch.push(q.x, 0.06, q.z, 1.25 + q.strength * 0.35, 1.0 * c, 0.72 * c, 0.35 * c, 0, SK.progress, 0, q.progress, 8);
        }
      } else if (q.mode === 'lichtquell') {
        ch.push(q.x, 0.05, q.z, 1.1, 0.65 * (0.5 + night01), 0.85 * (0.5 + night01), 1.0 * (0.5 + night01), 0, SK.well, 0, 0, 5);
      }
    }
  }
  function drawFireflies(night01: number): void {
    if (ambient.chapter < 5 || night01 < 0.3) return;
    const ch = channels.fireflies;
    const k = (night01 - 0.3) / 0.7;
    for (let i = 0; i < fireflyCount; i++) {
      const s = i * 0.6180339;
      const x = fireflies[i * 2] + Math.sin(time * 0.37 + s * 17) * 0.45, z = fireflies[i * 2 + 1] + Math.cos(time * 0.29 + s * 23) * 0.45;
      if (!visible(x, z)) continue;
      ch.push(x, 0.3 + 0.25 * Math.sin(time * 0.8 + s * 11), z, 0.09, 0.75 * k, 1.0 * k, 0.4 * k, 0, SK.firefly, s, 0, 2.2);
    }
  }
  function drawEnding(night01: number, p01: number): void {
    const ending = ambient.ending;
    if (!ending || night01 < 0.5) return;
    const ch = channels.ending;
    if (ending === 'morgen') {
      // the windows light up district by district through the night window
      const p = ambient.nightWindow ? ambient.morgenP : (TICK(p01) - PHASE_START.nacht) / (PHASE_START.morgengrauen - PHASE_START.nacht);
      const reach = p * (DISTRICTS.length + 1);
      for (let i = 0; i < scan.windows.length; i++) {
        const s = scan.windows[i];
        const di = s.district ? DISTRICTS.indexOf(s.district) : 0;
        const on = Math.max(0, Math.min(1, reach - di - (i % 7) * 0.08));
        if (on <= 0 || !visible(s.x, s.z)) continue;
        for (let k = 0; k < 3; k++) {
          const h = hashF(i, k);
          ch.push(s.x + (h - 0.5) * s.w * 0.9, 0.5 + h * Math.max(0.6, s.h - 0.6), s.z + (hashF(k, i) - 0.5) * s.d * 0.9, 0.13, on, 0.72 * on, 0.38 * on, 0, SK.window, h, 0, 1.5);
        }
      }
    } else if (ending === 'zwielicht') {
      // single windows, lit one by one and slowly changing
      const slot = Math.floor(time / 20);
      for (let i = 0; i < scan.windows.length; i++) {
        if (hashF(i, slot) > 0.22) continue;
        const s = scan.windows[i];
        if (!visible(s.x, s.z)) continue;
        const h = hashF(i, 7);
        const f = Math.min(1, ((time % 20) / 2), (20 - (time % 20)) / 2);
        ch.push(s.x + (h - 0.5) * s.w * 0.8, 0.6 + h * Math.max(0.5, s.h - 0.8), s.z + (hashF(7, i) - 0.5) * s.d * 0.8, 0.13, f, 0.8 * f, 0.5 * f, 0, SK.window, h, 0, 1.5);
      }
    }
  }
  function drawBeams(night01: number): void {
    const bb = beams;
    if (!bb) return;
    const lift = 0.18 + 0.82 * night01;
    const dim = 1 - 0.65 * rc.uniforms.uDim.value;
    const b = scan.beacon;
    if (b) {
      const r = accent[0], g = accent[1], bl = accent[2];
      bb.push(b.x, b.h, b.z, 70, 0, 0, 0.3, 2.2, r, g * 0.95, bl * 0.9, 0.34 * lift * dim);
      bb.push(b.x, b.h * 0.94, b.z, 38, time * 0.35, 1.47, 0.22, 3.0, r, g, bl, (0.06 + 0.6 * night01) * dim);
      bb.push(b.x, b.h * 0.94, b.z, 30, time * 0.35 + Math.PI, 1.5, 0.2, 2.2, r, g, bl, (0.03 + 0.3 * night01) * dim);
    }
    for (let i = 0; i < scan.altfeuer.length; i++) {
      const a = scan.altfeuer[i], o = accentIndex(a.district) * 3;
      bb.push(a.x, a.h, a.z, 46, 0, 0, 0.22, 1.5, accent[o], accent[o + 1], accent[o + 2], 0.24 * lift * dim);
    }
    for (const z of scan.zehr) {
      bb.push(z.x, z.h - 0.05, z.z, z.h - 0.1, 0, Math.PI, 0.08, 1.3, 0.82, 0.9, 1.0, (0.12 + 0.45 * night01));
    }
    for (const q of quellen) if (q.mode === 'lichtquell' && ambient.daemmer) bb.push(q.x, 0, q.z, 7, 0, 0, 0.5, 0.15, 0.7, 0.9, 1.0, 0.16 + 0.3 * night01);
    for (let i = ignitions.length - 1; i >= 0; i--) {
      const ig = ignitions[i];
      const u = (time - ig.t) / 3.5;
      if (u >= 1) { ignitions.splice(i, 1); continue; }
      bb.push(ig.x, 0, ig.z, 60 * Math.min(1, u * 5), 0, 0, 0.6, 3.5 * (1 - u * 0.5), 1, 0.8, 0.5, 2.2 * (1 - u) * (1 - u));
    }
  }
  function drawZehrGlows(night01: number): void {
    const ch = channels.sparks;
    for (const z of scan.zehr) if (visible(z.x, z.z)) ch.push(z.x, z.h, z.z, 0.6, 0.75 * (0.3 + night01), 0.85 * (0.3 + night01), 1.0 * (0.3 + night01), 0, SK.dot, 0, 0, 3);
  }

  // ---- emitters (rates per second, independent of the frame rate)
  function emitAmbient(dt: number, night01: number): void {
    emitAcc += dt;
    if (emitAcc < 0.05) return;
    const step = emitAcc;
    emitAcc = 0;
    // construction sparks and salvage dust
    for (const s of scan.building) {
      if (!visible(s.x, s.z) || rnd() > step * 6) continue;
      burst(sparks, 2, SK.spark, s.x + (rnd() - 0.5) * s.w * 0.8, s.h * (0.4 + rnd() * 0.6), s.z + (rnd() - 0.5) * s.d * 0.8, 1.2, 1.6, 0.7, 0.07, rnd() < 0.5 ? 1 : 0.45, rnd() < 0.5 ? 0.7 : 0.95, rnd() < 0.5 ? 0.3 : 1, 5);
    }
    for (const s of scan.salvage) {
      if (!visible(s.x, s.z) || rnd() > step * 4) continue;
      sparks.emit(SK.dot, s.x + (rnd() - 0.5) * s.w, s.h * rnd() * 0.8, s.z + (rnd() - 0.5) * s.d, (rnd() - 0.5) * 0.3, 0.35, (rnd() - 0.5) * 0.3, 2.4, 0.35, 0.28, 0.26, 0.24, -0.02, 0.4, 0, 0.25);
    }
    // a few embers above the beacon at night, motes over the Quellen
    const b = scan.beacon;
    if (b && night01 > 0.3 && visible(b.x, b.z) && rnd() < step * 2) sparks.emit(SK.spark, b.x + (rnd() - 0.5), b.h + 0.4, b.z + (rnd() - 0.5), (rnd() - 0.5) * 0.3, 0.9, (rnd() - 0.5) * 0.3, 2.5, 0.06, 1, 0.65, 0.3, -0.05, 0.3);
    if (ambient.daemmer) for (const q of quellen) {
      if (!visible(q.x, q.z) || rnd() > step * 1.5) continue;
      const dark = q.mode === 'offen';
      atmos.emit(SK.mote, q.x + (rnd() - 0.5) * 1.4, 0.1, q.z + (rnd() - 0.5) * 1.4, 0, 0.5 + rnd() * 0.4, 0, 3.2, 0.12, dark ? 0.5 : 0.75, dark ? 0.38 : 0.92, dark ? 0.85 : 1.0, 0, 0.2);
    }
    // the Daemmerflut rolls in from the Saum
    if (ambient.flood && ambient.daemmer) {
      const cells = saumSample;
      for (let k = 0; k < saumSampleCount; k++) {
        if (rnd() > step * 1.2) continue;
        const x = cells[k * 2], z = cells[k * 2 + 1];
        if (!visible(x, z)) continue;
        atmos.emit(SK.fog, x + (rnd() - 0.5), 0.35, z + (rnd() - 0.5), (rnd() - 0.5) * 0.4, 0.04, (rnd() - 0.5) * 0.4, 5, 1.1 + rnd() * 0.6, 0.3, 0.24, 0.5, 0, 0.15, 0.5, 0.25);
      }
    }
    // storm streaks over the Anker
    const a = ambient.anker;
    if (ambient.storm && a) {
      const cam = rc.cameraState();
      const n = Math.floor(step * 60);
      for (let k = 0; k < n; k++) {
        const x = Math.max(a.x, Math.min(a.x + a.w, cam.tx + (rnd() - 0.5) * 40)), z = Math.max(a.z, Math.min(a.z + a.d, cam.tz + (rnd() - 0.5) * 40));
        if (!visible(x, z)) continue;
        atmos.emit(SK.streak, x, 4 + rnd() * 6, z, 3.5, -12, 1.2, 0.7, 0.5, 0.55, 0.6, 0.75, 0, 0);
      }
    }
  }
  const saumSample = new Float32Array(48 * 2);
  let saumSampleCount = 0;
  function refreshSaumSample(): void {
    const cells = rc.game.view.q.light.saumCells(48);
    saumSampleCount = Math.min(48, cells.length);
    for (let i = 0; i < saumSampleCount; i++) { saumSample[i * 2] = cells[i].x + 0.5; saumSample[i * 2 + 1] = cells[i].y + 0.5; }
  }
  function waechterPulses(p01: number): void {
    if (ambient.ending !== 'waechter') { lastTickInDay = TICK(p01); return; }
    const tid = TICK(p01);
    for (const at of WAECHTER_TICKS) {
      if (lastTickInDay < at && tid >= at && saumSampleCount > 0) {
        const k = Math.floor(hashF(rc.game.view.clock.day, at) * saumSampleCount);
        rings.spawn(RING_WAECHTER, saumSample[k * 2], saumSample[k * 2 + 1], 0.5, 22, 7, 0.55, 0.75, 1.0);
      }
    }
    lastTickInDay = tid;
  }

  const layer: RenderLayer = {
    init() {
      buildBatches();
    },
    rebuild() {
      rng = rc.rng('life');
      time = 0;
      abendNight = -1;
      abendLive = false;
      ignitions.length = 0;
      convoys.reset();
      rings.clear();
      sparks.clear();
      atmos.clear();
      doAmbient();
      doScan();
      doNet();
      doPickups();
      doQuellen();
      refreshSaumSample();
      doSchemen();
      resetTraffic();
      const p01 = rc.game.view.clock.tickInDay / DAY_TICKS;
      citizenTargets(rc.uniforms.uNight.value, p01);
      crowd.populate(net, targets, p01, rnd, lampOf);
    },
    onEvent(ev: SimEvent) {
      const t = ev.type;
      if (t.startsWith('building/') || t.startsWith('ruin/') || t.startsWith('job/') || t === 'edict/changed' || t.startsWith('district/') || t === 'style/changed' || t.startsWith('megaproject/') || t === 'pop/arrived') scanDirty = true;
      if (t.startsWith('pickup/') || t === 'light/changed') pickupsDirty = true;
      if (t.startsWith('quelle/') || t === 'light/changed') quellenAt = -1e9;
      if (t.startsWith('light/') || t.startsWith('flood/') || t.startsWith('weather/') || t === 'story/ending' || t === 'codex/added' || t === 'story/chapter' || t === 'echo/found' || t === 'edict/changed') ambientAt = -1e9;
      if (t === 'story/ending') { abendNight = -1; abendLive = true; }
      if (t === 'megaproject/stage') scanDirty = true;
      switch (ev.type) {
        case 'light/changed': {
          if (ev.from && ev.newlyLit + ev.newlyRevealed > 0) {
            const fx = ev.from.x + 0.5, fz = ev.from.y + 0.5;
            const r = ev.rect;
            const reach = Math.max(Math.abs(r.x - fx), Math.abs(r.x + r.w - fx), Math.abs(r.y - fz), Math.abs(r.y + r.h - fz));
            rings.spawn(RING_REVEAL, fx, fz, 0.5, reach + 0.5, reach / 12 + 0.6, accent[0], accent[1], accent[2]);
            // shimmer over what the wave reveals
            const n = Math.min(40, ev.newlyRevealed + 6);
            for (let i = 0; i < n; i++) {
              const x = r.x + rnd() * r.w, z = r.y + rnd() * r.h;
              const delay = Math.hypot(x - fx, z - fz) / 12;
              sparks.emit(SK.mote, x, 0.1, z, 0, 0.35 + rnd() * 0.3, 0, 1.4 + delay, 0.09, rnd() < 0.5 ? 1 : 0.5, rnd() < 0.5 ? 0.75 : 0.95, rnd() < 0.5 ? 0.4 : 1, 0, 0.2);
            }
          }
          break;
        }
        case 'building/completed': {
          const s = centreOf(ev.id);
          if (s) {
            rings.spawn(RING_DONE, s.x, s.z, Math.max(s.w, s.d) * 0.5, Math.max(s.w, s.d) * 0.9 + 0.8, 1.1, 0.4, 0.9, 1.0);
            burst(sparks, 18, SK.spark, s.x, s.h, s.z, 1.6, 2.2, 0.9, 0.08, 0.5, 0.92, 1.0, 4);
          }
          break;
        }
        case 'ruin/salvaged': case 'building/removed': {
          const view = rc.game.view;
          const rect = ev.type === 'building/removed' ? ev.rect : view.derived.world.ruins.find((q) => q.id === ev.ruin)?.rect;
          if (rect) for (let i = 0; i < 14; i++) sparks.emit(SK.dot, rect.x + rnd() * rect.w, 0.2 + rnd() * 0.6, rect.y + rnd() * rect.h, (rnd() - 0.5) * 0.6, 0.4, (rnd() - 0.5) * 0.6, 2.6, 0.45, 0.3, 0.28, 0.25, -0.02, 0.5, 0, 0.3);
          break;
        }
        case 'landmark/restored': case 'landmark/stage': {
          const site = rc.game.view.derived.world.ruins.find((q) => q.landmark === ev.id);
          if (site) {
            const x = site.rect.x + site.rect.w / 2, z = site.rect.y + site.rect.h / 2;
            rings.spawn(RING_DONE, x, z, Math.max(site.rect.w, site.rect.h) * 0.5, Math.max(site.rect.w, site.rect.h) + 2, 1.6, 0.4, 0.9, 1.0);
            burst(sparks, 26, SK.spark, x, site.height * 0.8, z, 2, 2.6, 1.1, 0.09, 0.5, 0.92, 1.0, 3);
          }
          break;
        }
        case 'pickup/collected': {
          const x = ev.x + 0.5, z = ev.y + 0.5;
          const cyan = ev.kind === 'echo' || ev.kind === 'treibgut' || ev.kind === 'cache';
          burst(sparks, 16, SK.spark, x, 0.7, z, 1.4, 1.8, 0.8, 0.07, cyan ? 0.45 : 1, cyan ? 0.92 : 0.75, cyan ? 1 : 0.35, 2.5);
          rings.spawn(RING_DONE, x, z, 0.2, 1.4, 0.6, cyan ? 0.4 : 1, cyan ? 0.9 : 0.7, cyan ? 1 : 0.35);
          break;
        }
        case 'district/altfeuer': {
          const view = rc.game.view;
          const site = view.content.districts[ev.id]?.altfeuer.site;
          if (site) {
            const x = site.x + 1.5, z = site.y + 1.5;
            ignitions.push({ x, z, t: time });
            burst(sparks, 30, SK.spark, x, 3, z, 2.2, 3.5, 1.6, 0.09, 1, 0.7, 0.3, 1.5);
            const o = accentIndex(ev.id) * 3;
            rings.spawn(RING_PULSE, x, z, 1, 26, 3.2, accent[o], accent[o + 1], accent[o + 2]);
          }
          break;
        }
        case 'light/pulse': {
          const view = rc.game.view;
          const r = view.content.districts[ev.district]?.rect;
          if (r) {
            const x = r.x + r.w / 2, z = r.y + r.h / 2;
            const bow = view.state.story.chapter >= 5;     // from chapter 5 the fog bows instead of being pushed
            if (bow) rings.spawn(RING_BOW, x, z, Math.max(r.w, r.h) * 0.7, Math.max(r.w, r.h) * 0.45, 4.5, 0.55, 0.45, 0.85);
            else rings.spawn(RING_PULSE, x, z, 2, Math.max(r.w, r.h) * 0.75, 3, 1, 0.75, 0.4);
            rings.spawn(RING_REVEAL, x, z, 1, Math.max(r.w, r.h) * 0.6, 2.4, 0.5, 0.9, 1);
          }
          break;
        }
        case 'expedition/launched': case 'expedition/returned': {
          if (scanDirty) doScan();
          if (scan.exit) convoys.launch(scan.exit, ev.type === 'expedition/launched', looks.has('fackelspalier'));
          break;
        }
        default: break;
      }
    },
    update(frame: FrameInfo) {
      const dt = Math.min(0.25, Math.max(0, frame.dtMs / 1000));
      time += dt;
      const view = rc.game.view;
      const night01 = frame.night01;
      const p01 = frame.dayPhase01;
      // pixels per world unit at distance 1 (glow minimum sizes and the sub-pixel cut)
      rc.renderer.getDrawingBufferSize(tmpV2);
      uPxK.value = tmpV2.y / (2 * Math.tan((rc.camera.fov * Math.PI) / 360));
      chunkOn.fill(0);
      const vis = rc.visibleChunks();
      for (let i = 0; i < vis.length; i++) chunkOn[vis[i]] = 1;

      // refresh caches (throttled)
      if (time - ambientAt > 1) doAmbient();
      if (scanDirty && time - lastScan > 0.5) { doScan(); resetTrafficIfNeeded(); }
      if ((netDirty || view.derived.light.version !== lightVersion) && time - lastNet > 0.4) doNet();
      if (pickupsDirty) doPickups();
      if (time - quellenAt > 2) doQuellen();
      if (time - schemenAt > (schemenWeight(p01) > 0 ? 12 : 30)) { refreshSaumSample(); doSchemen(); }
      waechterPulses(p01);

      // simulate
      citizenTargets(night01, p01);
      crowd.weightsPhase = p01;
      crowd.update(dt, net, targets, p01, rnd, lampOf);
      drones.update(dt, scan, Drones.want(scan, plan.agents.drones), rnd);
      convoys.update(dt);
      boats.update(dt, scan, rnd);
      trains.update(dt, scan);
      sparks.update(dt);
      atmos.update(dt);
      rings.update(dt);
      emitAmbient(dt, night01);

      // draw
      for (const id of AGENT_MESHES) agents[id].begin();
      for (const s of sprites) s.begin();
      for (const c of SPRITE_CHANNELS) channels[c].n = 0;
      beams?.begin();
      drawStatics(night01);
      drawCitizens(night01);
      const quiet = looks.has('gedaempft') && night01 > 0.5 ? 0.4 : 1;
      drones.draw(agents.drones, time, looks.has('wimpel'), visible, quiet);
      convoys.draw(agents.convoy, agents.props, visible);
      boats.draw(agents.convoy, scan, time, visible);
      trains.draw(agents.trains, scan, visible);
      if (looks.has('fackelspalier')) drawBanner(agents.props, scan.post, visible);
      drawFox(p01);
      drawPickups(night01);
      drawSchemen(p01);
      drawQuellen(night01);
      drawFireflies(night01);
      drawEnding(night01, p01);
      drawZehrGlows(night01);
      sparks.draw(channels.sparks, visible);
      atmos.draw(channels.atmos, visible);
      rings.draw(channels.rings, RING_KINDS);
      drawBeams(night01);
      for (const id of AGENT_MESHES) agents[id].commit();
      for (const s of sprites) s.commit();
      beams?.commit();
    },
    setQuality(q: QualityConfig) {
      quality = q;
      buildBatches();
      doScan();
    },
    dispose() {
      disposeBatches();
      mats.agent.dispose();
      mats.sprite.dispose();
      mats.beam.dispose();
      // the groups are shared with the other layers (render-buildings keeps its glow sprites in fx): only our meshes go
    },
  };
  let trafficKey = '';
  function resetTrafficIfNeeded(): void {
    const key = `${scan.hubs.length}:${scan.maglev.length}:${ambient.schleife}:${scan.waterCount > 40 ? 1 : 0}`;
    if (key !== trafficKey) { trafficKey = key; resetTraffic(); }
  }
  return layer;
}

/** 0..1 inside [a, b] with 40-tick ramps (Schemen appear at dusk and dawn). */
function win(t: number, a: number, b: number): number {
  return Math.max(0, Math.min(1, (t - a) / 40, (b - t) / 40));
}

function hashF(a: number, b: number): number {
  let h = Math.imul((a | 0) ^ 0x27d4eb2d, 0x85ebca6b) ^ Math.imul(b | 0, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}
