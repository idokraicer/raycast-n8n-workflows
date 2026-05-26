import { smartScore } from "../utils/frecency.js";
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
    row.folderName ?? "",
    row.webhooks.map((w) => w.path).join(" "),
  ]
    .join(" ")
    .toLowerCase();
}

function workflowMatches(
  row: WorkflowRow,
  params: WorkflowSearchParams,
  query: string,
  folderIds: Set<string> | null,
): boolean {
  if (params.status === "active" && (!row.active || row.isArchived))
    return false;
  if (params.status === "archived" && !row.isArchived) return false;
  if (params.status !== "archived" && row.isArchived && !params.showArchived)
    return false;
  if (params.tag && !row.tags.includes(params.tag)) return false;
  if (folderIds && (!row.folderId || !folderIds.has(row.folderId)))
    return false;
  if (query && !workflowSearchText(row).includes(query)) return false;
  return true;
}

export async function searchWorkflowRows(
  filePath: string,
  params: WorkflowSearchParams,
): Promise<PagedResult<WorkflowRow>> {
  const query = (params.query ?? "").trim().toLowerCase();
  const folderIds = params.folderIds ? new Set(params.folderIds) : null;
  const visits = params.visits ?? {};
  const offset = params.offset ?? 0;
  const limit = params.limit ?? DEFAULT_PAGE_SIZE;
  const now = Date.now();

  const matched: WorkflowRow[] = [];
  for await (const row of streamJsonl<WorkflowRow>(filePath)) {
    if (workflowMatches(row, params, query, folderIds)) matched.push(row);
  }

  matched.sort((a, b) => {
    const scoreDelta =
      smartScore(b, visits[b.id] ?? [], now) -
      smartScore(a, visits[a.id] ?? [], now);
    if (scoreDelta !== 0) return scoreDelta;
    const editDelta =
      Date.parse(b.updatedAt || "") - Date.parse(a.updatedAt || "");
    if (Number.isFinite(editDelta) && editDelta !== 0) return editDelta;
    return a.name.localeCompare(b.name);
  });

  return {
    rows: matched.slice(offset, offset + limit),
    hasMore: offset + limit < matched.length,
    totalCount: matched.length,
  };
}

function folderSearchText(row: FolderRow): string {
  return [row.name, row.projectName, row.path.join(" / ")]
    .join(" ")
    .toLowerCase();
}

function folderMatchRank(row: FolderRow, query: string): number {
  if (!query) return 3;
  const name = row.name.toLowerCase();
  if (name === query) return 0;
  if (name.startsWith(query)) return 1;
  if (name.includes(query)) return 2;
  return 3;
}

export async function searchFolderRows(
  filePath: string,
  params: FolderSearchParams,
): Promise<PagedResult<FolderRow>> {
  const query = (params.query ?? "").trim().toLowerCase();
  const offset = params.offset ?? 0;
  const limit = params.limit ?? DEFAULT_PAGE_SIZE;
  const matched: FolderRow[] = [];
  for await (const row of streamJsonl<FolderRow>(filePath)) {
    if (query && !folderSearchText(row).includes(query)) continue;
    matched.push(row);
  }
  if (query) {
    matched.sort((a, b) => {
      const rankDelta = folderMatchRank(a, query) - folderMatchRank(b, query);
      if (rankDelta !== 0) return rankDelta;
      const depthDelta = a.path.length - b.path.length;
      if (depthDelta !== 0) return depthDelta;
      return a.name.localeCompare(b.name);
    });
  }
  return {
    rows: matched.slice(offset, offset + limit),
    hasMore: offset + limit < matched.length,
    totalCount: matched.length,
  };
}

export async function collectAllFolderRows(
  filePath: string,
): Promise<FolderRow[]> {
  const rows: FolderRow[] = [];
  for await (const row of streamJsonl<FolderRow>(filePath)) {
    rows.push(row);
  }
  return rows;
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
