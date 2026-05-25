import { N8nClient } from "./client.js";
import {
  FolderListResponse,
  ListResponse,
  RawExecution,
  RawFolder,
  RawWorkflow,
} from "./types.js";

const WORKFLOW_PAGE_SIZE = 250;
const EXECUTION_PAGE_SIZE = 100;

export async function fetchAllWorkflows(
  client: N8nClient,
): Promise<RawWorkflow[]> {
  const all: RawWorkflow[] = [];
  let cursor: string | undefined;
  do {
    const page = await client.request<ListResponse<RawWorkflow>>("/workflows", {
      limit: String(WORKFLOW_PAGE_SIZE),
      excludePinnedData: "true",
      cursor,
    });
    all.push(...(page.data ?? []));
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  return all;
}

export async function fetchProjectFolders(
  client: N8nClient,
  projectId: string,
): Promise<RawFolder[]> {
  const response = await client.request<FolderListResponse>(
    `/projects/${encodeURIComponent(projectId)}/folders`,
  );
  return response.data ?? [];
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
