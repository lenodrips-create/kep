import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Plus, Layers, Files, Image as ImageIcon, Palette, History, ShieldCheck, Monitor, Tablet, Smartphone, Undo2, Redo2, Code2, Play, Download, ChevronDown, Minus, Sparkles, SlidersHorizontal, Cloud, CloudOff, Loader2, FileText, Home, Check, Bookmark } from 'lucide-react';
import type { Breakpoint } from '@shared/types';
import { inspectProject } from '@shared/inspect';
import { api, STATIC } from '../lib/api';
import { cn, modKey, timeAgo } from '../lib/utils';
import { IconButton, Segmented, Spinner, Button } from '../ui/controls';
import { Menu } from '../ui/menu';
import { promptDialog } from '../ui/modal';
import { toast } from '../ui/toast';
import { useEditor, type LeftTab } from './store';
import Canvas from './canvas/Canvas';
import { handleShortcut } from './actions';
import AddPanel, { SectionPickerModal } from './panels/AddPanel';
import LayersPanel from './panels/LayersPanel';
import PagesPanel from './panels/PagesPanel';
import AssetsPanel from './panels/AssetManager';
import ThemePanel from './panels/ThemePanel';
import VersionsPanel, { saveNamedVersion } from './panels/VersionsPanel';
import IssuesPanel from './panels/IssuesPanel';
import Inspector from './inspector/Inspector';
import AIPanel from './panels/AIPanel';
import CodeEditor from './panels/CodeEditor';
import ExportDialog from './panels/ExportDialog';
import PreviewModal from './panels/PreviewModal';
import { Logo } from '../pages/AppShell';

const LEFT_TABS: { id: LeftTab; label: string; icon: typeof Plus }[] = [
  { id: 'add', label: 'Add elements', icon: Plus },
  { id: 'layers', label: 'Layers', icon: Layers },
  { id: 'pages', label: 'Pages & menu', icon: Files },
  { id: 'assets', label: 'Assets', icon: ImageIcon },
  { id: 'theme', label: 'Theme & site settings', icon: Palette },
  { id: 'versions', label: 'Version history', icon: History },
  { id: 'issues', label: 'Site check', icon: ShieldCheck },
];

export default function Editor() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const project = useEditor((s) => s.project);
  const leftTab = useEditor((s) => s.leftTab);
  const rightTab = useEditor((s) => s.rightTab);
  const [error, setError] = useState<string | null>(null);

  // load
  useEffect(() => {
    let cancelled = false;
    useEditor.setState({ project: null });
    Promise.all([api.getProject(projectId!), api.listAssets(projectId!)])
      .then(([p, a]) => !cancelled && useEditor.getState().load(p, a.assets, a.folders))
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  // autosave (debounced)
  useEffect(() => {
    let timer: number | undefined;
    const unsub = useEditor.subscribe((s, prev) => {
      if (s.project !== prev.project && s.dirty && !s.conflict) {
        clearTimeout(timer);
        timer = window.setTimeout(() => useEditor.getState().save(), 1200);
      }
    });
    return () => {
      unsub();
      clearTimeout(timer);
    };
  }, []);

  // live updates from Claude / MCP / other tabs
  useEffect(() => {
    if (!projectId || STATIC) return;
    const es = new EventSource(`/api/projects/${projectId}/events`);
    es.addEventListener('project.updated', async (ev) => {
      const data = JSON.parse((ev as MessageEvent).data);
      const s = useEditor.getState();
      if (data.clientId === s.clientId || data.revision <= s.revision || s.saving) return;
      if (data.source === 'ai') return; // the AI panel reloads itself
      if (s.dirty) {
        useEditor.setState({ conflict: true });
        return;
      }
      await s.reloadFromServer();
      toast(data.source === 'mcp' ? `Claude updated the site: ${String(data.label || '').replace(/^Claude via [^:]+: /, '')}` : 'Project updated from another window', 'info', { action: { label: 'Undo', onClick: () => useEditor.getState().undo() } });
    });
    es.addEventListener('assets.updated', () => useEditor.getState().refreshAssets());
    es.addEventListener('project.deleted', () => {
      toast('This project was deleted', 'error');
      navigate('/');
    });
    return () => es.close();
  }, [projectId, navigate]);

  // shortcuts & leave warning
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => handleShortcut(e);
    const onBefore = (e: BeforeUnloadEvent) => {
      if (useEditor.getState().dirty) {
        useEditor.getState().save();
        e.preventDefault();
      }
    };
    const onSaveVersion = () => saveNamedVersion();
    window.addEventListener('keydown', onKey);
    window.addEventListener('beforeunload', onBefore);
    window.addEventListener('kep:save-version', onSaveVersion);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('beforeunload', onBefore);
      window.removeEventListener('kep:save-version', onSaveVersion);
    };
  }, []);

  if (error) return <div className="grid h-full place-items-center text-center"><div><div className="mb-2 text-[15px] text-white">Couldn’t open this project</div><div className="mb-4 text-ink-300">{error}</div><Link to="/"><Button variant="primary">Back to projects</Button></Link></div></div>;
  if (!project) return <div className="grid h-full place-items-center text-ink-300"><Spinner /></div>;

  return (
    <div className="flex h-full flex-col overflow-hidden" data-testid="editor">
      <Topbar />
      <div className="flex min-h-0 flex-1">
        <LeftRail />
        {leftTab && (
          <aside className="w-[272px] shrink-0 border-r border-white/[0.06] bg-ink-800" data-testid={`left-panel-${leftTab}`}>
            {leftTab === 'add' && <AddPanel />}
            {leftTab === 'layers' && <LayersPanel />}
            {leftTab === 'pages' && <PagesPanel />}
            {leftTab === 'assets' && <AssetsPanel />}
            {leftTab === 'theme' && <ThemePanel />}
            {leftTab === 'versions' && <VersionsPanel />}
            {leftTab === 'issues' && <IssuesPanel />}
          </aside>
        )}
        <Canvas />
        <aside className="flex w-[300px] shrink-0 flex-col border-l border-white/[0.06] bg-ink-800">
          <div className="flex shrink-0 gap-1 border-b border-white/[0.06] p-1.5">
            <RightTabButton id="design" icon={<SlidersHorizontal size={13} />} label="Design" />
            <RightTabButton id="ai" icon={<Sparkles size={13} />} label="AI Assistant" />
          </div>
          <div className="min-h-0 flex-1">{rightTab === 'design' ? <Inspector /> : <AIPanel />}</div>
        </aside>
      </div>
      <CodeEditor />
      <ExportDialog />
      <PreviewModal />
      <SectionPickerModal />
      <ConflictBanner />
    </div>
  );
}

