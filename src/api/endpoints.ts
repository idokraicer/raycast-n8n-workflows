import { N8nClient } from "./client.js";
import {
  FolderListResponse,
  ListResponse,
  RawExecution,
  RawFolder,
  RawWorkflow,
} from "./types.js";

/**
 * Workflows come with all their nodes; on a real instance 250 of them are over
 * 20 MB of JSON. Raycast kills an extension past 100 MB of JS heap, so the sync
 * reads small pages and reduces each one before fetching the next.
 */
const WORKFLOW_PAGE_SIZE = 50;
const EXECUTION_PAGE_SIZE = 100;

/** Calls onPage for each page of workflows; no page is kept after its callback. */
export async function forEachWorkflowPage(
  client: N8nClient,
  onPage: (page: RawWorkflow[]) => void | Promise<void>,
): Promise<void> {
  let cursor: string | undefined;
  do {
    const page = await client.request<ListResponse<RawWorkflow>>("/workflows", {
      limit: String(WORKFLOW_PAGE_SIZE),
      excludePinnedData: "true",
      cursor,
    });
    await onPage(page.data ?? []);
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
}

const FOLDER_PAGE_SIZE = 250;

/**
 * Every folder in a project. The public folders endpoint pages with skip/take and
 * returns only 10 folders by default (with the total in `count`), so a single call
 * missed most folders on larger instances.
 */
export async function fetchProjectFolders(
  client: N8nClient,
  projectId: string,
): Promise<RawFolder[]> {
  const all: RawFolder[] = [];
  for (;;) {
    const response = await client.request<FolderListResponse>(
      `/projects/${encodeURIComponent(projectId)}/folders`,
      { skip: String(all.length), take: String(FOLDER_PAGE_SIZE) },
    );
    const page = response.data ?? [];
    all.push(...page);
    const total = typeof response.count === "number" ? response.count : null;
    if (page.length === 0) break;
    if (total !== null ? all.length >= total : page.length < FOLDER_PAGE_SIZE) {
      break;
    }
  }
  return all;
}

export function fetchExecutions(
  client: N8nClient,
  params: {
    workflowId?: string;
    status?: string;
    cursor?: string;
    limit?: number;
    includeData?: boolean;
  },
): Promise<ListResponse<RawExecution>> {
  return client.request<ListResponse<RawExecution>>("/executions", {
    limit: String(params.limit ?? EXECUTION_PAGE_SIZE),
    workflowId: params.workflowId,
    status: params.status,
    cursor: params.cursor,
    includeData: params.includeData ? "true" : undefined,
  });
}
