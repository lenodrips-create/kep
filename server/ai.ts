/**
 * In-editor AI assistant.
 *
 * With Claude credentials (ANTHROPIC_API_KEY, or an `ant auth login` profile
 * when KEP_USE_CLAUDE=1) the assistant runs a tool-use loop on Claude with the
 * same validated tools the MCP server exposes, applied to a working copy of
 * the project and committed once as a single undoable version.
 * Without credentials it uses the built-in rule-based assistant.
 */
import Anthropic from '@anthropic-ai/sdk';
import type { Project } from '../shared/types';
import { runLocalAssistant } from '../shared/assistant';
import { pageOutline } from '../shared/inspect';
import { stripTags, truncate } from '../shared/util';
import { getPage, requireNode } from '../shared/ops';
import type { Store } from './store';
import { runTool, toolJsonSchemas, type ToolContext } from './tools';

export const CLAUDE_MODEL = process.env.KEP_CLAUDE_MODEL || 'claude-opus-5-5';
const MAX_STEPS = 30;
const AI_TOOLS = toolJsonSchemas((t) => !['list_projects', 'export_website', 'restore_version', 'undo_last_change', 'list_versions'].includes(t.name));

export function claudeConfigured(): boolean {
  return !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.KEP_USE_CLAUDE === '1');
}

let client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!client) client = new Anthropic();
  return client;
}

export interface AiEvent {
  type: 'status' | 'tool' | 'text' | 'done' | 'error';
  message?: string;
  tool?: string;
  ok?: boolean;
  reply?: string;
  changes?: string[];
  revision?: number;
  pageId?: string;
  selectId?: string;
  engine?: 'claude' | 'local';
}

export interface AiRequest {
  projectId: string;
  message: string;
  history?: { role: 'user' | 'assistant'; content: string }[];
  pageId?: string;
  selectedId?: string | null;
  breakpoint?: string;
}

const SYSTEM_PROMPT = `You are the AI website assistant inside Kep, a visual website builder. You edit the user's real website project by calling tools; the editor updates live when you finish.

How to work:
- Start by understanding the current structure (the outline in the user's message; call get_page_content or get_element for details) before changing anything.
- Make targeted changes. Preserve existing content, sections and pages unless the user clearly asks to replace or remove them.
- Prefer add_section presets for new blocks, then refine their text with update_element. Use create_page with kind for whole new pages.
- Write specific, natural, professional copy that fits the business. No lorem ipsum, no placeholder brackets.
- Colors: use theme variables (var(--c-primary), var(--c-accent), var(--c-heading), var(--c-text), var(--c-muted), var(--c-surface), var(--c-bg)) or update_theme for site-wide changes. Keep good contrast.
- Responsive: desktop styles apply everywhere; override in tablet (≤991px) or mobile (≤767px) only when needed.
- Only use destructive tools (delete_page, delete_element, generate_website with replace) when the user explicitly asked for that removal; pass confirm: true in that case.
- If a tool returns an error, read it, fix the arguments and retry once.
- When done, reply with a short, friendly summary (2–5 bullet points) of what you changed. Don't paste JSON.`;

function contextBlock(project: Project, req: AiRequest): string {
  let page;
  try {
    page = getPage(project, req.pageId || null);
  } catch {
    page = project.pages[0];
  }
  let selected = '';
  if (req.selectedId) {
    try {
      const loc = requireNode(project, req.selectedId);
      selected = `\nSelected element: ${loc.node.type} [${loc.node.id}]${loc.node.props?.text ? ` "${truncate(stripTags(loc.node.props.text), 80)}"` : ''} on page "${loc.page.name}". "this"/"it" usually refers to it.`;
    } catch {
      /* ignore */
    }
  }
  const pages = project.pages.map((p) => `${p.name} [${p.id}] slug=${p.slug}${p.isHome ? ' (home)' : ''}${p.showInNav ? '' : ' (hidden from menu)'}`).join('; ');
  return `<project id="${project.id}" name="${project.name}">
Site name: ${project.settings.siteName}. Category: ${project.category || 'unknown'}. Description: ${project.description || '—'}
Theme: primary ${project.theme.colors.primary}, accent ${project.theme.colors.accent}, background ${project.theme.colors.background}, heading font ${project.theme.fonts.heading}, body font ${project.theme.fonts.body}, buttons ${project.theme.buttonShape}.
Pages: ${pages}
Navigation mode: ${project.navigation.mode}
Currently open page: "${page.name}" [${page.id}], device preview: ${req.breakpoint || 'desktop'}.${selected}
Outline of the open page:
${pageOutline(page, { maxDepth: 3 })}
</project>`;
}

