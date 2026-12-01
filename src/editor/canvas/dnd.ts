/**
 * Drag-and-drop engine. Works across the iframe boundary using pointer capture:
 * the source element keeps receiving pointer events while the cursor is over
 * the canvas, and we hit-test the iframe document ourselves.
 */
import type { ElementNode, Project } from '@shared/types';
import { COMPONENTS, canContain, createNode, instantiate } from '@shared/components';
import { SECTION_PRESETS } from '@shared/sections';
import { findNode, getPage, insertNode, moveNode } from '@shared/ops';
import { useEditor } from '../store';
import { frame } from './frame';

export type DragPayload = { kind: 'new'; type: string } | { kind: 'preset'; presetId: string } | { kind: 'move'; id: string };

export interface DropTarget {
  parentId: string | null;
  index: number;
  indicator: { x: number; y: number; w: number; h: number; box?: boolean; label?: string };
}

function payloadType(p: DragPayload, project: Project): string {
  if (p.kind === 'new') return p.type;
  if (p.kind === 'preset') return 'section';
  return findNode(project, p.id)?.node.type || 'section';
}

function isRow(holder: HTMLElement, win: Window): 'row' | 'column' | 'grid' {
  const cs = win.getComputedStyle(holder);
  if (cs.display.includes('grid')) return 'grid';
  if (cs.display.includes('flex') && cs.flexDirection.startsWith('row')) return 'row';
  return 'column';
}

function childIndexAt(holder: HTMLElement, node: ElementNode, x: number, y: number, win: Window): { index: number; indicator: DropTarget['indicator'] } {
  const kids = (node.children || []).map((c) => holder.querySelector(`:scope > [data-kid="${CSS.escape(c.id)}"]`) as HTMLElement | null).map((el, i) => ({ el, i })).filter((k) => k.el) as { el: HTMLElement; i: number }[];
  const hr = holder.getBoundingClientRect();
  if (!kids.length) return { index: 0, indicator: { x: hr.left + 4, y: hr.top + 4, w: hr.width - 8, h: hr.height - 8, box: true } };
  const mode = isRow(holder, win);
  if (mode === 'column') {
    for (const { el, i } of kids) {
      const r = el.getBoundingClientRect();
      if (y < r.top + r.height / 2) return { index: i, indicator: { x: r.left, y: r.top - 2, w: r.width, h: 3 } };
    }
    const last = kids[kids.length - 1].el.getBoundingClientRect();
    return { index: node.children!.length, indicator: { x: last.left, y: last.bottom + 1, w: last.width, h: 3 } };
  }
  // row / grid: find the nearest child by distance, then before/after along x
  let best = kids[0];
  let bestD = Infinity;
  for (const k of kids) {
    const r = k.el.getBoundingClientRect();
    const dx = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
    const dy = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
    const d = dx * dx + dy * dy * 4;
    if (d < bestD) {
      bestD = d;
      best = k;
    }
  }
  const r = best.el.getBoundingClientRect();
  const after = x > r.left + r.width / 2;
  return { index: best.i + (after ? 1 : 0), indicator: { x: (after ? r.right : r.left) - 1.5, y: r.top, w: 3, h: r.height } };
}

