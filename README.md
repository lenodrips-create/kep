# Kep — visual website builder with AI and Claude integration

Kep is a self-hosted website builder in the spirit of Wix Studio, Webflow and Framer. You design multi-page websites visually — drag-and-drop, inline text editing, responsive breakpoints — or describe what you want to an AI assistant. Then you export a clean, standalone ZIP of HTML, CSS and JavaScript that you can host anywhere.

Claude Code (or any MCP client) can connect to Kep through a token-authenticated **Model Context Protocol server**. Claude can then inspect and edit your sites, and the open editor updates live.

**Try it in your browser:** <https://lenodrips-create.github.io/kep/> — no install needed. Projects are saved in your browser.

![Editor](docs/images/editor.png)

## Features

| Area | What you get |
|---|---|
| **Dashboard** | Create blank sites, start from templates or generate a site from a prompt. Recently edited projects, search and sort, rename, duplicate, delete, import a backup. |
| **Templates** | 10 complete multi-page templates: Business, Restaurant, Portfolio, Ecommerce, Gaming, Personal, Agency, Blog, Real Estate and Landing Page. Every element in them is editable. |
| **Visual editor** | Iframe canvas rendered by the same engine as the export. Drag from the library (works across the iframe), click to select, hover outlines, move by drag handle, resize handles, duplicate/delete/reorder toolbar, breadcrumbs, zoom, keyboard shortcuts, undo and redo. |
| **Components** | Headings, paragraphs, lists, buttons, icons, images, videos (YouTube, Vimeo, MP4), galleries with lightbox, maps, navigation bar, footer, social links, sections, containers, columns, grids, cards, dividers, spacers, testimonials, pricing tables, FAQ accordions, logo strips, restaurant menus, product grids with a working cart, contact forms and custom HTML. Plus 26 designed section presets. |
| **Inline editing** | Double-click any text, including text inside pricing tables, testimonials and footers, and type in place. Bold, italic, underline, strikethrough, highlight and links. |
| **Properties panel** | Content fields per component. Design controls for layout (flex/grid), size, spacing, typography, background (color, image, gradient, overlay, parallax), border, effects and position. Advanced settings for anchors, classes, per-device visibility, scroll animations and a two-way CSS editor. |
| **Responsive** | Desktop, tablet (≤ 991 px) and mobile (≤ 767 px) previews. Styles cascade from desktop down and can be overridden per device, as can visibility. There is also a hover state. The mobile menu works in the editor too. |
| **Pages** | Create pages (blank or pre-filled layouts), rename, duplicate, delete, reorder by dragging, set the home page, edit SEO title, description and slug. The navigation is automatic, or you can switch it to a custom menu. |
| **AI assistant** | A chat panel that edits the real project: generate sites and homepages, add or remove sections, create pages, restyle the theme, change colors and fonts, edit text, check for errors and suggest layout improvements. It uses **Claude** (`claude-opus-5-5`) when `ANTHROPIC_API_KEY` is set and a built-in engine otherwise. |
| **Claude via MCP** | 28 tools (`get_project`, `add_section`, `update_styles`, `export_website`, …). Every call needs a bearer token. Tokens carry scopes (read, write, delete, export) and can be limited to specific projects. Destructive operations require `confirm: true`. Every change is validated, versioned and written to the audit log. |
| **Asset manager** | Upload images, logos, videos, fonts and PDFs. Folders, rename, move, replace in place (every use updates), delete with a usage warning, plus a picker for any image field. |
| **Code editor** | CodeMirror with syntax highlighting. The page HTML syncs both ways with the visual tree. Custom CSS, JavaScript and `<head>`, and a read-only view of every generated file. |
| **Saving** | SQLite persistence, debounced autosave, `⌘S` named versions, automatic snapshots, gzip-compressed version history with preview and restore, conflict detection, and live reload when Claude edits a project. |
| **ZIP export** | Built in the browser with JSZip, or on the server for MCP. Produces real HTML pages, `css/style.css`, `css/responsive.css`, `js/main.js`, `js/navigation.js`, `assets/…` and a `README.txt` with deploy steps. Remote photos and Google Fonts are bundled so the site works offline. |
| **Site check** | Finds missing SEO, missing alt text, heading-structure problems, broken page and anchor links, empty elements, low contrast, forms with nowhere to send to, and orphan pages. Fixable issues can be repaired with one click. |

## Two ways to use Kep

| | Browser version (GitHub Pages) | Self-hosted version |
|---|---|---|
| Open it | <https://lenodrips-create.github.io/kep/> | `npm start` → http://127.0.0.1:4000 |
| Editor, templates, pages, code editor, ZIP export | ✓ | ✓ |
| AI assistant | Built-in engine | Claude (with `ANTHROPIC_API_KEY`) or built-in |
| Where projects are saved | This browser (IndexedDB) | SQLite on your machine |
| Claude Code / MCP, API tokens, server-side export | — | ✓ |

