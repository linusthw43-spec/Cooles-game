// The street graph citizens walk on (ARCHITECTURE 14.5). Pure: built from terrain and the light field, so agents exist
// only on lit streets and plazas. Destination fields are breadth-first distances to homes, work, plazas and the Saum.
import { MAP_H, MAP_W } from '../../core/constants';
import { Terrain } from '../../core/derived';

export const N_CELLS = MAP_W * MAP_H;
export const UNREACHABLE = 65535;
/** Destination classes. */
export const DEST_HOME = 0, DEST_WORK = 1, DEST_PLAZA = 2, DEST_SAUM = 3;
export const DEST_COUNT = 4;
/** Bits of the destination marks handed to build(). */
export const MARK_HOME = 1, MARK_WORK = 2, MARK_PLAZA = 4;

const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];

export class StreetNet {
  /** 1 = a lit, explored street or plaza cell. */
  readonly walk = new Uint8Array(N_CELLS);
  readonly fields: Uint16Array[] = [];
  readonly hasDest = [false, false, false, false];
  /** Walkable cell indices [0, count). */
  readonly cells = new Int32Array(N_CELLS);
  count = 0;
  private readonly queue = new Int32Array(N_CELLS);

  constructor() {
    for (let d = 0; d < DEST_COUNT; d++) this.fields.push(new Uint16Array(N_CELLS));
  }

  /** marks: per cell MARK_* bits for cells next to homes, workplaces and plazas (they become destinations when walkable). */
  build(terrain: Uint8Array, level: Uint8Array, explored: Uint8Array, marks: Uint8Array): void {
    const walk = this.walk;
    let n = 0;
    for (let i = 0; i < N_CELLS; i++) {
      const t = terrain[i];
      const ok = (t === Terrain.Street || t === Terrain.Plaza) && level[i] >= 1 && explored[i] === 1;
      walk[i] = ok ? 1 : 0;
      if (ok) this.cells[n++] = i;
    }
    this.count = n;
    for (let d = 0; d < DEST_COUNT; d++) {
      const f = this.fields[d];
      f.fill(UNREACHABLE);
      let head = 0, tail = 0;
      for (let k = 0; k < n; k++) {
        const i = this.cells[k];
        if (d === DEST_SAUM ? this.atSaum(i, level) : (marks[i] & (1 << d)) !== 0 || (d === DEST_PLAZA && terrain[i] === Terrain.Plaza)) {
          f[i] = 0;
          this.queue[tail++] = i;
        }
      }
      this.hasDest[d] = tail > 0;
      while (head < tail) {
        const i = this.queue[head++];
        const x = i % MAP_W, y = (i - x) / MAP_W, v = f[i] + 1;
        for (let k = 0; k < 4; k++) {
          const nx = x + DX[k], ny = y + DY[k];
          if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
          const j = ny * MAP_W + nx;
          if (walk[j] && f[j] > v) { f[j] = v; this.queue[tail++] = j; }
        }
      }
    }
  }

  /** A walkable cell with an unlit neighbour (8-neighbourhood). */
  private atSaum(i: number, level: Uint8Array): boolean {
    const x = i % MAP_W, y = (i - x) / MAP_W;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      if (level[ny * MAP_W + nx] === 0) return true;
    }
    return false;
  }

  /**
   * Next cell from `cell` for a walker heading to `dest`, never onto an unwalkable cell. Downhill in the destination field
   * is strongly preferred, sideways sometimes, uphill and turning back rarely, so crowds look purposeful but not robotic.
   * Returns -1 when the cell has no walkable neighbour.
   */
  next(cell: number, prev: number, dest: number, r: number): number {
    const x = cell % MAP_W, y = (cell - x) / MAP_W;
    const f = this.hasDest[dest] ? this.fields[dest] : null;
    const here = f ? f[cell] : 0;
    let total = 0;
    for (let pass = 0; pass < 2; pass++) {
      let acc = 0;
      for (let k = 0; k < 4; k++) {
        const nx = x + DX[k], ny = y + DY[k];
        if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
        const j = ny * MAP_W + nx;
        if (!this.walk[j]) continue;
        let w = 1;
        if (f) w = f[j] < here ? 8 : f[j] === here ? 1.2 : 0.25;
        if (j === prev) w *= 0.08;
        if (pass === 0) total += w;
        else {
          acc += w;
          if (r * total < acc) return j;
        }
      }
      if (total <= 0) return -1;
    }
    return -1;
  }

  /** Distance of `cell` to the nearest destination of a class (UNREACHABLE when there is none). */
  dist(cell: number, dest: number): number {
    return this.hasDest[dest] ? this.fields[dest][cell] : UNREACHABLE;
  }
}
