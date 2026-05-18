import { catalogPaths } from "./paths.js";
import {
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

export function getWorkflowMap(): Promise<Map<string, WorkflowRow>> {
  return collectWorkflowMap(catalogPaths.workflows);
}

export { catalogExists, syncCatalog } from "./sync.js";
