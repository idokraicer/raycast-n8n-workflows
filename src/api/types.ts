export interface N8nPreferences {
  instanceUrl: string;
  apiKey: string;
  n8nEmail?: string;
  n8nPassword?: string;
}

export interface RawNode {
  name?: string;
  type?: string;
  webhookId?: string;
  parameters?: Record<string, unknown>;
}

export interface RawWorkflow {
  id: string;
  name?: string;
  active?: boolean;
  isArchived?: boolean;
  triggerCount?: number;
  createdAt?: string;
  updatedAt?: string;
  tags?: Array<{ id?: string; name?: string } | string>;
  nodes?: RawNode[];
  shared?: Array<{ projectId?: string; role?: string }>;
}

export interface RawFolder {
  id: string;
  name?: string;
  parentFolderId: string | null;
  workflowCount?: number;
  subFolderCount?: number;
  homeProject?: { id: string; name: string; type?: string } | null;
}

export interface RawExecution {
  id: string;
  status: string;
  mode: string;
  finished: boolean;
  startedAt: string | null;
  stoppedAt: string | null;
  workflowId: string;
}

export interface RawExecutionDetail extends RawExecution {
  data?: unknown;
}

export interface ListResponse<T> {
  data: T[];
  nextCursor: string | null;
}

export interface FolderListResponse {
  count: number;
  data: RawFolder[];
}

export class N8nApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "N8nApiError";
    this.status = status;
  }
}