/** Hit-test the canvas at iframe coordinates. */
export function computeDrop(project: Project, pageId: string, payload: DragPayload, x: number, y: number): DropTarget | null {
  const doc = frame.doc;
  const win = frame.win;
  if (!doc || !win) return null;
  const page = getPage(project, pageId);
  const type = payloadType(payload, project);
  const draggedId = payload.kind === 'move' ? payload.id : null;
  const draggedEl = draggedId ? frame.el(draggedId) : null;
  const sectionLike = !!COMPONENTS[type]?.sectionLike;
  const rootAllowed = payload.kind !== 'move' || sectionLike;

  const rootTarget = (): DropTarget | null => {
    if (!rootAllowed) return null;
    const els = page.elements.map((e) => ({ e, el: frame.el(e.id) })).filter((x) => x.el) as { e: ElementNode; el: HTMLElement }[];
    const bodyW = doc.documentElement.clientWidth;
    for (let i = 0; i < els.length; i++) {
      const r = els[i].el.getBoundingClientRect();
      if (y < r.top + r.height / 2) {
        // keep navbars first and footers last
        let idx = page.elements.indexOf(els[i].e);
        if (type !== 'navbar' && page.elements[idx]?.type === 'navbar' && idx === 0) idx = 1;
        return { parentId: null, index: idx, indicator: { x: 0, y: r.top - 2, w: bodyW, h: 4, label: sectionLike ? undefined : 'New section' } };
      }
    }
    const last = els[els.length - 1]?.el.getBoundingClientRect();
    let idx = page.elements.length;
    if (type !== 'footer' && page.elements[idx - 1]?.type === 'footer') idx -= 1;
    const ref = idx < page.elements.length ? frame.el(page.elements[idx].id)?.getBoundingClientRect() : last;
    return { parentId: null, index: idx, indicator: { x: 0, y: (idx < page.elements.length ? ref?.top ?? 0 : last?.bottom ?? 40) - 2, w: bodyW, h: 4, label: sectionLike ? undefined : 'New section' } };
  };

  if (payload.kind === 'preset' || type === 'navbar' || type === 'footer' || type === 'section') return rootTarget();

  let el = doc.elementFromPoint(x, y) as HTMLElement | null;
  if (!el) return rootTarget();
  let nodeEl = el.closest('[data-kid]') as HTMLElement | null;
  if (draggedEl && nodeEl && (draggedEl === nodeEl || draggedEl.contains(nodeEl))) nodeEl = draggedEl.parentElement?.closest('[data-kid]') as HTMLElement | null;

  while (nodeEl) {
    const id = nodeEl.dataset.kid!;
    const loc = findNode(project, id, page.id);
    if (!loc) break;
    const node = loc.node;
    const def = COMPONENTS[node.type];
    const r = nodeEl.getBoundingClientRect();
    if (def?.container && canContain(node.type, type) && node.id !== draggedId) {
      const edge = Math.min(12, r.height / 4);
      const nearEdge = (node.children?.length ?? 0) > 0 && (y < r.top + edge || y > r.bottom - edge) && loc.parent !== null;
      if (!nearEdge) {
        const { index, indicator } = childIndexAt(nodeEl, node, x, y, win);
        return { parentId: node.id, index, indicator: { ...indicator, label: indicator.box ? `Into ${def.label}` : undefined } };
      }
    }
    // before/after this node within its parent
    const parentType = loc.parent ? loc.parent.type : null;
    if (parentType === null ? rootAllowed : canContain(parentType, type)) {
      if (parentType === null) return rootTarget();
      const parentEl = frame.el(loc.parent!.id)!;
      const mode = isRow(parentEl, win);
      const after = mode === 'column' ? y > r.top + r.height / 2 : x > r.left + r.width / 2;
      return {
        parentId: loc.parent!.id,
        index: loc.index + (after ? 1 : 0),
        indicator: mode === 'column' ? { x: r.left, y: (after ? r.bottom : r.top) - 1.5, w: r.width, h: 3 } : { x: (after ? r.right : r.left) - 1.5, y: r.top, w: 3, h: r.height },
      };
    }
    nodeEl = nodeEl.parentElement?.closest('[data-kid]') as HTMLElement | null;
  }
  return rootTarget();
}

/** Apply a drop. */
export function performDrop(payload: DragPayload, target: DropTarget): void {
  const { update, pageId } = useEditor.getState();
  if (payload.kind === 'new') {
    const node = createNode(payload.type);
    update(`Add ${COMPONENTS[payload.type]?.label}`, (d) => {
      insertNode(d, { pageId, parentId: target.parentId, index: target.index }, node);
    }, { select: node.id });
    afterInsert(node.id);
  } else if (payload.kind === 'preset') {
    const preset = SECTION_PRESETS.find((p) => p.id === payload.presetId)!;
    const node = instantiate(preset.create());
    adaptToSite(node);
    update(`Add ${preset.label}`, (d) => {
      insertNode(d, { pageId, parentId: null, index: target.index }, node);
    }, { select: node.id });
    afterInsert(node.id);
  } else {
    update('Move element', (d) => {
      moveNode(d, payload.id, { pageId, parentId: target.parentId, index: target.index });
    }, { select: payload.id });
  }
}

function afterInsert(id: string) {
  setTimeout(() => frame.scrollIntoView(id), 60);
}

/** Give inserted presets the site's own brand name. */
export function adaptToSite(node: ElementNode) {
  const project = useEditor.getState().project;
  if (!project) return;
  const name = project.settings.siteName || project.name;
  const walk = (n: ElementNode) => {
    if ((n.type === 'navbar' || n.type === 'footer') && n.props.logoText === 'Brand') n.props.logoText = name;
    if (n.type === 'footer' && typeof n.props.copyright === 'string') n.props.copyright = n.props.copyright.replace('Brand', name);
    n.children?.forEach(walk);
  };
  walk(node);
}