function RightTabButton({ id, icon, label }: { id: 'design' | 'ai'; icon: React.ReactNode; label: string }) {
  const active = useEditor((s) => s.rightTab === id);
  return (
    <button onClick={() => useEditor.getState().set({ rightTab: id })} className={cn('flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md text-[12px] font-medium transition', active ? 'bg-white/[0.08] text-white' : 'text-ink-300 hover:text-ink-100')} data-testid={`tab-${id}`}>
      {icon}{label}
    </button>
  );
}

function LeftRail() {
  const leftTab = useEditor((s) => s.leftTab);
  const project = useEditor((s) => s.project)!;
  const assets = useEditor((s) => s.assets);
  const [issueCount, setIssueCount] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setIssueCount(inspectProject(project, { assets }).filter((i) => i.severity !== 'info').length), 400);
    return () => clearTimeout(t);
  }, [project, assets]);
  return (
    <nav className="flex w-12 shrink-0 flex-col items-center gap-1 border-r border-white/[0.06] bg-ink-850 py-2">
      {LEFT_TABS.map((t) => (
        <div key={t.id} className="relative">
          <IconButton label={t.label} active={leftTab === t.id} onClick={() => useEditor.getState().set({ leftTab: leftTab === t.id ? null : t.id })} data-testid={`rail-${t.id}`}>
            <t.icon size={17} strokeWidth={1.8} />
          </IconButton>
          {t.id === 'issues' && issueCount > 0 && <span className="pointer-events-none absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-warn px-1 text-[9.5px] font-bold text-black">{issueCount}</span>}
        </div>
      ))}
    </nav>
  );
}

