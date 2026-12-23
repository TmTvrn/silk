interface Kept<M> {
  mind: M;
  seen: number;
}

/**
 * What each of a crowd remembers from one frame to the next, by id. The game
 * knows only where they are; this is the rest of them. When one of them is not
 * there any more it is forgotten, and `gone` hears of it once.
 */
export class Memories<S extends { readonly id: number }, M> {
  private readonly kept = new Map<number, Kept<M>>();
  private readonly begin: (who: S) => M;
  private readonly gone: ((mind: M) => void) | undefined;
  private frame = 0;

  constructor(begin: (who: S) => M, gone?: (mind: M) => void) {
    this.begin = begin;
    this.gone = gone;
  }

  of(who: S): M {
    let k = this.kept.get(who.id);
    if (!k) {
      k = { mind: this.begin(who), seen: this.frame };
      this.kept.set(who.id, k);
    }
    return k.mind;
  }

  /** Call once a frame with everyone who is there. */
  update(crowd: readonly S[], each: (who: S, mind: M) => void): void {
    this.frame++;
    for (const who of crowd) {
      each(who, this.of(who));
      (this.kept.get(who.id) as Kept<M>).seen = this.frame;
    }
    if (this.kept.size === crowd.length) return;
    this.kept.forEach((k, id) => {
      if (k.seen === this.frame) return;
      this.kept.delete(id);
      this.gone?.(k.mind);
    });
  }

  clear(): void {
    this.kept.clear();
  }
}
