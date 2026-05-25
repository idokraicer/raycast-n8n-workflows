import { useCachedPromise } from "@raycast/utils";
import { FolderChild, N8nInternalClient } from "../api/internal-client.js";
import { getInstanceUrl, getInternalCredentials } from "../api/preferences.js";
import { getWorkflowMap } from "../catalog/service.js";
import { WorkflowRow } from "../catalog/types.js";

export interface FolderContents {
  folders: FolderChild[];
  workflows: WorkflowRow[];
}

export function useFolderChildren(args: {
  projectId: string | null;
  folderId: string;
  showArchived: boolean;
  syncToken: number;
}) {
  return useCachedPromise(
    async (
      projectId: string | null,
      folderId: string,
      showArchived: boolean,
      token: number,
    ): Promise<FolderContents> => {
      void token;
      if (!projectId) return { folders: [], workflows: [] };
      const credentials = getInternalCredentials();
      if (!credentials) {
        throw new Error(
          "Add your n8n login email and password in preferences to browse folders.",
        );
      }
      const client = new N8nInternalClient(
        getInstanceUrl(),
        credentials.email,
        credentials.password,
      );
      const [children, workflowMap] = await Promise.all([
        client.fetchFolderChildren(projectId, folderId),
        getWorkflowMap(),
      ]);
      const workflows = children.workflowIds
        .map((id) => workflowMap.get(id))
        .filter((row): row is WorkflowRow => row !== undefined)
        .filter((row) => showArchived || !row.isArchived);
      return { folders: children.folders, workflows };
    },
    [args.projectId, args.folderId, args.showArchived, args.syncToken],
    { keepPreviousData: true },
  );
}
