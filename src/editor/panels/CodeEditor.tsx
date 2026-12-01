import { useEffect, useMemo, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { html as htmlLang } from '@codemirror/lang-html';
import { css as cssLang } from '@codemirror/lang-css';
import { javascript } from '@codemirror/lang-javascript';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView } from '@codemirror/view';
import { Check, FileCode2, RefreshCw, X, FileText } from 'lucide-react';
import { buildSite } from '@shared/site';
import { useEditor, useCurrentPage } from '../store';
import { importPageHtml, pageHtmlForEditing } from '../htmlImport';
import { cn } from '../../lib/utils';
import { Button } from '../../ui/controls';
import { toast } from '../../ui/toast';

type Tab = 'html' | 'css' | 'js' | 'head' | 'files';

export default function CodeEditor() {
  const open = useEditor((s) => s.codeOpen);
  const project = useEditor((s) => s.project);
  const assets = useEditor((s) => s.assets);
  const page = useCurrentPage();
  const update = useEditor((s) => s.update);
  const [tab, setTab] = useState<Tab>('html');
  const [htmlDraft, setHtmlDraft] = useState('');
  const [htmlDirty, setHtmlDirty] = useState(false);
  const [file, setFile] = useState('index.html');

  const generatedHtml = useMemo(() => (project && page ? pageHtmlForEditing(project, page) : ''), [project, page]);
  useEffect(() => {
    if (!htmlDirty) setHtmlDraft(generatedHtml);
  }, [generatedHtml, htmlDirty]);

  const site = useMemo(() => (open && tab === 'files' && project ? buildSite(project, { mode: 'export', assets }) : null), [open, tab, project, assets]);

  if (!open || !project || !page) return null;
  const close = () => useEditor.getState().set({ codeOpen: false });

  const applyHtml = () => {
    try {
      const result = importPageHtml(project, page, htmlDraft);
      update('Edit page HTML', (d) => {
        const p = d.pages.find((x) => x.id === page.id)!;
        p.elements = result.elements as any;
      });
      setHtmlDirty(false);
      toast(`HTML applied · ${result.kept} elements kept, ${result.created} created${result.converted ? `, ${result.converted} kept as custom HTML` : ''}`, 'success');
    } catch (e) {
      toast(`Could not apply HTML: ${(e as Error).message}`, 'error');
    }
  };

  const setCode = (key: 'css' | 'js' | 'head', value: string) => update(`Edit custom ${key}`, (d) => { d.customCode[key] = value; }, { coalesce: `code-${key}` });
  const ext = [EditorView.lineWrapping];
  const tabs: { id: Tab; label: string }[] = [
    { id: 'html', label: `HTML · ${page.name}` },
    { id: 'css', label: 'Custom CSS' },
    { id: 'js', label: 'Custom JavaScript' },
    { id: 'head', label: '<head>' },
    { id: 'files', label: 'Generated files' },
  ];
  const fileContent = site?.files.find((f) => f.path === file)?.content ?? '';

  return (
    <div className="fixed inset-x-0 bottom-0 z-[300] flex h-[52vh] animate-slide-up flex-col border-t border-white/10 bg-ink-850 shadow-[0_-30px_60px_rgba(0,0,0,.5)]" data-testid="code-editor">
      <div className="flex h-10 shrink-0 items-center gap-1 border-b border-white/[0.06] px-2">
        <FileCode2 size={15} className="mx-1.5 text-brand-400" />
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={cn('h-7 rounded-md px-2.5 text-[12px] font-medium', tab === t.id ? 'bg-white/[0.08] text-white' : 'text-ink-300 hover:text-ink-100')}>{t.label}</button>
        ))}
        <div className="ml-auto flex items-center gap-2">
          {tab === 'html' && (
            <>
              <span className="text-[11.5px] text-ink-400">{htmlDirty ? 'Unapplied changes' : 'In sync with the visual editor'}</span>
              <Button size="sm" variant="ghost" icon={<RefreshCw size={12} />} disabled={!htmlDirty} onClick={() => { setHtmlDirty(false); setHtmlDraft(generatedHtml); }}>Discard</Button>
              <Button size="sm" variant="primary" icon={<Check size={12} />} disabled={!htmlDirty} onClick={applyHtml} data-testid="apply-html">Apply to page</Button>
            </>
          )}
          {tab !== 'html' && tab !== 'files' && <span className="text-[11.5px] text-ink-400">Changes apply live{tab === 'js' ? ' (runs in Preview and the export)' : ''}</span>}
          <button onClick={close} className="grid h-7 w-7 place-items-center rounded-md text-ink-300 hover:bg-white/10 hover:text-white" aria-label="Close code editor"><X size={15} /></button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        {tab === 'html' && (
          <CodeMirror value={htmlDraft} height="100%" theme={oneDark} extensions={[htmlLang(), ...ext]} onChange={(v) => { setHtmlDraft(v); setHtmlDirty(true); }} className="h-full" />
        )}
        {tab === 'css' && <CodeMirror value={project.customCode.css} height="100%" theme={oneDark} extensions={[cssLang(), ...ext]} onChange={(v) => setCode('css', v)} placeholder="/* Custom CSS — e.g. .c-btn { letter-spacing: .02em; } */" className="h-full" />}
        {tab === 'js' && <CodeMirror value={project.customCode.js} height="100%" theme={oneDark} extensions={[javascript(), ...ext]} onChange={(v) => setCode('js', v)} placeholder="// Custom JavaScript — runs after the page loads" className="h-full" />}
        {tab === 'head' && <CodeMirror value={project.customCode.head} height="100%" theme={oneDark} extensions={[htmlLang(), ...ext]} onChange={(v) => setCode('head', v)} placeholder="<!-- Analytics, meta tags, verification codes… -->" className="h-full" />}
        {tab === 'files' && site && (
          <div className="flex h-full">
            <div className="w-56 shrink-0 overflow-y-auto border-r border-white/[0.06] p-1.5">
              {site.files.map((f) => (
                <button key={f.path} onClick={() => f.content != null && setFile(f.path)} className={cn('flex h-7 w-full items-center gap-1.5 truncate rounded px-2 text-left font-mono text-[11.5px]', file === f.path ? 'bg-white/[0.08] text-white' : f.content != null ? 'text-ink-200 hover:bg-white/[0.04]' : 'text-ink-400')}>
                  <FileText size={12} className="shrink-0" />{f.path}
                </button>
              ))}
            </div>
            <div className="min-w-0 flex-1">
              <CodeMirror value={fileContent} height="100%" theme={oneDark} editable={false} extensions={[file.endsWith('.css') ? cssLang() : file.endsWith('.js') ? javascript() : htmlLang(), ...ext]} className="h-full" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