async function runClaude(store: Store, req: AiRequest, working: { project: Project; changes: string[] }, emit: (e: AiEvent) => void): Promise<string> {
  const anthropic = getClient();
  const ctx: ToolContext = {
    store,
    auth: { name: 'In-editor AI', scopes: ['read', 'write', 'delete', 'export'], projects: [req.projectId] },
    source: 'ai',
    baseUrl: '',
    working,
  };
  const tools = AI_TOOLS.map((t) => ({ name: t.name, description: t.description, input_schema: t.inputSchema as Anthropic.Beta.BetaTool.InputSchema }));
  const history: Anthropic.Beta.BetaMessageParam[] = (req.history || []).slice(-10).map((h) => ({ role: h.role, content: h.content }));
  const messages: Anthropic.Beta.BetaMessageParam[] = [...history, { role: 'user', content: `${contextBlock(working.project, req)}\n\n${req.message}` }];
  let finalText = '';
  for (let step = 0; step < MAX_STEPS; step++) {
    emit({ type: 'status', message: step === 0 ? 'Thinking…' : 'Continuing…' });
    const response = await anthropic.beta.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 16000,
      system: SYSTEM_PROMPT,
      tools,
      messages,
      thinking: { type: 'adaptive' },
      output_config: { effort: 'medium' },
      cache_control: { type: 'ephemeral' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    });
    if (response.stop_reason === 'refusal') {
      return 'Sorry — I can’t help with that request.';
    }
    const texts = response.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text').map((b) => b.text);
    if (texts.length) finalText = texts.join('\n');
    messages.push({ role: 'assistant', content: response.content as any });
    if (response.stop_reason === 'pause_turn') continue;
    if (response.stop_reason !== 'tool_use') break;
    const toolUses = response.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use');
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const tu of toolUses) {
      emit({ type: 'tool', tool: tu.name, message: describeTool(tu.name, tu.input as any) });
      const result = await runTool(ctx, tu.name, tu.input);
      emit({ type: 'tool', tool: tu.name, ok: !result.isError, message: result.isError ? result.text : truncate(result.text.split('\n')[0], 140) });
      results.push({ type: 'tool_result', tool_use_id: tu.id, content: truncate(result.text, 24000), is_error: result.isError || undefined });
    }
    messages.push({ role: 'user', content: results });
  }
  return finalText || (working.changes.length ? 'Done.' : 'I didn’t make any changes.');
}

function describeTool(name: string, input: Record<string, any>): string {
  switch (name) {
    case 'add_section': return `Adding ${input.preset} section`;
    case 'add_element': return `Adding ${input.type}`;
    case 'update_element': return 'Editing content';
    case 'update_styles': return `Styling (${input.breakpoint || 'desktop'})`;
    case 'create_page': return `Creating page “${input.name}”`;
    case 'update_theme': return 'Updating theme';
    case 'delete_element': return 'Removing element';
    case 'delete_page': return 'Removing page';
    case 'get_page_content': case 'get_element': case 'get_project': case 'get_pages': return 'Reading the page';
    case 'inspect_website': return 'Checking the site for issues';
    default: return name.replace(/_/g, ' ');
  }
}

export async function runAssistant(store: Store, req: AiRequest, emit: (e: AiEvent) => void): Promise<void> {
  const original = store.getProject(req.projectId);
  const working = { project: JSON.parse(JSON.stringify(original)) as Project, changes: [] as string[] };
  let reply = '';
  let engine: 'claude' | 'local' = claudeConfigured() ? 'claude' : 'local';
  let pageId: string | undefined;
  let selectId: string | undefined;
  if (engine === 'claude') {
    try {
      reply = await runClaude(store, req, working, emit);
    } catch (err) {
      if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
        engine = 'local';
        emit({ type: 'status', message: 'Claude credentials were rejected — using the built-in assistant.' });
      } else if (err instanceof Anthropic.APIError) {
        emit({ type: 'error', message: `Claude API error (${err.status}): ${err.message}` });
        return;
      } else throw err;
    }
  }
  if (engine === 'local') {
    const before = JSON.stringify(working.project);
    const res = runLocalAssistant(working.project, { message: req.message, pageId: req.pageId, selectedId: req.selectedId });
    reply = res.reply;
    pageId = res.pageId;
    selectId = res.selectId;
    if (JSON.stringify(working.project) !== before) working.changes.push(...(res.changes.length ? res.changes : ['Edited project']));
  }
  let revision = original.revision;
  if (working.changes.length) {
    store.snapshotIfNeeded(req.projectId, 'Before AI changes', 'auto');
    const saved = store.saveProject(working.project, { source: 'ai', label: `AI: ${truncate(req.message, 80)}` });
    revision = saved.revision;
    if (!pageId) {
      const created = saved.pages.find((p) => !original.pages.some((o) => o.id === p.id));
      if (created) pageId = created.id;
    }
  }
  emit({ type: 'done', reply, changes: working.changes, revision, pageId, selectId, engine });
}
