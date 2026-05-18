import { WebhookEntry } from "../utils/webhooks.js";

export interface WorkflowRow {
  id: string;
  name: string;
  active: boolean;
  isArchived: boolean;
  tags: string[];
  triggerCount: number;
  projectId: string | null;
  webhooks: WebhookEntry[];
  url: string;
  updatedAt: string;
}

export interface FolderRow {
  id: string;
  name: string;
  projectId: string;
  projectName: string;
  parentFolderId: string | null;
  path: string[];
  workflowCount: number;
  url: string;
}

export interface CatalogManifest {
  schemaVersion: number;
  instanceUrl: string;
  syncedAt: string;
  workflowCount: number;
  folderCount: number;
}

export type WorkflowStatusFilter = "all" | "active" | "archived";

export interface WorkflowSearchParams {
  query?: string;
  status?: WorkflowStatusFilter;
  tag?: string;
  limit?: number;
  offset?: number;
}

export interface FolderSearchParams {
  query?: string;
  limit?: number;
  offset?: number;
}

export interface PagedResult<T> {
  rows: T[];
  hasMore: boolean;
  totalCount: number;
}
