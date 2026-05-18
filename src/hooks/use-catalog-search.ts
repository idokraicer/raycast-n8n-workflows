import { useCachedPromise } from "@raycast/utils";
import {
  getWorkflowMap,
  searchFolders,
  searchWorkflows,
} from "../catalog/service.js";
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
    (
      query: string,
      status: WorkflowStatusFilter,
      tag: string | undefined,
      token: number,
    ) =>
      async (options: { page: number }) => {
        void token;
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

export function useFolderSearch(args: {
  query: string;
  syncToken: number;
  enabled: boolean;
}) {
  return useCachedPromise(
    (query: string, token: number) => async (options: { page: number }) => {
      void token;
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
  return useCachedPromise(
    (token: number) => {
      void token;
      return getWorkflowMap();
    },
    [syncToken],
    {
      keepPreviousData: true,
    },
  );
}
