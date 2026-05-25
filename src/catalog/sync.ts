import { existsSync, rmSync, statSync, writeFileSync } from "node:fs";
import { fetchAllWorkflows, fetchProjectFolders } from "../api/endpoints.js";
import {
  getClient,
  getInstanceUrl,
  getInternalCredentials,
} from "../api/preferences.js";
import { N8nInternalClient } from "../api/internal-client.js";
import { RawFolder, RawWorkflow } from "../api/types.js";
import { buildFolderUrl, buildWorkflowUrl } from "../utils/url.js";
import { extractWebhooks } from "../utils/webhooks.js";
import { writeJsonlAtomic } from "./jsonl.js";
import {
  catalogPaths,
  ensureCatalogDir,
  readManifest,
  writeManifestAtomic,
} from "./paths.js";
import { CatalogManifest, FolderRow, WorkflowRow } from "./types.js";

const SCHEMA_VERSION = 1;
const SYNC_TTL_MS = 15 * 60 * 1000;
const LOCK_STALE_MS = 2 * 60 * 1000;

let inFlight: Promise<void> | null = null;

function normalizeTags(raw: RawWorkflow["tags"]): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((tag) => (typeof tag === "string" ? tag : (tag?.name ?? "")))
    .filter((tag): tag is string => Boolean(tag));
}

function projectWorkflow(raw: RawWorkflow, baseUrl: string): WorkflowRow {
  const id = String(raw.id);
  return {
    id,
    name: String(raw.name ?? ""),
    active: Boolean(raw.active),
    isArchived: Boolean(raw.isArchived),
    tags: normalizeTags(raw.tags),
    triggerCount: Number(raw.triggerCount ?? 0),
    projectId: raw.shared?.find((entry) => entry.projectId)?.projectId ?? null,
    webhooks: extractWebhooks(raw.nodes, baseUrl),
    url: buildWorkflowUrl(baseUrl, id),
    updatedAt: String(raw.updatedAt ?? ""),
    folderId: null,
    folderName: null,
  };
}

function buildFolderRows(
  rawFolders: RawFolder[],
  baseUrl: string,
): FolderRow[] {
  const byId = new Map(rawFolders.map((folder) => [String(folder.id), folder]));

  function pathOf(folder: RawFolder): string[] {
    const segments: string[] = [];
    const seen = new Set<string>();
    let current: RawFolder | undefined = folder;
    while (current && !seen.has(String(current.id))) {
      seen.add(String(current.id));
      segments.unshift(String(current.name ?? ""));
      current = current.parentFolderId
        ? byId.get(String(current.parentFolderId))
        : undefined;
    }
    return segments;
  }

  return rawFolders.map((raw) => {
    const projectId = raw.homeProject?.id ?? "";
    return {
      id: String(raw.id),
      name: String(raw.name ?? ""),
      projectId,
      projectName: raw.homeProject?.name ?? "",
      parentFolderId: raw.parentFolderId ?? null,
      path: pathOf(raw),
      workflowCount: Number(raw.workflowCount ?? 0),
      url: projectId ? buildFolderUrl(baseUrl, projectId, String(raw.id)) : "",
    };
  });
}

function distinctProjectIds(workflows: RawWorkflow[]): string[] {
  const ids = new Set<string>();
  for (const workflow of workflows) {
    for (const entry of workflow.shared ?? []) {
      if (entry.projectId) ids.add(entry.projectId);
    }
  }
  return [...ids];
}

function isCatalogFresh(): boolean {
  const manifest = readManifest();
  if (!manifest) return false;
  const age = Date.now() - Date.parse(manifest.syncedAt);
  return Number.isFinite(age) && age >= 0 && age < SYNC_TTL_MS;
}

function acquireLock(): boolean {
  if (existsSync(catalogPaths.lock)) {
    try {
      if (Date.now() - statSync(catalogPaths.lock).mtimeMs < LOCK_STALE_MS) {
        return false;
      }
    } catch {
      // Stat failed; fall through and overwrite the stale lock.
    }
  }
  writeFileSync(catalogPaths.lock, String(Date.now()));
  return true;
}

function releaseLock(): void {
  try {
    rmSync(catalogPaths.lock, { force: true });
  } catch {
    // Ignore lock cleanup failures.
  }
}

async function runSync(): Promise<void> {
  ensureCatalogDir();
  if (!acquireLock()) return;
  try {
    const client = getClient();
    const baseUrl = getInstanceUrl();

    const rawWorkflows = await fetchAllWorkflows(client);
    const workflowRows = rawWorkflows.map((workflow) =>
      projectWorkflow(workflow, baseUrl),
    );

    let foldersAvailable = false;
    let folderSyncError: string | undefined;
    const credentials = getInternalCredentials();
    if (credentials) {
      try {
        const internal = new N8nInternalClient(
          baseUrl,
          credentials.email,
          credentials.password,
        );
        const folderMap = await internal.fetchWorkflowFolderMap();
        for (const row of workflowRows) {
          const folder = folderMap.get(row.id);
          row.folderId = folder?.folderId ?? null;
          row.folderName = folder?.folderName ?? null;
        }
        foldersAvailable = folderMap.size > 0;
        if (!foldersAvailable) {
          folderSyncError =
            "Logged in to the internal API but no workflows reported a folder.";
        }
      } catch (error) {
        // Internal API failed (bad credentials, n8n upgrade, offline).
        // Folder filtering stays off; all public-API features are unaffected.
        folderSyncError =
          error instanceof Error ? error.message : String(error);
      }
    } else {
      folderSyncError = "No n8n login email/password set in preferences.";
    }

    const folderRows: FolderRow[] = [];
    for (const projectId of distinctProjectIds(rawWorkflows)) {
      try {
        const rawFolders = await fetchProjectFolders(client, projectId);
        folderRows.push(...buildFolderRows(rawFolders, baseUrl));
      } catch {
        // A project's folders may be inaccessible (license/permission); skip it.
      }
    }

    writeJsonlAtomic(catalogPaths.workflows, workflowRows);
    writeJsonlAtomic(catalogPaths.folders, folderRows);

    const manifest: CatalogManifest = {
      schemaVersion: SCHEMA_VERSION,
      instanceUrl: baseUrl,
      syncedAt: new Date().toISOString(),
      workflowCount: workflowRows.length,
      folderCount: folderRows.length,
      foldersAvailable,
      folderSyncError,
    };
    writeManifestAtomic(manifest);
  } finally {
    releaseLock();
  }
}

export async function syncCatalog(
  options: { force?: boolean } = {},
): Promise<boolean> {
  if (!options.force && isCatalogFresh()) return false;
  if (inFlight) {
    await inFlight;
    return true;
  }
  inFlight = runSync().finally(() => {
    inFlight = null;
  });
  await inFlight;
  return true;
}

export function catalogExists(): boolean {
  return readManifest() !== null;
}
