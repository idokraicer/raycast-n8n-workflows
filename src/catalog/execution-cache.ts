import { Cache } from "@raycast/api";
import { isDemoMode } from "../demo/index.js";
import { ExecutionSearchRecord } from "../utils/execution-search.js";

const cache = new Cache({
  capacity: 50_000_000,
  // Keep demo executions out of the real cache.
  namespace: isDemoMode() ? "demo" : undefined,
});
const KEY_PREFIX = "exec-v1:";

interface CachedEntry {
  triggerText: string;
  dataText: string;
  status: string;
}

const FINAL_STATUSES = new Set(["success", "error", "canceled", "crashed"]);

export function isFinalStatus(status: string | undefined): boolean {
  return Boolean(status) && FINAL_STATUSES.has(status as string);
}

function key(workflowId: string, id: string): string {
  return `${KEY_PREFIX}${workflowId}:${id}`;
}

export function getCachedExecution(
  workflowId: string,
  id: string,
): ExecutionSearchRecord | null {
  const raw = cache.get(key(workflowId, id));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as CachedEntry;
    return {
      id,
      triggerText: parsed.triggerText ?? "",
      dataText: parsed.dataText ?? "",
    };
  } catch {
    return null;
  }
}

export function setCachedExecution(
  workflowId: string,
  id: string,
  record: ExecutionSearchRecord,
  status: string,
): void {
  if (!isFinalStatus(status)) return;
  const entry: CachedEntry = {
    triggerText: record.triggerText,
    dataText: record.dataText,
    status,
  };
  cache.set(key(workflowId, id), JSON.stringify(entry));
}
