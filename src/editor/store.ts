/**
 * Editor state (Zustand + Immer). All project mutations go through update(),
 * which records undo history and marks the project dirty for autosave.
 */
import { create } from 'zustand';
import { produce } from 'immer';
import type { Asset, Breakpoint, ElementNode, Page, Project } from '@shared/types';
import { findNode, getPage } from '@shared/ops';
import { uid } from '@shared/util';
import { api, ApiError } from '../lib/api';
import { toast } from '../ui/toast';

export type LeftTab = 'add' | 'layers' | 'pages' | 'assets' | 'theme' | 'versions' | 'issues';
export type RightTab = 'design' | 'ai';

export interface DropIndicator {
  x: number;
  y: number;
  w: number;
  h: number;
  box?: boolean;
  label?: string;
}

interface History {
  past: Project[];
  future: Project[];
  lastKey: string | null;
  lastTime: number;
}

export interface EditorState {
  project: Project | null;
  assets: Asset[];
  folders: string[];
  pageId: string;
  selectedId: string | null;
  hoveredId: string | null;
  breakpoint: Breakpoint;
  styleState: 'normal' | 'hover';
  zoom: number;
  history: History;
  dirty: boolean;
  saving: boolean;
  saveError: string | null;
  lastSavedAt: number | null;
  revision: number;
  clientId: string;
  leftTab: LeftTab | null;
  rightTab: RightTab;
  codeOpen: boolean;
  exportOpen: boolean;
  previewOpen: boolean;
  editingId: string | null;
  clipboard: ElementNode | null;
  dropIndicator: DropIndicator | null;
  dragging: boolean;
  /** Bumped when the canvas must re-measure overlays. */
  layoutTick: number;
  conflict: boolean;
  sectionPicker: number | null;
  remoteNotice: string | null;

  load: (project: Project, assets: Asset[], folders: string[]) => void;
  update: (label: string, recipe: (draft: Project) => void, opts?: { coalesce?: string; select?: string | null }) => boolean;
  undo: () => void;
  redo: () => void;
  select: (id: string | null) => void;
  hover: (id: string | null) => void;
  setPage: (id: string) => void;
  setBreakpoint: (bp: Breakpoint) => void;
  setZoom: (z: number) => void;
  set: (partial: Partial<EditorState>) => void;
  save: () => Promise<boolean>;
  reloadFromServer: (reason?: string) => Promise<void>;
  refreshAssets: () => Promise<void>;
}

const HISTORY_LIMIT = 120;
const COALESCE_MS = 900;

