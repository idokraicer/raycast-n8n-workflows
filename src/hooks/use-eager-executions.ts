import { useCallback, useEffect, useRef, useState } from "react";
import { fetchExecutions } from "../api/endpoints.js";
import { getClient } from "../api/preferences.js";
import { RawExecution, RawExecutionDetail } from "../api/types.js";
import {
  getCachedExecution,
  setCachedExecution,
} from "../catalog/execution-cache.js";
import {
  ExecutionSearchRecord,
  extractDataText,
  extractTriggerText,
} from "../utils/execution-search.js";

const MAX_PAGES = 10;
const PAGE_SIZE = 100;
const HYDRATE_CONCURRENCY = 6;

export interface EagerExecutionsState {
  executions: RawExecution[];
  records: Map<string, ExecutionSearchRecord>;
  isLoading: boolean;
  isHydrating: boolean;
  hydratedCount: number;
  hasMore: boolean;
  error: Error | undefined;
  revalidate: () => void;
}

/**
 * Eagerly pulls every execution page (metadata only — small payload, fast)
 * up to MAX_PAGES so the user sees the full list without scrolling. In
 * parallel, fetches each execution's data blob and reduces it to searchable
 * trigger/data text. Search filters across all hydrated records; matches
 * pop in as hydration progresses.
 *
 * We deliberately do NOT use `includeData=true` on the list endpoint — for
 * busy workflows that returns 50–100 MB per page, which blows up the
 * extension. Per-execution data calls keep memory bounded.
 */
export function useEagerExecutions(args: {
  workflowId?: string;
  status?: string;
}): EagerExecutionsState {
  const [executions, setExecutions] = useState<RawExecution[]>([]);
  const [records, setRecords] = useState<Map<string, ExecutionSearchRecord>>(
    () => new Map(),
  );
  const [isLoading, setIsLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<Error | undefined>();
  const [hydratedCount, setHydratedCount] = useState(0);
  const [activeHydrations, setActiveHydrations] = useState(0);
  const cancelRef = useRef<{ cancelled: boolean } | null>(null);

  const key = `${args.workflowId ?? ""}|${args.status ?? ""}`;

  const load = useCallback(() => {
    if (cancelRef.current) cancelRef.current.cancelled = true;
    const token = { cancelled: false };
    cancelRef.current = token;
    setExecutions([]);
    setRecords(new Map());
    setHydratedCount(0);
    setActiveHydrations(0);
    setHasMore(false);
    setIsLoading(true);
    setError(undefined);

    const client = getClient();
    const hydrationQueue: RawExecution[] = [];
    let runningWorkers = 0;

    function startWorkers(): void {
      while (
        runningWorkers < HYDRATE_CONCURRENCY &&
        hydrationQueue.length > 0
      ) {
        runningWorkers += 1;
        setActiveHydrations((n) => n + 1);
        void runWorker();
      }
    }

    async function runWorker(): Promise<void> {
      try {
        while (!token.cancelled) {
          const ex = hydrationQueue.shift();
          if (ex === undefined) return;
          try {
            const detail = await client.request<RawExecutionDetail>(
              `/executions/${encodeURIComponent(ex.id)}`,
              { includeData: "true" },
            );
            if (token.cancelled) return;
            const record = {
              id: ex.id,
              triggerText: extractTriggerText(detail.data),
              dataText: extractDataText(detail.data),
            };
            setRecords((prev) => {
              const next = new Map(prev);
              next.set(ex.id, record);
              return next;
            });
            setHydratedCount((n) => n + 1);
            if (ex.workflowId) {
              setCachedExecution(ex.workflowId, ex.id, record, ex.status);
            }
          } catch (err) {
            console.error(`Hydration failed for execution ${ex.id}`, err);
          }
        }
      } finally {
        runningWorkers -= 1;
        if (!token.cancelled) setActiveHydrations((n) => Math.max(0, n - 1));
      }
    }

    void (async () => {
      let cursor: string | undefined;
      let pages = 0;
      try {
        do {
          const page = await fetchExecutions(client, {
            workflowId: args.workflowId,
            status: args.status,
            cursor,
            limit: PAGE_SIZE,
          });
          if (token.cancelled) return;
          const items = page.data ?? [];
          setExecutions((prev) => [...prev, ...items]);

          const seeded: ExecutionSearchRecord[] = [];
          for (const ex of items) {
            const cached = ex.workflowId
              ? getCachedExecution(ex.workflowId, ex.id)
              : null;
            if (cached) {
              seeded.push(cached);
            } else {
              hydrationQueue.push(ex);
            }
          }
          if (seeded.length > 0) {
            setRecords((prev) => {
              const next = new Map(prev);
              for (const r of seeded) next.set(r.id, r);
              return next;
            });
            setHydratedCount((n) => n + seeded.length);
          }
          startWorkers();
          cursor = page.nextCursor ?? undefined;
          pages += 1;
          setHasMore(Boolean(cursor) && pages >= MAX_PAGES);
        } while (cursor && pages < MAX_PAGES && !token.cancelled);
      } catch (err) {
        if (!token.cancelled) setError(err as Error);
      } finally {
        if (!token.cancelled) setIsLoading(false);
      }
    })();
  }, [key]);

  useEffect(() => {
    load();
    return () => {
      if (cancelRef.current) cancelRef.current.cancelled = true;
    };
  }, [load]);

  return {
    executions,
    records,
    isLoading,
    isHydrating: activeHydrations > 0,
    hydratedCount,
    hasMore,
    error,
    revalidate: load,
  };
}
