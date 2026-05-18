import { useCachedPromise } from "@raycast/utils";
import { fetchExecutions } from "../api/endpoints.js";
import { getClient } from "../api/preferences.js";
import { RawExecution } from "../api/types.js";

export function useExecutionList(args: {
  workflowId?: string;
  status?: string;
}) {
  return useCachedPromise(
    (workflowId: string | undefined, status: string | undefined) =>
      async (options: { page: number; cursor?: string }) => {
        const client = getClient();
        const page = await fetchExecutions(client, {
          workflowId,
          status,
          cursor: options.cursor,
        });
        return {
          data: page.data as RawExecution[],
          hasMore: Boolean(page.nextCursor),
          cursor: page.nextCursor ?? undefined,
        };
      },
    [args.workflowId, args.status],
    { keepPreviousData: true },
  );
}
