import { useMemo } from 'react';
import { AlertOctagon, AlertTriangle, Info, Wand2, CheckCircle2 } from 'lucide-react';
import { inspectProject, autoFix } from '@shared/inspect';
import { useEditor } from '../store';
import { frame } from '../canvas/frame';
import { Button } from '../../ui/controls';
import { toast } from '../../ui/toast';

export default function IssuesPanel() {
  const project = useEditor((s) => s.project)!;
  const assets = useEditor((s) => s.assets);
  const issues = useMemo(() => inspectProject(project, { assets }), [project, assets]);
  const fixable = issues.filter((i) => i.fixable);
  const order = { error: 0, warning: 1, info: 2 } as const;
  const sorted = [...issues].sort((a, b) => order[a.severity] - order[b.severity]);
  const fixAll = () => {
    let changes: string[] = [];
    useEditor.getState().update('Auto-fix issues', (d) => { changes = autoFix(d, inspectProject(d, { assets }).filter((i) => i.fixable)); });
    toast(changes.length ? `Fixed ${changes.length} issue${changes.length === 1 ? '' : 's'}` : 'Nothing to fix', 'success');
  };
  const go = (pageId?: string, elementId?: string) => {
    const s = useEditor.getState();
    if (pageId && pageId !== s.pageId) s.setPage(pageId);
    if (elementId) setTimeout(() => { s.select(elementId); frame.scrollIntoView(elementId); }, 60);
  };
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-3 pb-2 pt-3">
        <div className="panel-title">Site check · {issues.length} issue{issues.length === 1 ? '' : 's'}</div>
        {fixable.length > 0 && <Button size="sm" variant="primary" icon={<Wand2 size={12} />} onClick={fixAll}>Fix {fixable.length}</Button>}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {!issues.length && <div className="flex flex-col items-center gap-2 p-6 text-center text-[12.5px] text-ink-200"><CheckCircle2 size={24} className="text-ok" />No problems found. Your site is in great shape.</div>}
        {sorted.map((i, idx) => (
          <button key={idx} onClick={() => go(i.pageId, i.elementId)} className="flex w-full items-start gap-2 rounded-md px-2 py-2 text-left hover:bg-white/[0.04]">
            {i.severity === 'error' ? <AlertOctagon size={14} className="mt-0.5 shrink-0 text-danger" /> : i.severity === 'warning' ? <AlertTriangle size={14} className="mt-0.5 shrink-0 text-warn" /> : <Info size={14} className="mt-0.5 shrink-0 text-ink-300" />}
            <span className="text-[12px] leading-snug text-ink-200">
              {i.pageName && <span className="mr-1 text-ink-400">{i.pageName} ·</span>}
              {i.message}
              {i.fixable && <span className="ml-1 text-[10.5px] font-semibold uppercase text-brand-300">auto-fix</span>}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
