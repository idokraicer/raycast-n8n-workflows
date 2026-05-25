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
  folderId: string | null;
  folderName: string | null;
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
  foldersAvailable: boolean;
  folderSyncError?: string;
}

export type WorkflowStatusFilter = "all" | "active" | "archived";

export interface WorkflowSearchParams {
  query?: string;
  status?: WorkflowStatusFilter;
  tag?: string;
  folderIds?: string[];
  visits?: Record<string, number[]>;
  showArchived?: boolean;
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
