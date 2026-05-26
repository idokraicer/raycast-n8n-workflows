import { useCachedPromise } from "@raycast/utils";
import { getPrimaryProjectId } from "./catalog/service.js";
import { FolderBrowser } from "./components/folder-browser.js";
import { useAllFolders } from "./hooks/use-catalog-search.js";
import { useCatalogSync } from "./hooks/use-catalog-sync.js";
import { useFocusedFolder } from "./hooks/use-focused-folder.js";

export default function SearchWorkflows() {
  const sync = useCatalogSync();
  const focus = useFocusedFolder();
  const allFolders = useAllFolders(sync.syncToken);
  const projectIdQuery = useCachedPromise(
    (token: number) => {
      void token;
      return getPrimaryProjectId();
    },
    [sync.syncToken],
  );

  const focused = focus.focusedFolderId
    ? (allFolders.data ?? []).find((f) => f.id === focus.focusedFolderId)
    : undefined;

  // While we resolve focus + folder metadata, render root as a fallback so the
  // user sees something. Once focus + folder metadata are ready, render the
  // focused folder.
  const folderId = focused?.id ?? "0";
  const folderName = focused?.name ?? "All Folders";
  const path = focused?.path ?? [];

  return (
    <FolderBrowser
      key={folderId}
      projectId={projectIdQuery.data ?? null}
      folderId={folderId}
      folderName={folderName}
      path={path}
      syncToken={sync.syncToken}
      onRefresh={sync.resync}
      isPushed={false}
      isFocusRoot={focused !== undefined}
      onClearFocus={() => void focus.clearFocus()}
      onSetFocus={(id) => void focus.setFocus(id)}
      extraLoading={
        sync.isSyncing ||
        projectIdQuery.isLoading ||
        focus.isLoading ||
        allFolders.isLoading
      }
    />
  );
}
