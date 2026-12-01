import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Sparkles, LayoutTemplate, Search, MoreHorizontal, Copy, Pencil, Trash2, ExternalLink, FileUp, ArrowRight, FilePlus2, Clock } from 'lucide-react';
import type { ProjectSummary } from '@shared/types';
import { TEMPLATES } from '@shared/templates';
import { api, STATIC } from '../lib/api';
import type { Project } from '@shared/types';
import { previewDocument } from '../components/SitePreview';
import { cn, timeAgo } from '../lib/utils';
import { Button, Empty, Select, Spinner } from '../ui/controls';
import { Menu } from '../ui/menu';
import { confirmDialog, promptDialog } from '../ui/modal';
import { toast } from '../ui/toast';
import { SitePreview } from '../components/SitePreview';
import { templateHtml } from './Templates';

const PROMPT_IDEAS = ['A professional homepage for a plumbing company in Austin', 'A premium modern restaurant called “Saffron Room”', 'A portfolio for a wedding photographer', 'A landing page for an AI note-taking app'];

export default function Dashboard() {
  const nav = useNavigate();
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'updated' | 'name' | 'created'>('updated');
  const [prompt, setPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [creating, setCreating] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const load = () => api.listProjects().then(setProjects).catch((e) => toast(e.message, 'error'));
  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const list = (projects || []).filter((p) => p.name.toLowerCase().includes(query.toLowerCase()));
    return [...list].sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : sort === 'created' ? b.createdAt.localeCompare(a.createdAt) : b.updatedAt.localeCompare(a.updatedAt)));
  }, [projects, query, sort]);
  const recent = useMemo(() => [...(projects || [])].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3), [projects]);

  async function createBlank() {
    const name = await promptDialog({ title: 'New blank site', label: 'Site name', initial: 'My new site', confirmLabel: 'Create site' });
    if (!name) return;
    setCreating(true);
    try {
      const p = await api.createProject({ name });
      nav(`/editor/${p.id}`);
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setCreating(false);
    }
  }

  async function generate(text = prompt) {
    if (text.trim().length < 3) return toast('Describe the website you want first.', 'info');
    setGenerating(true);
    try {
      const p = await api.generateProject({ prompt: text.trim() });
      toast(`Generated “${p.name}” with ${p.pages.length} pages`, 'success');
      nav(`/editor/${p.id}`);
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setGenerating(false);
    }
  }

  async function rename(p: ProjectSummary) {
    const name = await promptDialog({ title: 'Rename project', initial: p.name, confirmLabel: 'Rename' });
    if (!name || name === p.name) return;
    await api.renameProject(p.id, name).catch((e) => toast(e.message, 'error'));
    load();
  }
  async function duplicate(p: ProjectSummary) {
    const copy = await api.duplicateProject(p.id).catch((e) => toast(e.message, 'error'));
    if (copy) toast(`Duplicated as “${copy.name}”`, 'success');
    load();
  }
  async function remove(p: ProjectSummary) {
    const ok = await confirmDialog({ title: 'Delete project?', message: <>“{p.name}” and all its pages, versions and uploaded files will be permanently deleted. This can’t be undone.</>, confirmLabel: 'Delete project', danger: true });
    if (!ok) return;
    await api.deleteProject(p.id).catch((e) => toast(e.message, 'error'));
    toast('Project deleted', 'success');
    load();
  }
  async function importFile(file: File) {
    try {
      const data = JSON.parse(await file.text());
      const p = await api.importProject(data.project || data, data.assets);
      toast(`Imported “${p.name}”`, 'success');
      load();
    } catch (e) {
      toast(`Import failed: ${(e as Error).message}`, 'error');
    }
  }

  return (
    <div className="mx-auto max-w-[1320px] px-10 py-9">
      <header className="mb-8 flex items-end justify-between gap-6">
        <div>
          <h1 className="text-[24px] font-semibold tracking-tight text-white">Projects</h1>
          <p className="mt-1 text-[13px] text-ink-300">Design, edit and export websites — visually, with AI, or with Claude Code.</p>
        </div>
        <div className="flex gap-2">
          <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])} />
          <Button variant="ghost" icon={<FileUp size={14} />} onClick={() => fileInput.current?.click()}>Import</Button>
          <Button variant="primary" icon={<Plus size={15} />} onClick={createBlank} loading={creating}>New site</Button>
        </div>
      </header>

      {STATIC && (
        <div className="mb-6 flex items-start gap-3 rounded-lg border border-white/[0.07] bg-ink-800 px-4 py-3 text-[12.5px] leading-relaxed text-ink-300" data-testid="storage-notice">
          <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-ok" />
          <span>Your projects are saved automatically <b className="text-ink-100">in this browser on this device</b>. To move a site to another computer, open it and use <b className="text-ink-100">Export → Project backup</b>, then <b className="text-ink-100">Import</b> it there.</span>
        </div>
      )}
      <section className="mb-10 grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_1fr_1fr]">
        <div className="relative overflow-hidden rounded-xl border border-brand-500/25 bg-[radial-gradient(120%_120%_at_0%_0%,rgba(91,140,255,.22),transparent_55%),linear-gradient(180deg,#15161d,#121318)] p-5">
          <div className="mb-3 flex items-center gap-2 text-[13px] font-semibold text-white">
            <Sparkles size={15} className="text-brand-400" /> Generate a website with AI
          </div>
          <form onSubmit={(e) => { e.preventDefault(); generate(); }}>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) generate(); }}
              rows={3}
              placeholder="Describe your business, e.g. “A professional homepage for a plumbing company called FlowRight”"
              className="w-full resize-none rounded-lg border border-white/[0.08] bg-ink-900/70 px-3 py-2.5 text-[13px] leading-relaxed text-white outline-none placeholder:text-ink-400 focus:border-brand-500/60"
            />
            <div className="mt-2.5 flex items-center justify-between gap-3">
              <div className="flex min-w-0 flex-wrap gap-1.5">
                {PROMPT_IDEAS.slice(0, 2).map((idea) => (
                  <button type="button" key={idea} onClick={() => setPrompt(idea)} className="truncate rounded-full border border-white/[0.08] px-2.5 py-1 text-[11px] text-ink-300 hover:border-white/20 hover:text-ink-100">{idea}</button>
                ))}
              </div>
              <Button type="submit" variant="primary" loading={generating} icon={<Sparkles size={14} />}>Generate</Button>
            </div>
          </form>
        </div>
        <button onClick={createBlank} className="group flex flex-col justify-between rounded-xl border border-white/[0.07] bg-ink-800 p-5 text-left transition hover:border-white/[0.14] hover:bg-ink-750">
          <div className="grid h-10 w-10 place-items-center rounded-lg bg-white/[0.06] text-ink-100 transition group-hover:bg-white/[0.1]"><FilePlus2 size={19} /></div>
          <div>
            <div className="mt-6 text-[14px] font-semibold text-white">Blank site</div>
            <div className="mt-1 text-[12.5px] text-ink-300">Start with an empty canvas and build it your way.</div>
          </div>
        </button>
        <Link to="/templates" className="group flex flex-col justify-between rounded-xl border border-white/[0.07] bg-ink-800 p-5 transition hover:border-white/[0.14] hover:bg-ink-750">
          <div className="grid h-10 w-10 place-items-center rounded-lg bg-white/[0.06] text-ink-100 transition group-hover:bg-white/[0.1]"><LayoutTemplate size={19} /></div>
          <div>
            <div className="mt-6 flex items-center gap-1.5 text-[14px] font-semibold text-white">Start from a template <ArrowRight size={14} className="transition group-hover:translate-x-0.5" /></div>
            <div className="mt-1 text-[12.5px] text-ink-300">{TEMPLATES.length} professionally designed, fully editable sites.</div>
          </div>
        </Link>
      </section>

      {projects === null ? (
        <div className="grid h-64 place-items-center text-ink-300"><Spinner /></div>
      ) : projects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10">
          <Empty title="No projects yet" icon={<LayoutTemplate size={28} />} action={<Link to="/templates"><Button variant="primary">Browse templates</Button></Link>}>
            Generate a site with AI, start blank, or pick one of the templates below.
          </Empty>
        </div>
      ) : (
        <>
          {projects.length > 3 && (
            <section className="mb-10">
              <h2 className="mb-3 flex items-center gap-2 text-[13px] font-semibold text-ink-100"><Clock size={14} className="text-ink-300" /> Recently edited</h2>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                {recent.map((p) => <ProjectCard key={p.id} p={p} large onRename={rename} onDuplicate={duplicate} onDelete={remove} />)}
              </div>
            </section>
          )}
          <section>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-[13px] font-semibold text-ink-100">All projects <span className="ml-1 font-normal text-ink-400">{projects.length}</span></h2>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-400" />
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search projects" className="field w-56 pl-7" />
                </div>
                <Select value={sort} onChange={(v) => setSort(v as any)} className="w-36" options={[{ value: 'updated', label: 'Last edited' }, { value: 'created', label: 'Date created' }, { value: 'name', label: 'Name' }]} />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {filtered.map((p) => <ProjectCard key={p.id} p={p} onRename={rename} onDuplicate={duplicate} onDelete={remove} />)}
            </div>
            {!filtered.length && <div className="py-10 text-center text-ink-300">No projects match “{query}”.</div>}
          </section>
        </>
      )}

      <section className="mt-14">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[13px] font-semibold text-ink-100">Start from a template</h2>
          <Link to="/templates" className="flex items-center gap-1 text-[12.5px] text-brand-300 hover:text-brand-400">See all {TEMPLATES.length} <ArrowRight size={13} /></Link>
        </div>
        <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
          {TEMPLATES.slice(0, 4).map((t) => (
            <Link key={t.id} to={`/templates?preview=${t.id}`} className="group overflow-hidden rounded-xl border border-white/[0.07] bg-ink-800 transition hover:border-white/[0.16]">
              <SitePreview html={templateHtml(t.id)} />
              <div className="flex items-center justify-between px-3.5 py-3">
                <div className="text-[13px] font-medium text-ink-50">{t.name}</div>
                <div className="text-[11.5px] text-ink-300">{t.category}</div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

/** Thumbnail for the browser-only build: renders the stored project in place. */
function LocalProjectPreview({ id, revision, height }: { id: string; revision: number; height: number }) {
  const [html, setHtml] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    Promise.all([api.getProject(id), api.listAssets(id)]).then(([project]: [Project, unknown]) => {
      if (!alive) return;
      const home = project.pages.find((pg) => pg.isHome) || project.pages[0];
      setHtml(previewDocument(project, home));
    });
    return () => {
      alive = false;
    };
  }, [id, revision]);
  return html ? <SitePreview html={html} height={height} /> : <div className="animate-pulse bg-ink-700" style={{ aspectRatio: `1280 / ${height}` }} />;
}

function ProjectCard({ p, large, onRename, onDuplicate, onDelete }: { p: ProjectSummary; large?: boolean; onRename: (p: ProjectSummary) => void; onDuplicate: (p: ProjectSummary) => void; onDelete: (p: ProjectSummary) => void }) {
  const nav = useNavigate();
  return (
    <div className="group relative overflow-hidden rounded-xl border border-white/[0.07] bg-ink-800 transition hover:border-white/[0.16]" data-testid="project-card">
      <button className="block w-full text-left" onClick={() => nav(`/editor/${p.id}`)} aria-label={`Open ${p.name}`}>
        {STATIC ? <LocalProjectPreview id={p.id} revision={p.revision} height={large ? 760 : 820} /> : <SitePreview src={`/preview/${p.id}/?r=${p.revision}`} height={large ? 760 : 820} />}
      </button>
      <div className="flex items-center gap-2 px-3.5 py-3">
        <div className="min-w-0 flex-1">
          <button onClick={() => nav(`/editor/${p.id}`)} className={cn('block truncate text-left font-medium text-ink-50 hover:text-white', large ? 'text-[14px]' : 'text-[13px]')}>{p.name}</button>
          <div className="mt-0.5 text-[11.5px] text-ink-300">Edited {timeAgo(p.updatedAt)} · {p.pageCount} page{p.pageCount === 1 ? '' : 's'}</div>
        </div>
        <Menu
          trigger={(t) => (
            <button {...t} className="rounded-md p-1.5 text-ink-300 opacity-70 hover:bg-white/[0.06] hover:text-white group-hover:opacity-100" aria-label="Project actions">
              <MoreHorizontal size={16} />
            </button>
          )}
          items={[
            { label: 'Open in editor', icon: <ArrowRight size={14} />, onClick: () => nav(`/editor/${p.id}`) },
            ...(STATIC ? [] : [{ label: 'Preview site', icon: <ExternalLink size={14} />, onClick: () => window.open(`/preview/${p.id}/`, '_blank') }]),
            { divider: true, label: '' },
            { label: 'Rename', icon: <Pencil size={14} />, onClick: () => onRename(p) },
            { label: 'Duplicate', icon: <Copy size={14} />, onClick: () => onDuplicate(p) },
            { divider: true, label: '' },
            { label: 'Delete', icon: <Trash2 size={14} />, danger: true, onClick: () => onDelete(p) },
          ]}
        />
      </div>
    </div>
  );
}
