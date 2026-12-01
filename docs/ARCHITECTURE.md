# Architecture

Kep is a TypeScript monorepo with one shared core and three consumers: the browser editor, the Node server and the MCP bridge.

```
                ┌──────────────────────── shared/ ────────────────────────┐
                │ types.ts       project data model (JSON)                │
                │ components.ts  component registry + factories           │
                │ render.ts      HTML renderer (editor | preview | export)│
                │ styles.ts      style maps ⇄ CSS, allow-list, parsing    │
                │ sitecss/sitejs base stylesheet + exported JavaScript    │
                │ site.ts        project → static file set                │
                │ zip.ts         file set → ZIP (browser and Node)        │
                │ ops.ts         validated mutations (pages, elements…)   │
                │ sections.ts    designed section presets                 │
                │ templates.ts   10 multi-page templates                  │
                │ inspect.ts     quality checks + auto-fix                │
                │ generator.ts   prompt → website                         │
                │ assistant.ts   built-in AI assistant                    │
                └──────────────────────────────────────────────────────────┘
          ▲                         ▲                              ▲
   src/ (React editor)       server/ (Express + SQLite)      mcp/stdio.ts
   canvas, panels,           REST API, preview, MCP (/mcp),  stdio ⇄ /api/v1
   inspector, AI chat        Claude loop, ZIP, audit
```

## Data model

A project is a single JSON document (`shared/types.ts`):

- `pages[]`: `{ id, name, slug, isHome, showInNav, seo, elements[] }`
- elements: `{ id, type, props, styles: { desktop, tablet, mobile, hover }, children?, hidden?, anchor?, className?, animation? }`
- `theme`: colors, fonts, radius, button shape, max width, emitted as CSS variables (`--c-primary`, `--font-heading`…)
- `navigation`: `auto` (mirrors pages) or `custom` items with link objects
- `settings`, `customCode`, `revision`

Links are objects (`{type: 'page', pageId}`, `url`, `anchor`, `email`, `phone`). Loose strings such as `"about"`, `"#faq"` or `"https://…"` are also accepted and normalized, which is convenient for AI clients. Uploaded files are referenced as `asset:<id>`, so replacing a file updates every use.

## One renderer for everything

`shared/render.ts` turns elements into HTML strings. In **editor** mode it adds `data-kid`, `data-ktype` and `data-kp` attributes, which the canvas uses for selection, drag targets and inline editing. In **export** and **preview** modes the markup is clean. Styles are compiled per element into `.n-<id>` rules: desktop rules go in `style.css`, tablet and mobile overrides go in `responsive.css` (desktop-first media queries), and hover rules and visibility rules are generated too. Theme variables let a single preset restyle the whole site.

Because the editor canvas, the live preview server and the ZIP exporter share this renderer, what you see is what you export.

## Editor

- **Canvas** (`src/editor/canvas`): an iframe whose body is patched with **morphdom** after every change. Embeds don't reload and text being edited isn't touched. Media queries respond to the iframe width, so device previews are real.
- **Drag and drop** (`dnd.ts`): uses pointer capture so drags from the library continue across the iframe boundary. The engine hit-tests the iframe document, understands row, column and grid layouts, shows an insertion indicator and validates nesting through the component registry.
- **Overlay**: hover and selection outlines, a toolbar, resize handles and a drop indicator are drawn over the scaled iframe in iframe coordinates.
- **State** (`store.ts`): Zustand with Immer. Every mutation goes through `update()`, which records undo history (coalescing rapid edits) and marks the project dirty for the debounced autosave.
- **Sync**: saves send `baseRevision`; the server rejects stale writes with 409. A server-sent events stream notifies the editor when Claude or another window changes the project, and the editor then reloads it or offers to resolve the conflict.
- **Code editor**: page HTML is generated with `data-kid` markers. On apply, `htmlImport.ts` maps the markup back to elements. Known elements keep their settings, edited text, links and images are read back, new tags become components, and unrecognized markup becomes Custom HTML. The per-element CSS editor round-trips through `parseDeclarations`.

## Server

- **Store** (`server/store.ts`): projects, gzip-compressed versions, assets, folders, tokens and the audit log in SQLite (`node:sqlite`). Uploaded files live on disk. A version is snapshotted automatically every 10 minutes of editing, before and after every AI or MCP change, on manual saves and before restores; older automatic versions are pruned.
- **Preview** (`/preview/:id/…`): serves the exact file set of the export, with uploaded assets mapped to their export paths.
- **Tools** (`server/tools.ts`): a single registry of Zod-typed tools, used by both the MCP server and the in-editor Claude assistant. `runTool()` checks the input, the token scope and project access, then applies the mutation through `shared/ops`, validates the resulting project, snapshots and saves it, emits live updates and writes the audit log.
- **MCP** (`server/mcp.ts`): a stateless Streamable HTTP endpoint at `/mcp` built with the official SDK (`McpServer.registerTool`), requiring a bearer token. `mcp/stdio.ts` is a stdio transport that forwards to `/api/v1/tools/*` with the same token.
- **AI** (`server/ai.ts`): with Anthropic credentials, a manual tool-use loop on `claude-opus-5-5` (adaptive thinking, server-side refusal fallback, prompt caching). It runs against a working copy of the project and commits once, so a whole AI turn is one undoable version. Without credentials, or if the key is rejected, the built-in rule engine (`shared/assistant.ts`) takes over. Progress is streamed to the UI as NDJSON.

## Export

`shared/zip.ts` builds the site twice. The first pass discovers remote images. After downloading them (and, optionally, Google Fonts restricted to the latin subsets), a second pass rewrites the URLs to local `assets/…` paths. The output:

```
site-name/
  index.html, about.html, …      one file per page, relative links
  css/style.css                   theme variables, base components, element styles, custom CSS
  css/responsive.css              tablet and mobile overrides, visibility
  css/fonts.css                   when fonts are bundled
  js/navigation.js                mobile menu, sticky/transparent header, active links
  js/main.js                      animations, lightbox, forms, cart, custom JS
  assets/images|videos|fonts|icons/
  README.txt                      structure and deployment steps
```

The exported JavaScript has no dependencies. Forms post to a configured endpoint, or fall back to `mailto:`. The cart keeps its state in `localStorage` and checks out through a configured URL or email.

## Extending

- **New component**: add a definition to `COMPONENT_LIST` (fields + factory), a renderer to `RENDERERS` in `render.ts`, and base CSS to `sitecss.ts`. The editor, AI tools, validation and export pick it up automatically.
- **New section preset**: add a builder to `SECTION_PRESETS` in `sections.ts`.
- **New template**: add a `TemplateDef` to `templates.ts`.
- **New MCP tool**: add a `defineTool({...})` entry to `TOOLS` in `server/tools.ts`.
