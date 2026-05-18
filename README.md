# Search n8n Workflows

Search and browse your [n8n](https://n8n.io) instance — workflows, folders, and
executions — directly from Raycast.

## Features

- **Workflow search** — find workflows by name, id, tag, or webhook path.
- **Folder browser** — search the n8n folder tree by name and path.
- **Executions** — browse recent executions per workflow or instance-wide,
  filtered by status.
- **Quick actions** — open in n8n, copy workflow/webhook/folder URLs, pin
  favorites.
- **Disk catalog** — workflows and folders are cached locally and refreshed in
  the background.

## Commands

| Command | Description |
| --- | --- |
| **Search n8n Workflows** | Search workflows and folders with a type/status filter |
| **Search n8n Executions** | Browse recent executions across the instance |

## Setup

1. Install the extension.
2. In n8n, create a public API key (Settings > n8n API).
3. On first launch, enter your **n8n Instance URL** (e.g. `https://n8n.example.com`)
   and **API Key**.

## Known limitations

The n8n public API does not expose which folder a workflow belongs to, so the
workflow list cannot be filtered by folder. Folders are searchable as their own
items instead. Project listing requires an enterprise license; project names
are recovered from folder metadata.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Enter` | Open in n8n |
| `Tab` | View executions (on a workflow) |
| `Cmd+C` | Copy URL |
| `Cmd+Shift+C` | Copy webhook URL |
| `Cmd+R` | Refresh |
