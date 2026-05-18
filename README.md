# Search n8n Workflows

Search and browse your [n8n](https://n8n.io) instance — workflows, folders, and
executions — directly from Raycast.

## Features

- **Smart sorting** — workflows are ranked by a frecency score (how often and how
  recently you open them) blended with edit recency, so what you are actively
  working on rises to the top.
- **Recent & pinned** — the 3 most recently opened workflows sit in a Recent
  section; pin favorites above that.
- **Folder focus** — pin a folder to scope the list to that folder and its
  subfolders for the rest of your session. Requires your n8n login (see Setup).
- **Workflow & folder search** — by name, id, tag, webhook path, or folder path.
- **Executions** — browse executions per workflow or instance-wide, by status.
- **Disk catalog** — cached locally, refreshed in the background.

## Commands

| Command | Description |
| --- | --- |
| **Search n8n Workflows** | Search workflows and folders with a type/status filter |
| **Search n8n Executions** | Browse recent executions across the instance |

## Setup

1. Install the extension.
2. Enter your **n8n Instance URL** and a **public API key** (Settings > n8n API).
3. Optional, for folder focus: enter your **n8n Login Email** and **Password**.
   These are stored in the macOS Keychain and used only to read folder
   membership from n8n's internal API (the public API does not expose it).

## Known limitations

- Folder focus relies on n8n's internal API, which is undocumented and may change
  on n8n upgrades. Without login credentials, folders are still browsable but the
  workflow list cannot be scoped to a folder.
- Project listing requires an enterprise license; project names are recovered
  from folder metadata.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Enter` | Open in n8n |
| `Tab` | View executions (on a workflow) |
| `Cmd+C` | Copy URL |
| `Cmd+Shift+C` | Copy webhook URL |
| `Cmd+R` | Refresh |
