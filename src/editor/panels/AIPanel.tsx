import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Bot, CheckCircle2, Loader2, Sparkles, Square, Wrench, XCircle } from 'lucide-react';
import { api, streamAi, STATIC } from '../../lib/api';
import { cn } from '../../lib/utils';
import { Badge } from '../../ui/controls';
import { toast } from '../../ui/toast';
import { useEditor } from '../store';
import { frame } from '../canvas/frame';

interface Step {
  text: string;
  ok?: boolean;
  tool?: string;
}

interface Msg {
  role: 'user' | 'assistant';
  content: string;
  steps?: Step[];
  changes?: string[];
  pending?: boolean;
  error?: boolean;
}

const SUGGESTIONS = [
  'Make this website look like a premium modern restaurant',
  'Add a pricing section below the hero',
  'Make the navigation bar transparent',
  'Create an entire About page',
  'Create a professional homepage for a plumbing company',
  'Check my site for errors',
  'Suggest layout improvements',
];

function renderText(text: string) {
  // minimal markdown: **bold**, bullets, line breaks
  return text.split('\n').map((line, i) => {
    const html = line.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code class="rounded bg-white/10 px-1">$1</code>');
    return <div key={i} className={cn(line.trim().startsWith('•') || line.trim().startsWith('- ') ? 'pl-1' : '', !line.trim() && 'h-2')} dangerouslySetInnerHTML={{ __html: html.replace(/^- /, '• ') }} />;
  });
}

