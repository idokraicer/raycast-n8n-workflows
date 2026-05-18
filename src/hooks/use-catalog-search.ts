import { useCachedPromise } from "@raycast/utils";
import { getWorkflowMap, searchFolders, searchWorkflows } from "../catalog/service.js";
import { WorkflowStatusFilter } from "../catalog/types.js";

const PAGE_SIZE = 50;

export function useWorkflowSearch(args: {
  query: string;
  status: WorkflowStatusFilter;
  tag?: string;
  syncToken: number;
  enabled: boolean;
}) {
  return useCachedPromise(
    (query: string, status: WorkflowStatusFilter, tag: string | undefined, _token: number) =>
      async (options: { page: number }) => {
        const result = await searchWorkflows({
          query,
          status,
          tag,
          offset: options.page * PAGE_SIZE,
          limit: PAGE_SIZE,
        });
        return { data: result.rows, hasMore: result.hasMore };
      },
    [args.query, args.status, args.tag, args.syncToken],
    { keepPreviousData: true, execute: args.enabled },
  );
}

export function useFolderSearch(args: { query: string; syncToken: number; enabled: boolean }) {
  return useCachedPromise(
    (query: string, _token: number) =>
      async (options: { page: number }) => {
        const result = await searchFolders({
          query,
          offset: options.page * PAGE_SIZE,
          limit: PAGE_SIZE,
        });
        return { data: result.rows, hasMore: result.hasMore };
      },
    [args.query, args.syncToken],
    { keepPreviousData: true, execute: args.enabled },
  );
}

export function useWorkflowMap(syncToken: number) {
  return useCachedPromise((_token: number) => getWorkflowMap(), [syncToken], {
    keepPreviousData: true,
  });
}
