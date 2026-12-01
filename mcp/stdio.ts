#!/usr/bin/env node
/**
 * Kep MCP bridge over stdio.
 *
 * For MCP clients that launch a local command instead of connecting over HTTP.
 * It has NO direct access to your files or database: it simply forwards tool
 * calls to the running Kep server's authenticated API (/api/v1) using your
 * token, so the same scopes, project restrictions, validation, versioning and
 * audit log apply.
 *
 *   KEP_URL=http://127.0.0.1:4000 KEP_TOKEN=kep_… node dist-server/mcp-stdio.js
 */
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';

const BASE = (process.env.KEP_URL || 'http://127.0.0.1:4000').replace(/\/+$/, '');
const TOKEN = process.env.KEP_TOKEN || '';

function log(...args: unknown[]) {
  // stdout is reserved for the protocol
  console.error('[kep-mcp]', ...args);
}

async function api(pathname: string, init: RequestInit = {}): Promise<any> {
  const res = await fetch(`${BASE}${pathname}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}`, ...(init.headers || {}) },
  });
  const text = await res.text();
  let body: any;
  try {
    body = JSON.parse(text);
  } catch {
    body = { text };
  }
  if (res.status === 401) throw new Error(body.error || 'Kep rejected the API token (KEP_TOKEN). Create a new one in Kep → Claude & API.');
  if (!res.ok && !('text' in body)) throw new Error(body.error || `Kep API error ${res.status}`);
  return body;
}

async function main() {
  if (!TOKEN) {
    log('KEP_TOKEN is not set. Create a token in Kep → Claude & API.');
    process.exit(1);
  }
  const server = new Server(
    { name: 'kep-site-builder', title: 'Kep Website Builder', version: '1.0.0' },
    { capabilities: { tools: {} }, instructions: 'Kep website builder tools. Start with list_projects and get_project. Destructive tools require confirm: true after the user approves. All changes are versioned.' },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    const { tools } = await api('/api/v1/tools');
    return {
      tools: tools.map((t: any) => ({ name: t.name, title: t.title, description: t.description, inputSchema: t.inputSchema, annotations: t.annotations })),
    };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    try {
      const result = await api(`/api/v1/tools/${encodeURIComponent(request.params.name)}`, {
        method: 'POST',
        body: JSON.stringify({ arguments: request.params.arguments || {} }),
      });
      return { content: [{ type: 'text', text: String(result.text ?? JSON.stringify(result)) }], isError: !!result.isError };
    } catch (err) {
      return { content: [{ type: 'text', text: `Could not reach Kep at ${BASE}: ${(err as Error).message}. Is the Kep server running (npm start)?` }], isError: true };
    }
  });

  await server.connect(new StdioServerTransport());
  log(`connected → ${BASE}`);
}

main().catch((err) => {
  log(err);
  process.exit(1);
});
