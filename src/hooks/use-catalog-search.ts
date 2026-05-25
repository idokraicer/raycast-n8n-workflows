import { useCachedPromise } from "@raycast/utils";
import {
  getAllFolders,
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
  folderIds?: string[];
  visits: Record<string, number[]>;
  showArchived: boolean;
  syncToken: number;
  enabled: boolean;
}) {
  return useCachedPromise(
    (
      query: string,
      status: WorkflowStatusFilter,
      tag: string | undefined,
      folderIds: string[] | undefined,
      visits: Record<string, number[]>,
      showArchived: boolean,
      token: number,
    ) =>
      async (options: { page: number }) => {
        void token;
        const result = await searchWorkflows({
          query,
          status,
          tag,
          folderIds,
          visits,
          showArchived,
          offset: options.page * PAGE_SIZE,
          limit: PAGE_SIZE,
        });
        return { data: result.rows, hasMore: result.hasMore };
      },
    [
      args.query,
      args.status,
      args.tag,
      args.folderIds,
      args.visits,
      args.showArchived,
      args.syncToken,
    ],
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

export function useAllFolders(syncToken: number) {
  return useCachedPromise(
    (token: number) => {
      void token;
      return getAllFolders();
    },
    [syncToken],
    { keepPreviousData: true },
  );
}

export function useWorkflowMap(syncToken: number) {
  return useCachedPromise(
    async (token: number) => {
      void token;
      const map = await getWorkflowMap();
      return Object.fromEntries(map);
    },
    [syncToken],
    { keepPreviousData: true },
  );
}
