/** Cronologia annulla/ripeti: confronta i campi per riferimento, quindi vale solo con stato immutabile. */
export class UndoHistory<T extends object> {
  private past: T[] = [];
  private future: T[] = [];
  private present: T | null = null;
  private limit: number;
  constructor(limit = 100) { this.limit = limit; }

  private same(a: T, b: T) { return (Object.keys(b) as (keyof T)[]).every(k => a[k] === b[k]); }

  /** Riparte da qui: si usa quando si apre un altro budget. */
  reset(state: T) { this.past = []; this.future = []; this.present = state; }

  record(state: T) {
    if (!this.present) { this.present = state; return; }
    if (this.same(this.present, state)) return;
    this.past.push(this.present);
    if (this.past.length > this.limit) this.past.shift();
    this.future = [];
    this.present = state;
  }

  undo(): T | null {
    const prev = this.past.pop();
    if (!prev || !this.present) return null;
    this.future.push(this.present);
    return (this.present = prev);
  }

  redo(): T | null {
    const next = this.future.pop();
    if (!next || !this.present) return null;
    this.past.push(this.present);
    return (this.present = next);
  }

  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }
}
