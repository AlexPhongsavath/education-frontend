/**
 * Menu & pages: order and nesting by dragging a row's grip. Up and down moves it; pushed right while
 * dragging it goes under the menu-bar item above (a dropdown page), pushed left it becomes a menu-bar item.
 * A menu-bar item moves together with the pages under it. Mouse and touch (pointer events).
 * The same file is in the admin portal (education-admin-portal/src/menuDrag.ts): keep them alike.
 */
import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

export interface TreeItem {
  id: string;
  type?: string;
  parent?: string | undefined;
}

/** How far sideways (px) the pointer goes before a row moves in or out a level. */
const STEP = 40;

const unparent = <T extends TreeItem>(x: T): T => {
  const { parent: _drop, ...rest } = x;
  return rest as T;
};

/** The list as the menu shows it: each menu-bar item followed by the pages under it. */
export function treeOrder<T extends TreeItem>(items: T[]): T[] {
  const top = items.filter((x) => !x.parent || !items.some((p) => p.id === x.parent && !p.parent));
  return top.flatMap((x) => [x, ...items.filter((c) => c.parent === x.id && !top.includes(c))]);
}

/** Remove an item; the pages under it go back to the menu bar. */
export function removeItem<T extends TreeItem>(items: T[], i: number): T[] {
  const id = items[i]!.id;
  return items.filter((_, j) => j !== i).map((y) => (y.parent === id ? unparent(y) : y));
}

/**
 * Where the dragged block lands: `others` is the list without it, `slot` the gap it goes into (0 = first),
 * `want` the level the pointer asks for. A page can't sit at the top level between the pages of a dropdown,
 * so there it goes under that dropdown, or (a menu-bar item with pages, a heading) after it.
 */
export function project<T extends TreeItem>(others: T[], block: T[], slot: number, want: 0 | 1): T[] {
  const head = block[0]!;
  const canChild = block.length === 1 && head.type !== "heading";
  let depth: 0 | 1 = want === 1 && canChild && slot > 0 ? 1 : 0;
  if (depth === 0 && others[slot]?.parent) {
    if (canChild && slot > 0) depth = 1;
    else while (others[slot]?.parent) slot++;
  }
  let moved = block;
  if (depth === 1) {
    const prev = others[slot - 1]!;
    moved = [{ ...head, parent: prev.parent ?? prev.id }];
  } else if (head.parent) moved = [unparent(head), ...block.slice(1)];
  return [...others.slice(0, slot), ...moved, ...others.slice(slot)];
}

interface Drag<T> {
  ids: Set<string>;
  others: T[];
  mids: number[]; // the other rows’ vertical middles when the drag began, in the scrolled list’s coordinates
  scroller: HTMLElement; // what scrolls while dragging near its top or bottom edge
  x: number;
  y: number; // the pointer now (viewport)
  startX: number;
  depth: 0 | 1;
  preview: T[];
}

/** The nearest ancestor that scrolls vertically, or the page. */
function scrollerOf(el: HTMLElement | null): HTMLElement {
  for (let n = el?.parentElement; n; n = n.parentElement) {
    const o = getComputedStyle(n).overflowY;
    if ((o === "auto" || o === "scroll") && n.scrollHeight > n.clientHeight) return n;
  }
  return (document.scrollingElement as HTMLElement) ?? document.documentElement;
}
const EDGE = 70; // px from the top or bottom where dragging scrolls the list

/**
 * Drag state for a list of rows. Put `rowRef(id)` on each row and `grip(i)` on each row’s handle;
 * render `list` (the preview while dragging). `dragging(id)`: the rows being moved.
 * `flat`: a plain list (no nesting), rows only move up and down.
 */
export function useMenuDrag<T extends TreeItem>(items: T[], onChange: (items: T[]) => void, { flat = false }: { flat?: boolean } = {}) {
  const rows = useRef(new Map<string, HTMLElement>());
  const live = useRef<Drag<T> | null>(null);
  const [drag, setDrag] = useState<Drag<T> | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const update = () => {
    const d = live.current;
    if (!d) return;
    const dx = d.x - d.startX;
    const want: 0 | 1 = flat ? 0 : dx > STEP ? 1 : dx < -STEP ? 0 : d.depth;
    const y = d.y + d.scroller.scrollTop;
    const slot = d.mids.filter((m) => m < y).length;
    const block = items.filter((it) => d.ids.has(it.id));
    live.current = { ...d, preview: project(d.others, block, slot, want) };
    setDrag(live.current);
  };
  /** Near the top or bottom edge, scroll a little on every tick, and follow the pointer. */
  const tick = () => {
    const d = live.current;
    if (!d) return;
    const page = d.scroller === document.scrollingElement || d.scroller === document.documentElement;
    const box = page ? { top: 0, bottom: window.innerHeight } : d.scroller.getBoundingClientRect();
    const step = d.y < box.top + EDGE ? -14 : d.y > box.bottom - EDGE ? 14 : 0;
    if (step) {
      d.scroller.scrollBy({ top: step, behavior: "instant" }); // not smooth: the page has scroll-behavior: smooth
      update();
    }
  };

  const start = (i: number) => (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const x = items[i]!;
    const block = x.parent ? [x] : [x, ...items.filter((c) => c.parent === x.id)];
    const ids = new Set(block.map((b) => b.id));
    const others = items.filter((y) => !ids.has(y.id));
    const scroller = scrollerOf(rows.current.get(x.id) ?? null);
    const mids = others.map((y) => {
      const r = rows.current.get(y.id)?.getBoundingClientRect();
      return r ? r.top + r.height / 2 + scroller.scrollTop : 0;
    });
    live.current = { ids, others, mids, scroller, x: e.clientX, y: e.clientY, startX: e.clientX, depth: x.parent ? 1 : 0, preview: items };
    setDrag(live.current);
    // On the window, not the grip: the dragged row moves in the DOM while the preview changes,
    // and a moved element loses its pointer capture.
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId || !live.current) return;
      live.current = { ...live.current, x: ev.clientX, y: ev.clientY };
      update();
    };
    const end = (commit: boolean) => (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      window.clearInterval(timer.current);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      if (live.current && commit) onChange(live.current.preview);
      live.current = null;
      setDrag(null);
    };
    const up = end(true);
    const cancel = end(false);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.clearInterval(timer.current);
    timer.current = window.setInterval(tick, 16);
  };

  return {
    list: drag ? drag.preview : items,
    dragging: (id: string) => !!drag?.ids.has(id),
    rowRef: (id: string) => (el: HTMLElement | null) => {
      if (el) rows.current.set(id, el);
      else rows.current.delete(id);
    },
    grip: (i: number) => ({
      onPointerDown: start(i),
      style: { cursor: drag ? "grabbing" : "grab", touchAction: "none" } as const,
    }),
  };
}
