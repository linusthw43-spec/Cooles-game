// Typed synchronous event bus (ARCHITECTURE 4.6).
interface Entry { seq: number; fn: (ev: never) => void }

export class EventBus<E extends { type: string }> {
  private byType = new Map<string, Entry[]>();
  private any: Entry[] = [];
  private seq = 0;

  /** Subscribes to one event type; returns the unsubscribe function. */
  on<K extends E['type']>(type: K, fn: (ev: Extract<E, { type: K }>) => void): () => void {
    let list = this.byType.get(type);
    if (!list) {
      list = [];
      this.byType.set(type, list);
    }
    const entry: Entry = { seq: this.seq++, fn: fn as (ev: never) => void };
    list.push(entry);
    return () => this.remove(type, entry);
  }

  onAny(fn: (ev: E) => void): () => void {
    const entry: Entry = { seq: this.seq++, fn: fn as (ev: never) => void };
    this.any.push(entry);
    return () => {
      const i = this.any.indexOf(entry);
      if (i >= 0) this.any = this.any.filter((e) => e !== entry);
    };
  }

  /** Synchronous, in subscription order (typed and any-subscribers interleaved by the order they subscribed). */
  emit(ev: E): void {
    const typed = this.byType.get(ev.type);
    const any = this.any;
    if (!typed || typed.length === 0) {
      for (let i = 0; i < any.length; i++) (any[i]!.fn as (ev: E) => void)(ev);
      return;
    }
    let a = 0;
    let b = 0;
    while (a < typed.length || b < any.length) {
      const ta = a < typed.length ? typed[a]! : null;
      const tb = b < any.length ? any[b]! : null;
      if (ta && (!tb || ta.seq < tb.seq)) {
        (ta.fn as (ev: E) => void)(ev);
        a++;
      } else if (tb) {
        (tb.fn as (ev: E) => void)(ev);
        b++;
      }
    }
  }

  // Lists are replaced, never mutated, so an emit in progress keeps iterating its own snapshot.
  private remove(type: string, entry: Entry): void {
    const list = this.byType.get(type);
    if (list && list.indexOf(entry) >= 0) this.byType.set(type, list.filter((e) => e !== entry));
  }
}
