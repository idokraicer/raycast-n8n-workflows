import { smartScore } from "../utils/frecency.js";
import { queryVariants } from "../utils/transliteration.js";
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
  queries: string[],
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
  if (queries.length > 0) {
    const text = workflowSearchText(row);
    if (!queries.some((q) => text.includes(q))) return false;
  }
  return true;
}

export async function searchWorkflowRows(
  filePath: string,
  params: WorkflowSearchParams,
): Promise<PagedResult<WorkflowRow>> {
  const queries = queryVariants((params.query ?? "").trim().toLowerCase());
  const folderIds = params.folderIds ? new Set(params.folderIds) : null;
  const visits = params.visits ?? {};
  const offset = params.offset ?? 0;
  const limit = params.limit ?? DEFAULT_PAGE_SIZE;
  const now = Date.now();

  const matched: WorkflowRow[] = [];
  for await (const row of streamJsonl<WorkflowRow>(filePath)) {
    if (workflowMatches(row, params, queries, folderIds)) matched.push(row);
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

function folderMatchRank(row: FolderRow, queries: string[]): number {
  if (queries.length === 0) return 3;
  const name = row.name.toLowerCase();
  let rank = 3;
  for (const query of queries) {
    if (name === query) rank = Math.min(rank, 0);
    else if (name.startsWith(query)) rank = Math.min(rank, 1);
    else if (name.includes(query)) rank = Math.min(rank, 2);
  }
  return rank;
}

export async function searchFolderRows(
  filePath: string,
  params: FolderSearchParams,
): Promise<PagedResult<FolderRow>> {
  const queries = queryVariants((params.query ?? "").trim().toLowerCase());
  const offset = params.offset ?? 0;
  const limit = params.limit ?? DEFAULT_PAGE_SIZE;
  const matched: FolderRow[] = [];
  for await (const row of streamJsonl<FolderRow>(filePath)) {
    if (queries.length > 0) {
      const text = folderSearchText(row);
      if (!queries.some((q) => text.includes(q))) continue;
    }
    matched.push(row);
  }
  if (queries.length > 0) {
    matched.sort((a, b) => {
      const rankDelta =
        folderMatchRank(a, queries) - folderMatchRank(b, queries);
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