export default function AIPanel() {
  const project = useEditor((s) => s.project)!;
  const storageKey = `kep-ai-${project.id}`;
  const [messages, setMessages] = useState<Msg[]>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(storageKey) || '[]');
    } catch {
      return [];
    }
  });
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [engine, setEngine] = useState<{ engine: string; model: string | null } | null>(null);
  const abort = useRef<AbortController | null>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.aiStatus().then(setEngine).catch(() => {});
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(messages.filter((m) => !m.pending).slice(-30)));
    } catch {
      /* ignore */
    }
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' });
  }, [messages, storageKey]);

  async function send(text = input) {
    const message = text.trim();
    if (!message || busy) return;
    setInput('');
    setBusy(true);
    const s = useEditor.getState();
    if (s.dirty) await s.save();
    const history = messages.filter((m) => !m.pending && !m.error).slice(-10).map((m) => ({ role: m.role, content: m.content }));
    setMessages((m) => [...m, { role: 'user', content: message }, { role: 'assistant', content: '', steps: [], pending: true }]);
    const patchLast = (fn: (m: Msg) => Msg) => setMessages((all) => all.map((m, i) => (i === all.length - 1 ? fn(m) : m)));
    abort.current = new AbortController();
    try {
      for await (const ev of streamAi(project.id, { message, history, pageId: s.pageId, selectedId: s.selectedId, breakpoint: s.breakpoint }, abort.current.signal)) {
        if (ev.type === 'status') patchLast((m) => ({ ...m, steps: [...(m.steps || []).filter((x) => x.tool), { text: ev.message || '' }] }));
        if (ev.type === 'tool') {
          patchLast((m) => {
            const steps = [...(m.steps || []).filter((x) => x.tool)];
            if (ev.ok === undefined) steps.push({ text: ev.message || ev.tool || '', tool: ev.tool });
            else {
              const last = steps[steps.length - 1];
              if (last) {
                last.ok = ev.ok;
                if (!ev.ok) last.text = `${last.text} — ${ev.message}`;
              }
            }
            return { ...m, steps };
          });
        }
        if (ev.type === 'error') {
          patchLast((m) => ({ ...m, pending: false, error: true, content: ev.message || 'Something went wrong.' }));
        }
        if (ev.type === 'done') {
          patchLast((m) => ({ ...m, pending: false, content: ev.reply || 'Done.', changes: ev.changes, steps: (m.steps || []).filter((x) => x.tool) }));
          if (ev.engine) setEngine((e) => (e ? { ...e, engine: ev.engine! } : e));
          const st = useEditor.getState();
          if (ev.changes?.length && (ev.revision ?? 0) > st.revision) {
            await st.reloadFromServer();
            if (ev.pageId) useEditor.getState().setPage(ev.pageId);
            if (ev.selectId) setTimeout(() => { useEditor.getState().select(ev.selectId!); frame.scrollIntoView(ev.selectId!); }, 120);
          }
        }
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        patchLast((m) => ({ ...m, pending: false, error: true, content: (e as Error).message }));
        toast((e as Error).message, 'error');
      } else patchLast((m) => ({ ...m, pending: false, content: 'Stopped.' }));
    } finally {
      setBusy(false);
      abort.current = null;
    }
  }

  return (
    <div className="flex h-full flex-col" data-testid="ai-panel">
      <div className="flex items-center gap-2 border-b border-white/[0.06] px-3 py-2.5">
        <div className="grid h-7 w-7 place-items-center rounded-md bg-gradient-to-br from-brand-400 to-brand-700 text-white"><Sparkles size={14} /></div>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-semibold text-ink-50">AI assistant</div>
          <div className="truncate text-[10.5px] text-ink-400">{engine?.engine === 'claude' ? `Powered by Claude (${engine.model})` : STATIC ? 'Built-in engine · runs in your browser' : 'Built-in engine · add ANTHROPIC_API_KEY for Claude'}</div>
        </div>
        {engine && <Badge tone={engine.engine === 'claude' ? 'brand' : 'neutral'}>{engine.engine === 'claude' ? 'Claude' : 'Local'}</Badge>}
      </div>
      <div ref={list} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {!messages.length && (
          <div className="pt-2">
            <div className="mb-1 text-[13px] font-medium text-ink-100">What would you like to change?</div>
            <p className="mb-3 text-[12px] leading-relaxed text-ink-300">I edit your actual site — pages, sections, text, theme and navigation. Every change can be undone.</p>
            <div className="flex flex-col gap-1.5">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => send(s)} className="rounded-lg border border-white/[0.07] bg-ink-800 px-3 py-2 text-left text-[12px] text-ink-200 transition hover:border-brand-500/40 hover:text-white">{s}</button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
            {m.role === 'user' ? (
              <div className="max-w-[88%] rounded-2xl rounded-br-md bg-brand-500 px-3 py-2 text-[12.5px] leading-relaxed text-white">{m.content}</div>
            ) : (
              <div className={cn('prose-chat w-full rounded-2xl rounded-bl-md border px-3 py-2.5 text-[12.5px] leading-relaxed', m.error ? 'border-danger/30 bg-danger/10 text-danger' : 'border-white/[0.06] bg-ink-800 text-ink-100')} data-testid="ai-message">
                {!!m.steps?.length && (
                  <div className="mb-2 space-y-1 border-b border-white/[0.05] pb-2">
                    {m.steps.map((st, j) => (
                      <div key={j} className="flex items-start gap-1.5 text-[11.5px] text-ink-300">
                        {st.ok === undefined ? (m.pending ? <Loader2 size={12} className="mt-0.5 shrink-0 animate-spin" /> : <Wrench size={12} className="mt-0.5 shrink-0" />) : st.ok ? <CheckCircle2 size={12} className="mt-0.5 shrink-0 text-ok" /> : <XCircle size={12} className="mt-0.5 shrink-0 text-danger" />}
                        <span>{st.text}</span>
                      </div>
                    ))}
                  </div>
                )}
                {m.pending && !m.content ? (
                  <div className="flex items-center gap-2 text-ink-300"><Loader2 size={13} className="animate-spin" /> Working on it…</div>
                ) : (
                  renderText(m.content)
                )}
                {!!m.changes?.length && (
                  <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/[0.05] pt-2 text-[11px] text-ink-400">
                    <span>{m.changes.length} change{m.changes.length === 1 ? '' : 's'} applied</span>
                    <button className="text-brand-300 hover:text-brand-400" onClick={() => useEditor.getState().set({ leftTab: 'versions' })}>Version history</button>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="border-t border-white/[0.06] p-3">
        <div className="relative rounded-xl border border-white/[0.08] bg-ink-850 focus-within:border-brand-500/60">
          <textarea
            id="kep-ai-input"
            value={input}
            rows={3}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder="Ask for changes… e.g. “Add testimonials below the hero”"
            className="block w-full resize-none bg-transparent px-3 py-2.5 pr-11 text-[12.5px] leading-relaxed text-ink-50 outline-none placeholder:text-ink-400"
            data-testid="ai-input"
          />
          <button
            onClick={() => (busy ? abort.current?.abort() : send())}
            disabled={!busy && !input.trim()}
            className="absolute bottom-2 right-2 grid h-7 w-7 place-items-center rounded-lg bg-brand-500 text-white transition hover:bg-brand-400 disabled:bg-ink-600 disabled:text-ink-400"
            aria-label={busy ? 'Stop' : 'Send'}
            data-testid="ai-send"
          >
            {busy ? <Square size={11} fill="currentColor" /> : <ArrowUp size={15} />}
          </button>
        </div>
        <div className="mt-1.5 flex items-center gap-1 text-[10.5px] text-ink-400"><Bot size={11} /> Uses the selected element and current page as context · Enter to send</div>
      </div>
    </div>
  );
}
