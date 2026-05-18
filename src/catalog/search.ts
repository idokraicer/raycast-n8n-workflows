import { streamJsonl } from "./jsonl.js";
import {
  FolderRow,
  FolderSearchParams,
  PagedResult,
  WorkflowRow,
  WorkflowSearchParams,
} from "./types.js";

const DEFAULT_PAGE_SIZE = 50;

function workflowSearchText(row: WorkflowRow): string {
  return [
    row.name,
    row.id,
    row.tags.join(" "),
    row.webhooks.map((w) => w.path).join(" "),
  ]
    .join(" ")
    .toLowerCase();
}

function workflowMatches(
  row: WorkflowRow,
  params: WorkflowSearchParams,
  query: string,
): boolean {
  if (params.status === "active" && (!row.active || row.isArchived))
    return false;
  if (params.status === "archived" && !row.isArchived) return false;
  if (params.tag && !row.tags.includes(params.tag)) return false;
  if (query && !workflowSearchText(row).includes(query)) return false;
  return true;
}

export async function searchWorkflowRows(
  filePath: string,
  params: WorkflowSearchParams,
): Promise<PagedResult<WorkflowRow>> {
  const query = (params.query ?? "").trim().toLowerCase();
  const offset = params.offset ?? 0;
  const limit = params.limit ?? DEFAULT_PAGE_SIZE;
  const rows: WorkflowRow[] = [];
  let matched = 0;
  for await (const row of streamJsonl<WorkflowRow>(filePath)) {
    if (!workflowMatches(row, params, query)) continue;
    if (matched >= offset && rows.length < limit) rows.push(row);
    matched++;
  }
  return { rows, hasMore: offset + rows.length < matched, totalCount: matched };
}

function folderSearchText(row: FolderRow): string {
  return [row.name, row.projectName, row.path.join(" / ")]
    .join(" ")
    .toLowerCase();
}

export async function searchFolderRows(
  filePath: string,
  params: FolderSearchParams,
): Promise<PagedResult<FolderRow>> {
  const query = (params.query ?? "").trim().toLowerCase();
  const offset = params.offset ?? 0;
  const limit = params.limit ?? DEFAULT_PAGE_SIZE;
  const rows: FolderRow[] = [];
  let matched = 0;
  for await (const row of streamJsonl<FolderRow>(filePath)) {
    if (query && !folderSearchText(row).includes(query)) continue;
    if (matched >= offset && rows.length < limit) rows.push(row);
    matched++;
  }
  return { rows, hasMore: offset + rows.length < matched, totalCount: matched };
}

export async function collectWorkflowMap(
  filePath: string,
): Promise<Map<string, WorkflowRow>> {
  const map = new Map<string, WorkflowRow>();
  for await (const row of streamJsonl<WorkflowRow>(filePath)) {
    map.set(row.id, row);
  }
  return map;
}
