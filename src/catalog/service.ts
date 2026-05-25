import { streamJsonl } from "./jsonl.js";
import { catalogPaths } from "./paths.js";
import {
  collectAllFolderRows,
  collectWorkflowMap,
  searchFolderRows,
  searchWorkflowRows,
} from "./search.js";
import {
  FolderRow,
  FolderSearchParams,
  PagedResult,
  WorkflowRow,
  WorkflowSearchParams,
} from "./types.js";

export function searchWorkflows(
  params: WorkflowSearchParams,
): Promise<PagedResult<WorkflowRow>> {
  return searchWorkflowRows(catalogPaths.workflows, params);
}

export function searchFolders(
  params: FolderSearchParams,
): Promise<PagedResult<FolderRow>> {
  return searchFolderRows(catalogPaths.folders, params);
}

export function getAllFolders(): Promise<FolderRow[]> {
  return collectAllFolderRows(catalogPaths.folders);
}

export function getWorkflowMap(): Promise<Map<string, WorkflowRow>> {
  return collectWorkflowMap(catalogPaths.workflows);
}

export async function getPrimaryProjectId(): Promise<string | null> {
  const counts = new Map<string, number>();
  for await (const row of streamJsonl<WorkflowRow>(catalogPaths.workflows)) {
    if (row.projectId)
      counts.set(row.projectId, (counts.get(row.projectId) ?? 0) + 1);
  }
  let best: string | null = null;
  let bestCount = 0;
  for (const [projectId, count] of counts) {
    if (count > bestCount) {
      best = projectId;
      bestCount = count;
    }
  }
  return best;
}

export { catalogExists, syncCatalog } from "./sync.js";