export const useEditor = create<EditorState>((set, get) => ({
  project: null,
  assets: [],
  folders: [],
  pageId: '',
  selectedId: null,
  hoveredId: null,
  breakpoint: 'desktop',
  styleState: 'normal',
  zoom: 1,
  history: { past: [], future: [], lastKey: null, lastTime: 0 },
  dirty: false,
  saving: false,
  saveError: null,
  lastSavedAt: null,
  revision: 0,
  clientId: uid(),
  leftTab: 'add',
  rightTab: 'design',
  codeOpen: false,
  exportOpen: false,
  previewOpen: false,
  editingId: null,
  clipboard: null,
  dropIndicator: null,
  dragging: false,
  layoutTick: 0,
  conflict: false,
  sectionPicker: null,
  remoteNotice: null,

  load: (project, assets, folders) => {
    const home = project.pages.find((p) => p.isHome) || project.pages[0];
    set({ project, assets, folders, pageId: home.id, revision: project.revision, selectedId: null, history: { past: [], future: [], lastKey: null, lastTime: 0 }, dirty: false, lastSavedAt: Date.now(), conflict: false });
  },

  update: (label, recipe, opts = {}) => {
    const { project, history } = get();
    if (!project) return false;
    let next: Project;
    try {
      next = produce(project, recipe);
    } catch (e) {
      toast((e as Error).message, 'error');
      return false;
    }
    if (next === project) return false;
    const now = Date.now();
    const coalesce = !!opts.coalesce && history.lastKey === opts.coalesce && now - history.lastTime < COALESCE_MS;
    const past = coalesce ? history.past : [...history.past.slice(-HISTORY_LIMIT), project];
    const patch: Partial<EditorState> = {
      project: next,
      dirty: true,
      history: { past, future: [], lastKey: opts.coalesce || label, lastTime: now },
    };
    if (opts.select !== undefined) patch.selectedId = opts.select;
    // keep selection valid
    const sel = opts.select !== undefined ? opts.select : get().selectedId;
    if (sel && !findNode(next, sel)) patch.selectedId = null;
    if (!next.pages.some((p) => p.id === get().pageId)) patch.pageId = (next.pages.find((p) => p.isHome) || next.pages[0]).id;
    set(patch);
    return true;
  },

  undo: () => {
    const { history, project } = get();
    if (!history.past.length || !project) return;
    const prev = history.past[history.past.length - 1];
    set({ project: prev, dirty: true, history: { past: history.past.slice(0, -1), future: [project, ...history.future], lastKey: null, lastTime: 0 } });
    fixSelection(get, set);
  },
  redo: () => {
    const { history, project } = get();
    if (!history.future.length || !project) return;
    const next = history.future[0];
    set({ project: next, dirty: true, history: { past: [...history.past, project], future: history.future.slice(1), lastKey: null, lastTime: 0 } });
    fixSelection(get, set);
  },

  select: (id) => set({ selectedId: id, editingId: get().editingId && get().editingId !== id ? null : get().editingId, rightTab: get().rightTab }),
  hover: (id) => {
    if (get().hoveredId !== id) set({ hoveredId: id });
  },
  setPage: (id) => set({ pageId: id, selectedId: null, hoveredId: null, editingId: null }),
  setBreakpoint: (bp) => set({ breakpoint: bp, layoutTick: get().layoutTick + 1 }),
  setZoom: (z) => set({ zoom: Math.min(2, Math.max(0.25, Math.round(z * 100) / 100)), layoutTick: get().layoutTick + 1 }),
  set: (partial) => set(partial),

  save: async () => {
    const { project, revision, saving, clientId } = get();
    if (!project || saving) return false;
    set({ saving: true });
    const snapshot = project;
    try {
      const res = await api.saveProject(snapshot, revision, clientId);
      const stillSame = get().project === snapshot;
      set({ saving: false, revision: res.revision, dirty: !stillSame, saveError: null, lastSavedAt: Date.now(), project: stillSame ? { ...snapshot, revision: res.revision, updatedAt: res.updatedAt } : get().project });
      return true;
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 409) set({ saving: false, conflict: true, saveError: err.message });
      else set({ saving: false, saveError: err.message });
      return false;
    }
  },

  reloadFromServer: async (reason) => {
    const { project, selectedId, pageId } = get();
    if (!project) return;
    const fresh = await api.getProject(project.id);
    set({
      project: fresh,
      revision: fresh.revision,
      dirty: false,
      conflict: false,
      saveError: null,
      selectedId: selectedId && findNode(fresh, selectedId) ? selectedId : null,
      pageId: fresh.pages.some((p) => p.id === pageId) ? pageId : (fresh.pages.find((p) => p.isHome) || fresh.pages[0]).id,
      history: { past: [...get().history.past, project].slice(-HISTORY_LIMIT), future: [], lastKey: null, lastTime: 0 },
      lastSavedAt: Date.now(),
    });
    if (reason) toast(reason, 'info');
  },

  refreshAssets: async () => {
    const id = get().project?.id;
    if (!id) return;
    const { assets, folders } = await api.listAssets(id);
    set({ assets, folders });
  },
}));

function fixSelection(get: () => EditorState, set: (p: Partial<EditorState>) => void) {
  const { project, selectedId, pageId } = get();
  if (!project) return;
  const patch: Partial<EditorState> = {};
  if (selectedId && !findNode(project, selectedId)) patch.selectedId = null;
  if (!project.pages.some((p) => p.id === pageId)) patch.pageId = (project.pages.find((p) => p.isHome) || project.pages[0]).id;
  if (Object.keys(patch).length) set(patch);
}

// ---------------------------------------------------------------------------
// Selectors
// ---------------------------------------------------------------------------

export function useCurrentPage(): Page | null {
  return useEditor((s) => {
    if (!s.project) return null;
    try {
      return getPage(s.project, s.pageId);
    } catch {
      return s.project.pages[0] || null;
    }
  });
}

export function useSelectedNode(): ElementNode | null {
  return useEditor((s) => (s.project && s.selectedId ? findNode(s.project, s.selectedId)?.node ?? null : null));
}

export function currentPage(): Page {
  const s = useEditor.getState();
  return getPage(s.project!, s.pageId);
}

// Expose the store for debugging and end-to-end tests.
if (typeof window !== 'undefined') (window as any).__kepEditor = useEditor;
