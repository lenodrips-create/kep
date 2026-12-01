/**
 * Kep server: editor API, live preview, MCP endpoint and production SPA host.
 *
 *   KEP_PORT        (default 4000)
 *   KEP_HOST        bind address (default 127.0.0.1 — local only)
 *   KEP_DATA_DIR    where the database and uploads live (default ./data)
 *   ANTHROPIC_API_KEY  enables Claude in the editor's AI assistant
 */
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openDb } from './db';
import { Store } from './store';
import { mountRoutes } from './routes';
import { mountMcp } from './mcp';
import { claudeConfigured, CLAUDE_MODEL } from './ai';

const here = path.dirname(fileURLToPath(import.meta.url));
// Works from server/ (tsx) and dist-server/ (bundled).
const rootDir = path.resolve(here, '..');
const dataDir = path.resolve(process.env.KEP_DATA_DIR || path.join(rootDir, 'data'));
const distDir = path.join(rootDir, 'dist');
const port = Number(process.env.KEP_PORT || 4000);
const host = process.env.KEP_HOST || '127.0.0.1';

export function createApp() {
  const db = openDb(dataDir);
  const store = new Store(db, dataDir);
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback');
  mountMcp(app, store);
  mountRoutes(app, store, { distDir, rootDir });
  return { app, store };
}

const isMain = process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
if (isMain) {
  const { app } = createApp();
  app.listen(port, host, () => {
    const url = `http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`;
    console.log(`\n  Kep is running → ${url}`);
    console.log(`  MCP endpoint   → ${url}/mcp  (needs an API token from Claude & API)`);
    console.log(`  Data directory → ${dataDir}`);
    console.log(`  AI assistant   → ${claudeConfigured() ? `Claude (${CLAUDE_MODEL})` : 'built-in (set ANTHROPIC_API_KEY to use Claude)'}\n`);
    if (host !== '127.0.0.1' && host !== 'localhost') console.warn('  ⚠ Listening on a non-local address. The editor API has no login; only expose it on a trusted network.\n');
  });
}