/** Default insertion point when an item is clicked instead of dragged. */
export function insertAtDefault(payload: DragPayload): void {
  const s = useEditor.getState();
  const project = s.project!;
  const page = getPage(project, s.pageId);
  const type = payloadType(payload, project);
  const sel = s.selectedId ? findNode(project, s.selectedId, page.id) : null;
  let target: DropTarget | null = null;
  const sectionLike = !!COMPONENTS[type]?.sectionLike || payload.kind === 'preset';
  if (!sectionLike && sel) {
    if (COMPONENTS[sel.node.type]?.container && canContain(sel.node.type, type)) target = { parentId: sel.node.id, index: sel.node.children?.length ?? 0, indicator: { x: 0, y: 0, w: 0, h: 0 } };
    else if (sel.parent && canContain(sel.parent.type, type)) target = { parentId: sel.parent.id, index: sel.index + 1, indicator: { x: 0, y: 0, w: 0, h: 0 } };
  }
  if (!target) {
    let index = page.elements.length;
    const topSel = sel ? page.elements.findIndex((e) => e.id === sel.path[0].id) : -1;
    if (topSel >= 0 && page.elements[topSel].type !== 'footer') index = topSel + 1;
    else if (page.elements[index - 1]?.type === 'footer') index -= 1;
    if (type === 'navbar') index = 0;
    if (type === 'footer') index = page.elements.length;
    target = { parentId: null, index, indicator: { x: 0, y: 0, w: 0, h: 0 } };
  }
  performDrop(payload, target);
}

// ---------------------------------------------------------------------------
// Pointer handling
// ---------------------------------------------------------------------------

export function beginDrag(e: React.PointerEvent | PointerEvent, payload: DragPayload, opts: { label: string; onClick?: () => void }): void {
  if (e.button !== 0) return;
  const target = e.currentTarget as HTMLElement;
  const pointerId = e.pointerId;
  const startX = e.clientX;
  const startY = e.clientY;
  let dragging = false;
  let ghost: HTMLDivElement | null = null;
  let drop: DropTarget | null = null;
  let scrollTimer: number | null = null;
  let lastClient = { x: startX, y: startY };
  try {
    target.setPointerCapture(pointerId);
  } catch {
    /* ignore */
  }

  const update = (clientX: number, clientY: number) => {
    lastClient = { x: clientX, y: clientY };
    const s = useEditor.getState();
    if (ghost) ghost.style.transform = `translate(${clientX + 14}px, ${clientY + 10}px)`;
    const pos = frame.toFrame(clientX, clientY, s.zoom);
    if (!pos || !pos.inside || !s.project) {
      drop = null;
      s.set({ dropIndicator: null });
      return;
    }
    drop = computeDrop(s.project, s.pageId, payload, pos.x, pos.y);
    s.set({ dropIndicator: drop ? drop.indicator : null });
    // auto-scroll near the edges
    const vh = frame.win!.innerHeight;
    const edge = 60;
    const dir = pos.y < edge ? -1 : pos.y > vh - edge ? 1 : 0;
    if (dir && !scrollTimer) {
      scrollTimer = window.setInterval(() => {
        frame.win?.scrollBy(0, dir * 18);
        update(lastClient.x, lastClient.y);
      }, 16);
    } else if (!dir && scrollTimer) {
      clearInterval(scrollTimer);
      scrollTimer = null;
    }
  };

  const onMove = (ev: PointerEvent) => {
    if (ev.pointerId !== pointerId) return;
    if (!dragging && Math.hypot(ev.clientX - startX, ev.clientY - startY) > 4) {
      dragging = true;
      useEditor.getState().set({ dragging: true, editingId: null });
      ghost = document.createElement('div');
      ghost.className = 'fixed left-0 top-0 z-[999] pointer-events-none rounded-md bg-brand-500 px-2.5 py-1 text-[12px] font-medium text-white shadow-xl shadow-black/40';
      ghost.textContent = opts.label;
      document.body.appendChild(ghost);
      document.body.style.cursor = 'grabbing';
    }
    if (dragging) update(ev.clientX, ev.clientY);
  };

  const finish = (ev: PointerEvent, cancelled = false) => {
    if (ev.pointerId !== pointerId) return;
    target.removeEventListener('pointermove', onMove);
    target.removeEventListener('pointerup', onUp);
    target.removeEventListener('pointercancel', onCancel);
    try {
      target.releasePointerCapture(pointerId);
    } catch {
      /* ignore */
    }
    if (scrollTimer) clearInterval(scrollTimer);
    ghost?.remove();
    document.body.style.cursor = '';
    useEditor.getState().set({ dragging: false, dropIndicator: null });
    if (dragging && drop && !cancelled) performDrop(payload, drop);
    else if (!dragging && !cancelled) opts.onClick?.();
  };
  const onUp = (ev: PointerEvent) => finish(ev);
  const onCancel = (ev: PointerEvent) => finish(ev, true);
  target.addEventListener('pointermove', onMove);
  target.addEventListener('pointerup', onUp);
  target.addEventListener('pointercancel', onCancel);
}
