// The reactive read-projection core. The reactivity Hallie likes about React
// (a measurement changes -> the view recomputes) IS Penelope's read-at-prehension:
// the view is a PROJECTION of current state, recomputed when state is re-observed,
// never a stored render. This is ~40 LOC instead of a framework's borrowed
// substance-metaphysics. No virtual DOM, no components-as-things — just: hold a
// value, notify on change, let the view re-read.

export type Subscriber<T> = (value: T) => void;

/** A single observable cell. set() re-observes -> notifies -> views re-project. */
export class Cell<T> {
  #value: T;
  readonly #subs = new Set<Subscriber<T>>();

  constructor(initial: T) {
    this.#value = initial;
  }

  get(): T {
    return this.#value;
  }

  /** Re-observe with a new value. Equality-gated: an identical read is inert
   *  (it moves no needle), so it notifies nobody — only a real change recomputes. */
  set(next: T): void {
    if (Object.is(next, this.#value)) return;
    this.#value = next;
    for (const sub of this.#subs) sub(next);
  }

  /** Subscribe; returns an unsubscribe. Fires once immediately (the current read). */
  subscribe(sub: Subscriber<T>): () => void {
    this.#subs.add(sub);
    sub(this.#value);
    return () => this.#subs.delete(sub);
  }
}

/** A reversible navigation line: a stack of observations you can walk back along.
 *  This is RE-LINING, not undo — a different thread through the shared frame
 *  (PHILOSOPHY: re-prehension reaches forward along your own line; "back" is a
 *  new line through the same frame). Used by the traversal view's Back/Origin. */
export class NavLine<T> {
  readonly #stack: T[] = [];
  readonly cell: Cell<T | null> = new Cell<T | null>(null);

  /** Walk forward to a new occasion (push). A repeat of the head is inert. */
  go(item: T): void {
    if (this.#stack.length && Object.is(this.#stack[this.#stack.length - 1], item)) return;
    this.#stack.push(item);
    this.cell.set(item);
  }

  /** Re-line one step back. Returns the now-current item (or null if at root). */
  back(): T | null {
    if (this.#stack.length < 2) return this.cell.get();
    this.#stack.pop();
    const head = this.#stack[this.#stack.length - 1] ?? null;
    this.cell.set(head);
    return head;
  }

  /** Re-line all the way to the first observation of this exploration. */
  origin(): T | null {
    if (this.#stack.length < 2) return this.cell.get();
    const root = this.#stack[0] ?? null;
    this.#stack.length = root === null ? 0 : 1;
    this.cell.set(root);
    return root;
  }

  /** Depth behind the current head (0 = at origin / nothing to go back to). */
  depth(): number {
    return Math.max(0, this.#stack.length - 1);
  }

  /** End the exploration (e.g. the panel closed): the line dissolves. */
  reset(): void {
    this.#stack.length = 0;
    this.cell.set(null);
  }
}
