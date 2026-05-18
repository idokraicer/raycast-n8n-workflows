export function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

export function buildWorkflowUrl(baseUrl: string, workflowId: string): string {
  return `${normalizeBaseUrl(baseUrl)}/workflow/${workflowId}`;
}

export function buildExecutionUrl(
  baseUrl: string,
  workflowId: string,
  executionId: string,
): string {
  return `${normalizeBaseUrl(baseUrl)}/workflow/${workflowId}/executions/${executionId}`;
}

export function buildFolderUrl(
  baseUrl: string,
  projectId: string,
  folderId: string,
): string {
  return `${normalizeBaseUrl(baseUrl)}/projects/${projectId}/folders/${folderId}/workflows`;
}