function Topbar() {
  const project = useEditor((s) => s.project)!;
  const pageId = useEditor((s) => s.pageId);
  const breakpoint = useEditor((s) => s.breakpoint);
  const zoom = useEditor((s) => s.zoom);
  const canUndo = useEditor((s) => s.history.past.length > 0);
  const canRedo = useEditor((s) => s.history.future.length > 0);
  const s = useEditor.getState;
  const page = project.pages.find((p) => p.id === pageId) || project.pages[0];
  const rename = async () => {
    const name = await promptDialog({ title: 'Rename project', initial: project.name, confirmLabel: 'Rename' });
    if (name) s().update('Rename project', (d) => { d.name = name; });
  };
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-white/[0.06] bg-ink-850 px-2">
      <Link to="/" className="grid h-8 w-8 place-items-center rounded-md hover:bg-white/[0.06]" title="Back to projects" onClick={() => s().dirty && s().save()}><Logo size={22} /></Link>
      <button onClick={rename} className="max-w-[180px] truncate rounded-md px-2 py-1 text-[13px] font-semibold text-ink-50 hover:bg-white/[0.06]" title="Rename project">{project.name}</button>
      <div className="h-5 w-px bg-white/[0.08]" />
      <Menu
        align="start"
        trigger={(t) => (
          <button {...t} className="flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[12.5px] text-ink-100 hover:bg-white/[0.06]" data-testid="page-switcher">
            {page.isHome ? <Home size={13} className="text-brand-400" /> : <FileText size={13} className="text-ink-300" />}
            {page.name}
            <ChevronDown size={13} className="text-ink-400" />
          </button>
        )}
        items={[
          ...project.pages.map((p) => ({ label: p.name, icon: p.id === pageId ? <Check size={13} /> : p.isHome ? <Home size={13} /> : <FileText size={13} />, onClick: () => s().setPage(p.id) })),
          { divider: true, label: '' },
          { label: 'Manage pages…', icon: <Files size={13} />, onClick: () => s().set({ leftTab: 'pages' }) },
        ]}
      />

      <div className="mx-auto flex items-center gap-2">
        <Segmented
          value={breakpoint}
          onChange={(v) => s().setBreakpoint(v as Breakpoint)}
          options={[
            { value: 'desktop', label: <Monitor size={14} />, title: 'Desktop' },
            { value: 'tablet', label: <Tablet size={14} />, title: 'Tablet (≤ 991px)' },
            { value: 'mobile', label: <Smartphone size={14} />, title: 'Mobile (≤ 767px)' },
          ]}
          className="w-[120px]"
        />
        <div className="flex items-center rounded-md border border-white/[0.06] bg-ink-850">
          <IconButton size="sm" label="Zoom out" onClick={() => { window.dispatchEvent(new Event('kep:zoom-manual')); s().setZoom(zoom - 0.1); }}><Minus size={13} /></IconButton>
          <button className="w-12 text-center text-[11.5px] tabular-nums text-ink-200 hover:text-white" title="Fit to screen" onClick={() => window.dispatchEvent(new Event('kep:zoom-fit'))}>{Math.round(zoom * 100)}%</button>
          <IconButton size="sm" label="Zoom in" onClick={() => { window.dispatchEvent(new Event('kep:zoom-manual')); s().setZoom(zoom + 0.1); }}><Plus size={13} /></IconButton>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <IconButton label={`Undo (${modKey}Z)`} disabled={!canUndo} onClick={() => s().undo()} data-testid="undo"><Undo2 size={16} /></IconButton>
        <IconButton label={`Redo (${modKey}⇧Z)`} disabled={!canRedo} onClick={() => s().redo()} data-testid="redo"><Redo2 size={16} /></IconButton>
        <SaveStatus />
        <div className="mx-1 h-5 w-px bg-white/[0.08]" />
        <Button variant="ghost" size="sm" icon={<Code2 size={14} />} onClick={() => s().set({ codeOpen: !s().codeOpen })} data-testid="open-code">Code</Button>
        <Button variant="ghost" size="sm" icon={<Play size={13} />} onClick={() => s().set({ previewOpen: true })} data-testid="open-preview">Preview</Button>
        <Button variant="primary" size="sm" icon={<Download size={13} />} onClick={() => s().set({ exportOpen: true })} data-testid="open-export">Export</Button>
      </div>
    </header>
  );
}

function SaveStatus() {
  const dirty = useEditor((s) => s.dirty);
  const saving = useEditor((s) => s.saving);
  const saveError = useEditor((s) => s.saveError);
  const lastSavedAt = useEditor((s) => s.lastSavedAt);
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 15000);
    return () => clearInterval(t);
  }, []);
  const label = saving ? 'Saving…' : saveError ? 'Not saved' : dirty ? 'Unsaved changes' : `Saved${lastSavedAt ? ` · ${timeAgo(new Date(lastSavedAt).toISOString())}` : ''}`;
  return (
    <Menu
      trigger={(t) => (
        <button {...t} className={cn('flex h-8 items-center gap-1.5 rounded-md px-2 text-[11.5px] hover:bg-white/[0.06]', saveError ? 'text-danger' : 'text-ink-300')} title={saveError || 'All changes are saved automatically'} data-testid="save-status">
          {saving ? <Loader2 size={13} className="animate-spin" /> : saveError ? <CloudOff size={13} /> : <Cloud size={13} />}
          <span className="hidden xl:inline">{label}</span>
        </button>
      )}
      items={[
        { label: 'Save now', icon: <Cloud size={13} />, onClick: () => useEditor.getState().save().then((ok) => ok && toast('Saved', 'success')) },
        { label: 'Save as named version…', icon: <Bookmark size={13} />, shortcut: `${modKey}S`, onClick: saveNamedVersion },
        { label: 'Version history', icon: <History size={13} />, onClick: () => useEditor.getState().set({ leftTab: 'versions' }) },
      ]}
    />
  );
}

function ConflictBanner() {
  const conflict = useEditor((s) => s.conflict);
  const ref = useRef(false);
  if (!conflict) {
    ref.current = false;
    return null;
  }
  return (
    <div className="fixed left-1/2 top-14 z-[450] flex -translate-x-1/2 animate-slide-up items-center gap-3 rounded-lg border border-warn/30 bg-ink-700 px-4 py-2.5 text-[12.5px] text-ink-100 shadow-2xl">
      <span>This site was changed elsewhere (e.g. by Claude) while you had unsaved edits.</span>
      <Button size="sm" variant="primary" onClick={() => useEditor.getState().reloadFromServer('Loaded the latest version. Your previous state is in undo history.')}>Load latest</Button>
      <Button size="sm" variant="ghost" onClick={async () => {
        const s = useEditor.getState();
        const fresh = await api.getProject(s.project!.id);
        useEditor.setState({ revision: fresh.revision, conflict: false });
        await s.save();
        toast('Kept your version (the other change is in version history)', 'info');
      }}>Keep mine</Button>
    </div>
  );
}
