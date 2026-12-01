import { useEffect, useState } from 'react';
import { Bot, Check, Copy, KeyRound, Plus, ShieldCheck, Trash2, Terminal, Activity, Sparkles, CircleCheck, CircleX } from 'lucide-react';
import type { ApiTokenInfo, AuditEntry, ProjectSummary, TokenScope } from '@shared/types';
import { api, STATIC } from '../lib/api';
import { cn, copyText, timeAgo } from '../lib/utils';
import { Badge, Button, Empty, Toggle } from '../ui/controls';
import { Modal, confirmDialog } from '../ui/modal';
import { toast } from '../ui/toast';

const SCOPES: { id: TokenScope; label: string; help: string }[] = [
  { id: 'read', label: 'Read', help: 'View projects, pages, elements, files and run checks' },
  { id: 'write', label: 'Edit', help: 'Add, change and move elements, pages, theme and settings' },
  { id: 'delete', label: 'Delete & restore', help: 'Delete pages/elements, regenerate sites, roll back versions — always needs confirm: true' },
  { id: 'export', label: 'Export', help: 'Build and download the website ZIP' },
];

function CodeBlock({ code, label }: { code: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="group relative">
      {label && <div className="mb-1.5 text-[11.5px] font-medium text-ink-300">{label}</div>}
      <pre className="overflow-x-auto rounded-lg border border-white/[0.07] bg-ink-950 px-3.5 py-3 pr-12 font-mono text-[12px] leading-relaxed text-ink-100">{code}</pre>
      <button
        onClick={async () => {
          await copyText(code);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        className="absolute right-2 top-[calc(50%+8px)] -translate-y-1/2 rounded-md border border-white/10 bg-ink-700 p-1.5 text-ink-200 opacity-80 hover:text-white group-hover:opacity-100"
        style={label ? undefined : { top: '50%' }}
        aria-label="Copy"
      >
        {copied ? <Check size={13} className="text-ok" /> : <Copy size={13} />}
      </button>
    </div>
  );
}

function StaticIntegrations() {
  return (
    <div className="mx-auto max-w-[860px] px-10 py-9">
      <h1 className="flex items-center gap-2.5 text-[24px] font-semibold tracking-tight text-white"><Bot size={22} className="text-brand-400" /> Claude & API</h1>
      <p className="mt-2 text-[13px] leading-relaxed text-ink-300">You’re using the browser version of Kep. Everything you build is stored in this browser, and the built-in AI assistant in the editor works here.</p>
      <div className="mt-6 rounded-xl border border-white/[0.07] bg-ink-800 p-6">
        <h2 className="mb-2 flex items-center gap-2 text-[15px] font-semibold text-white"><Terminal size={16} /> Want Claude Code to edit your sites?</h2>
        <p className="text-[12.5px] leading-relaxed text-ink-300">Connecting Claude Code (MCP), API tokens and the Claude-powered assistant need the self-hosted Kep server, because a web page can’t accept connections or keep an API key secret. Run Kep on your own computer, then follow the setup on this page there:</p>
        <div className="mt-4 space-y-3">
          <CodeBlock code={'git clone https://github.com/lenodrips-create/kep.git\ncd kep\nnpm install\nnpm run build\nnpm start'} />
        </div>
        <p className="mt-4 text-[12px] text-ink-400">To move a site between the browser version and your own server, use Export → Project backup in the editor, then Import on the dashboard.</p>
      </div>
    </div>
  );
}

export default function Integrations() {
  return STATIC ? <StaticIntegrations /> : <ServerIntegrations />;
}

function ServerIntegrations() {
  const [tokens, setTokens] = useState<ApiTokenInfo[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [info, setInfo] = useState<Awaited<ReturnType<typeof api.integration>> | null>(null);
  const [ai, setAi] = useState<{ engine: string; model: string | null } | null>(null);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [creating, setCreating] = useState(false);
  const [newToken, setNewToken] = useState<string | null>(null);

  const load = () => {
    api.listTokens().then(setTokens);
    api.audit().then(setAudit);
  };
  useEffect(() => {
    load();
    api.integration().then(setInfo);
    api.aiStatus().then(setAi);
    api.listProjects().then(setProjects);
    const t = setInterval(() => api.audit().then(setAudit), 5000);
    return () => clearInterval(t);
  }, []);

  const tokenPlaceholder = newToken || 'kep_YOUR_TOKEN';
  const httpCmd = `claude mcp add --transport http kep ${info?.mcpUrl || 'http://127.0.0.1:4000/mcp'} \\\n  --header "Authorization: Bearer ${tokenPlaceholder}"`;
  const stdioCmd = `claude mcp add kep \\\n  -e KEP_URL=${info?.serverUrl || 'http://127.0.0.1:4000'} \\\n  -e KEP_TOKEN=${tokenPlaceholder} \\\n  -- node "${info?.stdioScript || '/path/to/kep/dist-server/mcp-stdio.js'}"`;

  return (
    <div className="mx-auto max-w-[1080px] px-10 py-9">
      <header className="mb-8 flex items-start justify-between gap-6">
        <div>
          <h1 className="flex items-center gap-2.5 text-[24px] font-semibold tracking-tight text-white"><Bot size={22} className="text-brand-400" /> Claude & API</h1>
          <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-ink-300">Let Claude Code (or any MCP client) inspect and edit your websites through a secure, token-authenticated MCP server. Claude only gets the permissions and projects you grant here — never access to your computer — and every change is validated, versioned and logged.</p>
        </div>
        <Button variant="primary" icon={<Plus size={15} />} onClick={() => setCreating(true)}>Create token</Button>
      </header>

      <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-3">
        <StatusCard icon={<ShieldCheck size={16} />} title="MCP server" value="Online" tone="ok" detail={info?.mcpUrl || '…'} />
        <StatusCard icon={<KeyRound size={16} />} title="Active tokens" value={String(tokens.length)} tone={tokens.length ? 'ok' : 'neutral'} detail={tokens.length ? `Last used ${timeAgo(tokens.map((t) => t.lastUsedAt || '').sort().pop()) || 'never'}` : 'Create one to connect Claude'} />
        <StatusCard icon={<Sparkles size={16} />} title="In-editor assistant" value={ai?.engine === 'claude' ? 'Claude' : 'Built-in'} tone={ai?.engine === 'claude' ? 'ok' : 'neutral'} detail={ai?.engine === 'claude' ? ai.model || '' : 'Set ANTHROPIC_API_KEY on the server to use Claude'} />
      </div>

      <section className="mb-8 rounded-xl border border-white/[0.07] bg-ink-800 p-6">
        <h2 className="mb-1 flex items-center gap-2 text-[15px] font-semibold text-white"><Terminal size={16} /> Connect Claude Code on macOS</h2>
        <p className="mb-5 text-[12.5px] text-ink-300">Keep Kep running (<code className="rounded bg-white/[0.06] px-1">npm start</code>), then in Terminal:</p>
        <ol className="space-y-5 text-[13px] text-ink-100">
          <li>
            <div className="mb-2"><Step n={1} /> Create a token above with the permissions Claude should have{newToken ? '' : ' — it will be filled into the commands below'}.</div>
          </li>
          <li>
            <div className="mb-2"><Step n={2} /> Add the server to Claude Code (recommended: HTTP transport):</div>
            <CodeBlock code={httpCmd} />
            <details className="mt-3 text-[12.5px] text-ink-300">
              <summary className="cursor-pointer text-ink-200 hover:text-white">Prefer a local stdio process? (requires <code>npm run build</code> once)</summary>
              <div className="mt-2"><CodeBlock code={stdioCmd} /></div>
            </details>
          </li>
          <li>
            <div className="mb-2"><Step n={3} /> Verify the connection, then start Claude and ask for changes:</div>
            <CodeBlock code={`claude mcp list\nclaude\n> Use the kep tools to list my projects, then add a pricing section below the hero on the home page of "Summit Consulting".`} />
          </li>
        </ol>
        <div className="mt-5 rounded-lg border border-white/[0.06] bg-ink-850 p-3.5 text-[12px] leading-relaxed text-ink-300">
          Add <code className="text-ink-100">--scope user</code> to make the server available in every folder, or <code className="text-ink-100">--scope project</code> to share it through a <code className="text-ink-100">.mcp.json</code> file (don’t commit real tokens). Destructive tools (delete page/element, regenerate, restore) only describe the change unless Claude passes <code className="text-ink-100">confirm: true</code>, and Claude Code asks you before running any tool. Revoke a token at any time below.
        </div>
      </section>

      <section className="mb-8">
        <h2 className="mb-3 text-[13px] font-semibold text-ink-100">API tokens</h2>
        <div className="overflow-hidden rounded-xl border border-white/[0.07] bg-ink-800">
          {!tokens.length ? (
            <Empty icon={<KeyRound size={24} />} title="No tokens yet" action={<Button variant="primary" onClick={() => setCreating(true)}>Create token</Button>}>Tokens let Claude Code and other MCP clients access Kep.</Empty>
          ) : (
            tokens.map((t) => (
              <div key={t.id} className="flex items-center gap-4 border-b border-white/[0.05] px-5 py-3.5 last:border-0">
                <div className="grid h-8 w-8 place-items-center rounded-md bg-white/[0.05] text-ink-200"><KeyRound size={15} /></div>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-medium text-ink-50">{t.name} <span className="ml-1 font-mono text-[11.5px] text-ink-400">{t.prefix}…</span></div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {t.scopes.map((s) => <Badge key={s} tone={s === 'delete' ? 'warn' : 'neutral'}>{s}</Badge>)}
                    <span className="text-[11.5px] text-ink-400">· {t.projects === '*' ? 'All projects' : `${t.projects.length} project(s)`} · created {timeAgo(t.createdAt)} · {t.lastUsedAt ? `used ${timeAgo(t.lastUsedAt)}` : 'never used'}</span>
                  </div>
                </div>
                <Button variant="ghost" size="sm" icon={<Trash2 size={13} />} onClick={async () => {
                  if (!(await confirmDialog({ title: 'Revoke token?', message: `Clients using “${t.name}” will immediately lose access.`, confirmLabel: 'Revoke', danger: true }))) return;
                  await api.revokeToken(t.id);
                  toast('Token revoked', 'success');
                  load();
                }}>Revoke</Button>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="mb-8">
        <h2 className="mb-3 flex items-center gap-2 text-[13px] font-semibold text-ink-100"><Activity size={14} className="text-ink-300" /> Activity log</h2>
        <div className="overflow-hidden rounded-xl border border-white/[0.07] bg-ink-800">
          {!audit.length ? (
            <div className="px-5 py-6 text-center text-[12.5px] text-ink-300">Changes made through the MCP server will appear here.</div>
          ) : (
            audit.slice(0, 40).map((a) => (
              <div key={a.id} className="flex items-center gap-3 border-b border-white/[0.05] px-5 py-2.5 text-[12.5px] last:border-0">
                {a.ok ? <CircleCheck size={14} className="shrink-0 text-ok" /> : <CircleX size={14} className="shrink-0 text-danger" />}
                <code className="shrink-0 rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[11.5px] text-brand-300">{a.tool}</code>
                <span className="min-w-0 flex-1 truncate text-ink-200">{a.summary}</span>
                <span className="shrink-0 text-[11.5px] text-ink-400">{a.tokenName} · {timeAgo(a.createdAt)}</span>
              </div>
            ))
          )}
        </div>
      </section>

      {info && (
        <section>
          <h2 className="mb-3 text-[13px] font-semibold text-ink-100">Available tools <span className="font-normal text-ink-400">{info.tools.length}</span></h2>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {info.tools.map((t) => (
              <div key={t.name} className="rounded-lg border border-white/[0.06] bg-ink-800 px-3.5 py-2.5">
                <div className="flex items-center gap-2"><code className="font-mono text-[12px] text-ink-50">{t.name}</code><Badge tone={t.kind === 'destructive' ? 'warn' : t.kind === 'read' ? 'neutral' : 'brand'}>{t.kind}</Badge></div>
                <div className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-ink-300">{t.description}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      <CreateTokenModal open={creating} projects={projects} onClose={() => setCreating(false)} onCreated={(raw) => { setNewToken(raw); load(); }} />
    </div>
  );
}

function Step({ n }: { n: number }) {
  return <span className="mr-1.5 inline-grid h-5 w-5 place-items-center rounded-full bg-brand-500/20 text-[11px] font-semibold text-brand-300">{n}</span>;
}

function StatusCard({ icon, title, value, detail, tone }: { icon: React.ReactNode; title: string; value: string; detail: string; tone: 'ok' | 'neutral' }) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-ink-800 p-4">
      <div className="flex items-center gap-2 text-[12px] text-ink-300">{icon}{title}</div>
      <div className="mt-2 flex items-center gap-2 text-[18px] font-semibold text-white">
        <span className={cn('h-2 w-2 rounded-full', tone === 'ok' ? 'bg-ok shadow-[0_0_8px] shadow-ok/60' : 'bg-ink-400')} />{value}
      </div>
      <div className="mt-1 truncate text-[11.5px] text-ink-400" title={detail}>{detail}</div>
    </div>
  );
}

function CreateTokenModal({ open, onClose, onCreated, projects }: { open: boolean; onClose: () => void; onCreated: (raw: string) => void; projects: ProjectSummary[] }) {
  const [name, setName] = useState('Claude Code');
  const [scopes, setScopes] = useState<TokenScope[]>(['read', 'write', 'export']);
  const [allProjects, setAllProjects] = useState(true);
  const [selected, setSelected] = useState<string[]>([]);
  const [raw, setRaw] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const close = () => {
    setRaw(null);
    onClose();
  };
  async function create() {
    setBusy(true);
    try {
      const r = await api.createToken({ name, scopes, projects: allProjects ? '*' : selected });
      setRaw(r.token);
      onCreated(r.token);
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open={open} onClose={close} title={raw ? 'Token created' : 'Create API token'} width={520} footer={raw ? <Button variant="primary" onClick={close}>Done</Button> : <><Button variant="ghost" onClick={close}>Cancel</Button><Button variant="primary" loading={busy} disabled={!name.trim() || (!allProjects && !selected.length)} onClick={create}>Create token</Button></>}>
      {raw ? (
        <div className="space-y-3">
          <p className="text-[12.5px] text-ink-200">Copy this token now — for your security it won’t be shown again. The setup commands on this page now include it.</p>
          <CodeBlock code={raw} />
        </div>
      ) : (
        <div className="space-y-5">
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-ink-200">Name</label>
            <input className="field h-9" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <div className="mb-2 text-[12px] font-medium text-ink-200">Permissions</div>
            <div className="space-y-1.5">
              {SCOPES.map((s) => (
                <label key={s.id} className={cn('flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition', scopes.includes(s.id) ? 'border-brand-500/40 bg-brand-500/[0.06]' : 'border-white/[0.06] hover:border-white/[0.12]')}>
                  <input type="checkbox" className="mt-0.5 accent-[#5b8cff]" checked={scopes.includes(s.id)} disabled={s.id === 'read'} onChange={(e) => setScopes(e.target.checked ? [...scopes, s.id] : scopes.filter((x) => x !== s.id))} />
                  <span>
                    <span className="block text-[12.5px] font-medium text-ink-50">{s.label}</span>
                    <span className="block text-[11.5px] text-ink-300">{s.help}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <Toggle checked={allProjects} onChange={setAllProjects} label={<span className="font-medium text-ink-200">Access all projects</span>} />
            {!allProjects && (
              <div className="mt-2 max-h-44 space-y-1 overflow-y-auto rounded-lg border border-white/[0.06] p-2">
                {projects.map((p) => (
                  <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-[12.5px] hover:bg-white/[0.04]">
                    <input type="checkbox" className="accent-[#5b8cff]" checked={selected.includes(p.id)} onChange={(e) => setSelected(e.target.checked ? [...selected, p.id] : selected.filter((x) => x !== p.id))} />
                    {p.name}
                  </label>
                ))}
                {!projects.length && <div className="p-2 text-[12px] text-ink-400">No projects yet.</div>}
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
