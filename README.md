# Search n8n Workflows

A Raycast extension to search and browse your [n8n](https://n8n.io) instance —
workflows, folders, and executions — directly from Raycast.

This repo is published as a **local Raycast dev extension**, not on the Raycast
Store. You clone it, build it, and import it into Raycast via `ray develop`.

## Features

- **Smart sorting** — workflows are ranked by a frecency score (how often and how
  recently you open them) blended with edit recency, so what you are actively
  working on rises to the top.
- **Recent & pinned** — the 3 most recently opened workflows sit in a Recent
  section; pin favorites above that.
- **Folder focus** — pin a folder to scope the list to that folder and its
  subfolders for the rest of your session. Requires your n8n login (see Setup).
- **Workflow & folder search** — by name, id, tag, webhook path, or folder path.
- **Executions** — browse executions per workflow or instance-wide, by status,
  with full-text search over execution input/output payloads.
- **Disk catalog** — workflows are cached locally and refreshed in the background.

## Commands

| Command | Description |
| --- | --- |
| **Search n8n Workflows** | Search workflows and folders with a type/status filter |
| **Search n8n Executions** | Browse recent executions across the instance |

## Requirements

- macOS with [Raycast](https://raycast.com) installed
- [Node.js](https://nodejs.org) 20+ (Raycast's `ray` CLI requires it)
- [Bun](https://bun.sh) (preferred) or npm
- An n8n instance you can reach over HTTPS with a **public API key**
  (Settings → n8n API in your n8n instance)

## Install

```bash
git clone https://github.com/idokraicer/raycast-n8n-workflows.git
cd raycast-n8n-workflows
bun install
bun run dev
```

`bun run dev` runs `ray develop`, which builds the extension and **registers
it with Raycast**. Once Raycast shows the **Search n8n Workflows** commands in
its root search, you can hit `Ctrl+C` to stop the dev server — the extension
stays installed and Raycast will launch it on demand. You don't need the dev
server running to use the extension day-to-day; only restart it if you pull
updates and want to rebuild, or if you're editing the source and want
hot-reload.

To remove the extension entirely, open Raycast → Extensions → **Search n8n
Workflows** → uninstall.

## Setup

After the first `bun run dev`, open Raycast and run **Search n8n Workflows**.
Raycast will prompt for the extension preferences described below.

### 1. Create an n8n API key

The extension uses n8n's public API for workflows and executions. To mint a
key:

1. Open your n8n instance in the browser and sign in.
2. Click your avatar (bottom-left) → **Settings**.
3. In the left sidebar choose **n8n API**.
4. Click **Create an API key**.
5. Give it a label (e.g. `Raycast`), optionally set an expiry, and click
   **Save**.
6. **Copy the key now** — n8n only shows it once. If you lose it, delete the
   key and create a new one.

> Self-hosted n8n: the **n8n API** settings page is enabled by default. If you
> don't see it, make sure `N8N_PUBLIC_API_DISABLED` is not set in your n8n
> environment.

### 2. Fill in the Raycast preferences

When the command opens for the first time, Raycast shows a preferences form.
You can re-open it any time via Raycast → Extensions → **Search n8n Workflows**
→ the gear icon.

1. **n8n Instance URL** — base URL of your n8n instance, e.g.
   `https://n8n.example.com`. Trailing slash optional. Do not include
   `/api/v1`.
2. **API Key** — paste the key you just copied. Stored in the macOS Keychain
   by Raycast.
3. **n8n Login Email** *(optional)* — the email you log into n8n with.
4. **n8n Login Password** *(optional)* — your n8n password. Stored in the
   Keychain.

Submit the form and the workflow list should populate within a few seconds.

### 3. (Optional) Enable Folder focus

The public n8n API does not expose folder membership, so by default you can
browse folders but cannot scope the workflow list to one. To unlock **Folder
focus**, fill in both the **n8n Login Email** and **n8n Login Password**
preferences. The extension uses them only to call n8n's internal API for
folder data — credentials never leave your Mac except to talk to your own
n8n instance.

### Troubleshooting

- **"Unauthorized" / 401** — the API key is wrong or revoked. Re-create it in
  n8n and update the preference.
- **"Cannot reach instance"** — double-check the URL is reachable from your
  Mac (try `curl https://n8n.example.com/api/v1/workflows -H "X-N8N-API-KEY: …"`).
- **Folder focus action missing** — email/password preferences are empty, or
  the credentials were rejected by n8n's internal login endpoint.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Enter` | Open workflow / folder in n8n |
| `Tab` | View executions for the highlighted workflow |
| `Cmd+C` | Copy workflow URL |
| `Cmd+Shift+C` | Copy webhook URL |
| `Cmd+R` | Refresh catalog |

## Development

Scripts (run via `bun run <script>` or `npm run <script>`):

| Script | What it does |
| --- | --- |
| `dev` | `ray develop` — live build + register with Raycast |
| `build` | `ray build` — one-off production build |
| `lint` | `ray lint` — ESLint + Prettier checks |
| `fix-lint` | `ray lint --fix` — auto-fix lint/format issues |
| `test` | `vitest run` — run the unit test suite |
| `check` | lint + tests + build (run before pushing) |

### Layout

```
src/
  api/         n8n REST + internal client (auth, folders, workflows, executions)
  catalog/     on-disk workflow/folder cache, search, sync
  components/  Raycast List/Detail views
  hooks/       data-loading hooks (catalog, executions, folder children)
  utils/       formatting, frecency, URL/webhook helpers, execution search
  search-workflows.tsx    entry point — workflow & folder command
  search-executions.tsx   entry point — executions command
```

### Tests

`bun run test` runs Vitest. Add tests next to the file they cover with the
`.test.ts` suffix; see `src/catalog/search.test.ts` for an example.

### Store screenshots (demo mode)

Demo mode makes every command show made-up workflows, folders and executions
(`src/demo/fixtures.ts`), with no network calls and no credentials. It only
turns on in a development build (`ray develop`) **and** when a flag file
exists, so a Store install can never enter it. Demo data uses its own
catalog directory (`demo-catalog/`) and cache namespace, so it does not mix
with your real catalog.

1. Create the flag file:

   ```bash
   touch ~/Library/Application\ Support/com.raycast.macos/extensions/n8n-workflows/demo-mode
   ```

2. Run `bun run dev`.
3. Open each command (Search n8n Workflows, folders, a workflow's executions,
   Search n8n Executions), press Window Capture (`⌘⇧⌥M`) and choose to save it
   to the extension's `metadata` folder.
4. Delete the flag file when you're done:

   ```bash
   rm ~/Library/Application\ Support/com.raycast.macos/extensions/n8n-workflows/demo-mode
   ```

## How it works

- The **public n8n API** is used for workflows, executions, and tags.
- The **internal n8n API** (logged in with email/password) is used only to read
  folder structure and project membership, since the public API does not
  expose them.
- Workflows are kept in a local on-disk catalog under Raycast's extension
  storage, so the list is instant on launch and refreshes in the background.
- Frecency scoring lives in `src/utils/frecency.ts` and is blended with the
  workflow's last-edited timestamp so freshly-edited workflows surface too.

## Known limitations

- Folder focus relies on n8n's internal API, which is undocumented and may
  change on n8n upgrades. Without login credentials, folders are still browsable
  but the workflow list cannot be scoped to a folder.
- Project listing requires an n8n enterprise license; project names are
  recovered from folder metadata where possible.
- macOS only — the Keychain integration and Raycast itself are macOS-only.

## License

MIT