Move a project between the two with **Export → Project backup** in the editor and **Import** on the dashboard (the browser version's backup includes uploaded files).

The browser version is rebuilt and published automatically by `.github/workflows/pages.yml` on every push to `main` (`npm run build:pages` → `gh-pages` branch).

## Quick start

Requirements: **Node.js 22.5 or newer** (Kep uses the built-in `node:sqlite`).

```bash
npm install
```

```bash
npm run build
```

```bash
npm start
```

Then open **http://127.0.0.1:4000**.

For development with hot reload (Vite on :5173, API on :4000), run:

```bash
npm run dev
```

### Enable Claude in the editor’s AI assistant (optional)

```bash
export ANTHROPIC_API_KEY=sk-ant-...
```

```bash
npm start
```

The assistant then runs a tool-use loop on Claude (`claude-opus-5-5` by default; override it with `KEP_CLAUDE_MODEL`) using the same validated tools as the MCP server. All of Claude's edits in one request are saved as a single version you can undo. Without a key, the built-in assistant handles common requests offline.

### Connect Claude Code (macOS)

The short version: create a token under **Claude & API** in Kep, then run:

```bash
claude mcp add --transport http kep http://127.0.0.1:4000/mcp --header "Authorization: Bearer kep_YOUR_TOKEN"
```

Full instructions, the stdio alternative, scopes and troubleshooting are in **[docs/MCP_SETUP.md](docs/MCP_SETUP.md)**.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `KEP_PORT` | `4000` | HTTP port |
| `KEP_HOST` | `127.0.0.1` | Bind address. The editor API has no login, so keep it local or put it behind your own auth. |
| `KEP_DATA_DIR` | `./data` | SQLite database, uploads and exports |
| `KEP_ALLOWED_HOSTS` | — | Extra `Host` names allowed to reach the editor API (comma-separated) |
| `KEP_PUBLIC_URL` | request origin | Base URL used in links returned to MCP clients |
| `ANTHROPIC_API_KEY` | — | Enables Claude for the in-editor assistant |
| `KEP_CLAUDE_MODEL` | `claude-opus-5-5` | Model for the in-editor assistant |
| `KEP_USE_CLAUDE` | — | Set to `1` to use Claude with an `ant auth login` profile instead of an env key |

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | API server (tsx watch) + Vite dev server |
| `npm run build` | Production build of the UI (`dist/`), the server and the stdio MCP bridge (`dist-server/`) |
| `npm run build:pages` | Browser-only build for GitHub Pages (`dist-pages/`) |
| `npm start` | Run the production server |
| `npm run typecheck` | TypeScript check of the whole codebase |
| `npm test` | Unit tests (Vitest): sanitizing, styles, operations, rendering, templates, AI engine |
| `npm run test:e2e` | Browser end-to-end test of the full workflow, including the exported site (needs `npm run build`) |
| `node tests/mcp.mjs` | MCP integration test over HTTP and stdio: permissions, confirmations, versioning, live editor updates |
| `npm run test:static` | End-to-end test of the GitHub Pages build served from a sub-path (needs `npm run build:pages`) |

## Project structure

```
shared/      Data model, component registry, renderer, CSS engine, site builder, ZIP export,
             templates, section presets, operations + validation, inspector, AI engines
server/      Express API, SQLite store, versions, assets, tokens, MCP server, Claude loop, preview
mcp/         stdio MCP bridge (forwards to the authenticated HTTP API)
src/         React + TypeScript UI: dashboard, templates, Claude & API page, editor
tests/       Unit, end-to-end and MCP tests
docs/        MCP setup and architecture notes
```

Read **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** for how rendering, synchronization, export and the Claude integration fit together.

## Security model

- The editor UI/API is meant for **local, single-user** use. It binds to `127.0.0.1`, and it rejects requests with a foreign `Host` (DNS rebinding) or a cross-site `Origin` (CSRF).
- External access goes through `/mcp` and `/api/v1`. Both require a `kep_…` bearer token (stored as a SHA-256 hash) with scopes and an optional project allow-list.
- Claude never gets filesystem or shell access. It can only call Kep's tools. Every input is validated with Zod; style properties are allow-listed and values that could run script are rejected; rich text is sanitized; the resulting project is validated before it is saved.
- Destructive tools require the `delete` scope **and** `confirm: true`. Without it they only describe what would happen. A version snapshot is taken before every external change, and `restore_version` / `undo_last_change` roll back.
- Every MCP call is recorded in the activity log on the Claude & API page.

## License

MIT
