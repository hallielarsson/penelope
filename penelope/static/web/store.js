// The reactive read-projection core. The reactivity Hallie likes about React
// (a measurement changes -> the view recomputes) IS Penelope's read-at-prehension:
// the view is a PROJECTION of current state, recomputed when state is re-observed,
// never a stored render. This is ~40 LOC instead of a framework's borrowed
// substance-metaphysics. No virtual DOM, no components-as-things — just: hold a
// value, notify on change, let the view re-read.
var __classPrivateFieldSet = (this && this.__classPrivateFieldSet) || function (receiver, state, value, kind, f) {
    if (kind === "m") throw new TypeError("Private method is not writable");
    if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a setter");
    if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot write private member to an object whose class did not declare it");
    return (kind === "a" ? f.call(receiver, value) : f ? f.value = value : state.set(receiver, value)), value;
};
var __classPrivateFieldGet = (this && this.__classPrivateFieldGet) || function (receiver, state, kind, f) {
    if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a getter");
    if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot read private member from an object whose class did not declare it");
    return kind === "m" ? f : kind === "a" ? f.call(receiver) : f ? f.value : state.get(receiver);
};
var _Cell_value, _Cell_subs, _NavLine_stack;
/** A single observable cell. set() re-observes -> notifies -> views re-project. */
export class Cell {
    constructor(initial) {
        _Cell_value.set(this, void 0);
        _Cell_subs.set(this, new Set());
        __classPrivateFieldSet(this, _Cell_value, initial, "f");
    }
    get() {
        return __classPrivateFieldGet(this, _Cell_value, "f");
    }
    /** Re-observe with a new value. Equality-gated: an identical read is inert
     *  (it moves no needle), so it notifies nobody — only a real change recomputes. */
    set(next) {
        if (Object.is(next, __classPrivateFieldGet(this, _Cell_value, "f")))
            return;
        __classPrivateFieldSet(this, _Cell_value, next, "f");
        for (const sub of __classPrivateFieldGet(this, _Cell_subs, "f"))
            sub(next);
    }
    /** Subscribe; returns an unsubscribe. Fires once immediately (the current read). */
    subscribe(sub) {
        __classPrivateFieldGet(this, _Cell_subs, "f").add(sub);
        sub(__classPrivateFieldGet(this, _Cell_value, "f"));
        return () => __classPrivateFieldGet(this, _Cell_subs, "f").delete(sub);
    }
}
_Cell_value = new WeakMap(), _Cell_subs = new WeakMap();
/** A reversible navigation line: a stack of observations you can walk back along.
 *  This is RE-LINING, not undo — a different thread through the shared frame
 *  (PHILOSOPHY: re-prehension reaches forward along your own line; "back" is a
 *  new line through the same frame). Used by the traversal view's Back/Origin. */
export class NavLine {
    constructor() {
        _NavLine_stack.set(this, []);
        this.cell = new Cell(null);
    }
    /** Walk forward to a new occasion (push). A repeat of the head is inert. */
    go(item) {
        if (__classPrivateFieldGet(this, _NavLine_stack, "f").length && Object.is(__classPrivateFieldGet(this, _NavLine_stack, "f")[__classPrivateFieldGet(this, _NavLine_stack, "f").length - 1], item))
            return;
        __classPrivateFieldGet(this, _NavLine_stack, "f").push(item);
        this.cell.set(item);
    }
    /** Re-line one step back. Returns the now-current item (or null if at root). */
    back() {
        if (__classPrivateFieldGet(this, _NavLine_stack, "f").length < 2)
            return this.cell.get();
        __classPrivateFieldGet(this, _NavLine_stack, "f").pop();
        const head = __classPrivateFieldGet(this, _NavLine_stack, "f")[__classPrivateFieldGet(this, _NavLine_stack, "f").length - 1] ?? null;
        this.cell.set(head);
        return head;
    }
    /** Re-line all the way to the first observation of this exploration. */
    origin() {
        if (__classPrivateFieldGet(this, _NavLine_stack, "f").length < 2)
            return this.cell.get();
        const root = __classPrivateFieldGet(this, _NavLine_stack, "f")[0] ?? null;
        __classPrivateFieldGet(this, _NavLine_stack, "f").length = root === null ? 0 : 1;
        this.cell.set(root);
        return root;
    }
    /** Depth behind the current head (0 = at origin / nothing to go back to). */
    depth() {
        return Math.max(0, __classPrivateFieldGet(this, _NavLine_stack, "f").length - 1);
    }
    /** End the exploration (e.g. the panel closed): the line dissolves. */
    reset() {
        __classPrivateFieldGet(this, _NavLine_stack, "f").length = 0;
        this.cell.set(null);
    }
}
_NavLine_stack = new WeakMap();
//# sourceMappingURL=store.js.map