import { COMPONENTS, canContain, cloneWithNewIds } from '@shared/components';
import { duplicateNode, findNode, insertNode, removeNode, shiftNode } from '@shared/ops';
import { useEditor } from './store';
import { frame } from './canvas/frame';
import { toast } from '../ui/toast';
import { modKey } from '../lib/utils';

const st = () => useEditor.getState();

export function deleteElement(id = st().selectedId) {
  if (!id) return;
  const loc = findNode(st().project!, id);
  if (!loc) return;
  const label = COMPONENTS[loc.node.type]?.label || loc.node.type;
  const nextSel = loc.parent?.id ?? null;
  st().update(`Delete ${label}`, (d) => {
    removeNode(d, id);
  }, { select: nextSel });
  toast(`${label} deleted`, 'info', { action: { label: 'Undo', onClick: () => st().undo() } });
}

export function duplicateElement(id = st().selectedId) {
  if (!id) return;
  let newId: string | null = null;
  st().update('Duplicate element', (d) => {
    newId = duplicateNode(d, id).id;
  });
  if (newId) st().select(newId);
}

export function moveElement(delta: number, id = st().selectedId) {
  if (!id) return;
  st().update(delta < 0 ? 'Move up' : 'Move down', (d) => {
    shiftNode(d, id, delta);
  });
  setTimeout(() => frame.scrollIntoView(id), 50);
}

export function selectParent() {
  const { selectedId, project } = st();
  if (!selectedId || !project) return;
  const loc = findNode(project, selectedId);
  if (loc?.parent) st().select(loc.parent.id);
}

export function copyElement(id = st().selectedId) {
  if (!id) return;
  const loc = findNode(st().project!, id);
  if (!loc) return;
  st().set({ clipboard: JSON.parse(JSON.stringify(loc.node)) });
  try {
    localStorage.setItem('kep-clipboard', JSON.stringify(loc.node));
  } catch {
    /* ignore */
  }
  toast(`Copied ${COMPONENTS[loc.node.type]?.label} — paste with ${modKey}V (works across pages and projects)`);
}

export function pasteElement() {
  const s = st();
  let clip = s.clipboard;
  try {
    const stored = localStorage.getItem('kep-clipboard');
    if (stored) clip = JSON.parse(stored);
  } catch {
    /* ignore */
  }
  if (!clip || !s.project) return;
  const node = cloneWithNewIds(clip);
  const sel = s.selectedId ? findNode(s.project, s.selectedId, s.pageId) : null;
  let parentId: string | null = null;
  let index: number | undefined;
  if (sel) {
    if (COMPONENTS[sel.node.type]?.container && canContain(sel.node.type, node.type)) parentId = sel.node.id;
    else if (sel.parent && canContain(sel.parent.type, node.type)) {
      parentId = sel.parent.id;
      index = sel.index + 1;
    } else index = s.project.pages.find((p) => p.id === s.pageId)!.elements.indexOf(sel.path[0]) + 1;
  }
  s.update('Paste', (d) => {
    insertNode(d, { pageId: s.pageId, parentId, index }, node);
  }, { select: node.id });
}

export function isTypingTarget(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable || !!el.closest?.('.cm-editor');
}

/** Global editor keyboard shortcuts (attached to the window and the canvas iframe). */
export function handleShortcut(e: KeyboardEvent) {
  const s = st();
  if (!s.project) return;
  const mod = e.metaKey || e.ctrlKey;
  const key = e.key.toLowerCase();
  if (mod && key === 's') {
    e.preventDefault();
    window.dispatchEvent(new CustomEvent('kep:save-version'));
    return;
  }
  if (isTypingTarget(e.target) || s.editingId) return;
  if (mod && key === 'z') {
    e.preventDefault();
    e.shiftKey ? s.redo() : s.undo();
  } else if (mod && key === 'y') {
    e.preventDefault();
    s.redo();
  } else if (mod && key === 'd') {
    e.preventDefault();
    duplicateElement();
  } else if (mod && key === 'c' && s.selectedId) {
    e.preventDefault();
    copyElement();
  } else if (mod && key === 'v') {
    e.preventDefault();
    pasteElement();
  } else if ((key === 'delete' || key === 'backspace') && s.selectedId) {
    e.preventDefault();
    deleteElement();
  } else if (key === 'escape') {
    if (s.selectedId) {
      const loc = findNode(s.project, s.selectedId);
      s.select(loc?.parent?.id ?? null);
    }
  } else if (key === 'arrowup' && e.altKey && s.selectedId) {
    e.preventDefault();
    moveElement(-1);
  } else if (key === 'arrowdown' && e.altKey && s.selectedId) {
    e.preventDefault();
    moveElement(1);
  } else if (key === '/' && !mod) {
    e.preventDefault();
    s.set({ rightTab: 'ai' });
    setTimeout(() => document.getElementById('kep-ai-input')?.focus(), 30);
  } else if (mod && (key === '=' || key === '+')) {
    e.preventDefault();
    s.setZoom(s.zoom + 0.1);
  } else if (mod && key === '-') {
    e.preventDefault();
    s.setZoom(s.zoom - 0.1);
  } else if (key === 'p' && e.shiftKey && mod) {
    e.preventDefault();
    s.set({ previewOpen: true });
  }
}
