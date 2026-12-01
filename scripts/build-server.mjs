// Bundles the server and the stdio MCP bridge into dist-server/ (dependencies stay external).
import { build } from 'esbuild';

const common = { bundle: true, platform: 'node', format: 'esm', target: 'node22', packages: 'external', sourcemap: true, logLevel: 'info' };
await build({ ...common, entryPoints: ['server/index.ts'], outfile: 'dist-server/server.js' });
await build({ ...common, entryPoints: ['mcp/stdio.ts'], outfile: 'dist-server/mcp-stdio.js' });
