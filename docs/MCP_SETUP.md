# Connecting Claude Code to Kep (macOS)

Kep includes a **Model Context Protocol (MCP) server**. Once it's connected, Claude Code can list your projects, read page structures, add sections, edit text and styles, create pages, check quality and export a site. The editor updates live while Claude works.

Claude only reaches Kep through the tools Kep exposes, authenticated with a token you create. It never gets access to your files or shell.

## 1. Install and start Kep

Use [Homebrew](https://brew.sh) to install Node.js 22.5 or newer if you don't have it:

```bash
brew install node
```

```bash
cd ~/path/to/kep
```

```bash
npm install
```

```bash
npm run build
```

```bash
npm start
```

Kep is now running at <http://127.0.0.1:4000>. Leave this Terminal window open.

## 2. Create an API token

1. Open <http://127.0.0.1:4000/integrations> (**Claude & API** in the sidebar).
2. Click **Create token**, give it a name (for example *Claude Code*) and choose its permissions:
   - **Read**: projects, pages, elements, generated files, site checks.
   - **Edit**: add, change and move elements, pages, theme, navigation and settings.
   - **Delete & restore**: delete pages and elements, regenerate a site, roll back versions. Even with this permission, Claude must pass `confirm: true`.
   - **Export**: build the website ZIP.
3. Optionally restrict the token to specific projects.
4. Copy the token (`kep_…`). It is shown only once.

## 3. Add the MCP server to Claude Code

Install Claude Code if needed; see <https://code.claude.com/docs>. Then choose **one** of the two transports.

### Option A: HTTP (recommended)

```bash
claude mcp add --transport http kep http://127.0.0.1:4000/mcp --header "Authorization: Bearer kep_YOUR_TOKEN"
```

To make the server available in every directory, add `--scope user`:

```bash
claude mcp add --scope user --transport http kep http://127.0.0.1:4000/mcp --header "Authorization: Bearer kep_YOUR_TOKEN"
```

### Option B: stdio bridge

Some MCP clients can only launch a local command. For those, Kep ships a small bridge. It forwards every call to the running Kep server with your token, so the same permissions apply.

```bash
claude mcp add kep -e KEP_URL=http://127.0.0.1:4000 -e KEP_TOKEN=kep_YOUR_TOKEN -- node "$HOME/path/to/kep/dist-server/mcp-stdio.js"
```

### Sharing the configuration with a team (optional)

To share the setup through the repository, use a project-scoped `.mcp.json` and keep the token in an environment variable rather than in the file:

```json
{
  "mcpServers": {
    "kep": {
      "type": "http",
      "url": "http://127.0.0.1:4000/mcp",
      "headers": { "Authorization": "Bearer ${KEP_TOKEN}" }
    }
  }
}
```

```bash
export KEP_TOKEN=kep_YOUR_TOKEN
```

## 4. Verify and use

```bash
claude mcp list
```

`kep` should show as connected. Start Claude Code:

```bash
claude
```

Example requests:

- *"Use the kep tools to list my projects and summarize the structure of the home page of Summit Consulting."*
- *"Add a pricing section below the hero, then rewrite the three plans for a dog-grooming business."*
- *"Make the navigation bar transparent and give the hero a darker overlay so the text stays readable."*
- *"Create an About page with our story, team and a call to action, and add it to the menu."*
- *"Run inspect_website, fix everything that can be fixed automatically, and tell me what's left."*
- *"Export the website and give me the download link."*

Inside Claude Code you can also run `/mcp` to see the server's status and tools.

## Tools

| Tool | Kind | Description |
|---|---|---|
| `list_projects` | read | Projects this token can access |
| `get_project` | read | Settings, theme, navigation, pages and top-level sections (`includeElements` for the full tree) |
| `get_pages` | read | Pages with slug, file name, SEO, menu visibility |
| `get_page_content` | read | Outline with element ids (or `json` / `html`) |
| `get_element` | read | One element's props, styles per breakpoint and children |
| `list_components` | read | Component catalog, section presets, theme presets, fonts, conventions |
| `create_page` | write | New page with the site header/footer; optional generated content (`kind`) or preset `sections` |
| `update_page` | write | Rename, slug, SEO, menu visibility, home page, position |
| `delete_page` | destructive | Requires `confirm: true` |
| `add_element` | write | Any component, anywhere; accepts a whole subtree |
| `add_section` | write | Designed section presets: hero, features, pricing, testimonials, FAQ, contact, gallery… |
| `update_element` | write | Props (with dotted paths like `plans.1.price`), name, anchor, classes, animation, visibility |
| `update_styles` | write | CSS per breakpoint (`desktop`, `tablet`, `mobile`) or `hover`; validated |
| `move_element` | write | Reparent or reorder, also across pages |
| `duplicate_element` | write | Copy an element and its children |
| `delete_element` | destructive | Requires `confirm: true` |
| `update_theme` | write | Theme preset, colors, fonts, radius, button shape, max width… |
| `update_navigation` | write | Automatic menu or custom items |
| `update_settings` | write | Site name, contact email, form endpoint, checkout URL, currency, favicon |
| `set_custom_code` | write | Custom CSS, JavaScript and `<head>` HTML |
| `generate_website` | write | New site from a prompt; replacing an existing site is destructive and needs `confirm: true` |
| `inspect_website` | read | Quality report; `autoFix: true` repairs fixable issues |
| `get_project_files` | read | List the generated files or read one (e.g. `css/style.css`) |
| `export_website` | export | Build the ZIP on the server and return a download URL |
| `list_assets` | read | Uploaded files (use `asset:<id>` as an image source) |
| `list_versions` | read | Version history with who/what made each change |
| `restore_version` | destructive | Roll back (the current state is saved first) |
| `undo_last_change` | destructive | Revert the most recent change |

## Safety and control

- **Authentication**: every request needs `Authorization: Bearer kep_…`. Tokens are stored as SHA-256 hashes and can be revoked at any time.
- **Project-level permissions**: scopes (read, write, delete, export) plus an optional list of allowed projects.
- **Validation**: Zod validates tool inputs. Unknown components, invalid nesting, unknown CSS properties and script-like values are rejected, rich text is sanitized, and the whole project is validated before saving.
- **Confirmation**: destructive tools are annotated as destructive, so Claude Code asks you before running them, and they do nothing unless `confirm: true` is passed.
- **Versioning**: Kep snapshots the project before the first external change and saves a labeled version after each one. Roll back from **Version history** in the editor or with `restore_version`.
- **Audit log**: every write is listed under **Claude & API → Activity log**.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `claude mcp list` shows *failed* | Make sure Kep is running (`npm start`) and the URL/port matches. |
| `401 Missing or invalid API token` | The token was mistyped or revoked; create a new one. |
| Tool error mentions a missing permission | Create a token with the needed scope (e.g. *Delete & restore*). |
| `Host … is not allowed` | You're reaching Kep through a hostname other than localhost; add it to `KEP_ALLOWED_HOSTS`. |
| stdio bridge exits immediately | Run `npm run build` so `dist-server/mcp-stdio.js` exists, and check `KEP_TOKEN` is set. |
