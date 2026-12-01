/**
 * Model Context Protocol server (Streamable HTTP, stateless) mounted at /mcp.
 * Every request must carry a Kep API token; tools run through runTool(), which
 * enforces the token's scopes and project list, validates input and changes,
 * snapshots versions and writes the audit log.
 */
import express, { type Express, type Request, type Response } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { Store } from './store';
import { bearerAuth } from './auth';
import { TOOLS, runTool, type ToolContext } from './tools';

export const MCP_INSTRUCTIONS = `Kep is a visual website builder. These tools read and edit the user's website projects (pages made of nested elements with props and responsive styles) and export them as static sites.

Typical workflow:
1. list_projects → get_project (overview) → get_page_content (outline with element ids).
2. Make targeted edits: add_section (designed presets), add_element, update_element (content/props), update_styles (CSS per breakpoint), move_element, create_page, update_theme, update_navigation.
3. Check quality with inspect_website, preview at the previewUrl, and export_website when asked.

Rules: preserve existing content unless asked; use theme CSS variables for colors; destructive tools (delete_page, delete_element, restore_version, undo_last_change, generate_website with replace) only describe the change until you pass confirm: true — ask the user first. Every change is versioned and can be rolled back. The user's open editor updates live.`;

export function buildMcpServer(ctx: ToolContext): McpServer {
  const server = new McpServer({ name: 'kep-site-builder', title: 'Kep Website Builder', version: '1.0.0' }, { instructions: MCP_INSTRUCTIONS });
  for (const tool of TOOLS) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.input,
        annotations: { title: tool.title, readOnlyHint: tool.kind === 'read', destructiveHint: tool.kind === 'destructive', idempotentHint: tool.kind === 'read', openWorldHint: false },
      },
      async (args: unknown) => {
        const result = await runTool(ctx, tool.name, args);
        return { content: [{ type: 'text' as const, text: result.text }], isError: result.isError };
      },
    );
  }
  return server;
}

export function publicBaseUrl(req: Request): string {
  return process.env.KEP_PUBLIC_URL || `${req.protocol}://${req.headers.host}`;
}

export function mountMcp(app: Express, store: Store): void {
  const auth = bearerAuth(store);
  app.post('/mcp', express.json({ limit: '8mb' }), auth, async (req: Request, res: Response) => {
    const ctx: ToolContext = { store, auth: req.token!, source: 'mcp', baseUrl: publicBaseUrl(req) };
    const server = buildMcpServer(ctx);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => {
      transport.close().catch(() => {});
      server.close().catch(() => {});
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (err) {
      if (!res.headersSent) res.status(500).json({ jsonrpc: '2.0', error: { code: -32603, message: (err as Error).message }, id: null });
    }
  });
  const notAllowed = (_req: Request, res: Response) => {
    res.status(405).setHeader('Allow', 'POST').json({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed (stateless server: use POST).' }, id: null });
  };
  app.get('/mcp', notAllowed);
  app.delete('/mcp', notAllowed);
}
