import { List } from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import { getPrimaryProjectId } from "./catalog/service.js";
import { FolderBrowser } from "./components/folder-browser.js";
import { useAllFolders } from "./hooks/use-catalog-search.js";
import { useCatalogSync } from "./hooks/use-catalog-sync.js";
import { useFocusedFolder } from "./hooks/use-focused-folder.js";
import { resolveHome } from "./navigation/folder-nav.js";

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

  // The root view is the home folder: the focused folder, or All Folders. Wait for
  // the focus setting (and the folder list when something is focused) instead of
  // showing All Folders first and swapping, which reset whatever you had started.
  const home = resolveHome({
    focusedId: focus.focusedFolderId,
    focusLoading: focus.isLoading,
    folders: allFolders.data,
  });

  if (home.kind === "loading") {
    return <List isLoading searchBarPlaceholder="Search workflows..." />;
  }

  const homeRow = (allFolders.data ?? []).find((f) => f.id === home.folderId);

  return (
    <FolderBrowser
      key={home.folderId}
      projectId={projectIdQuery.data ?? null}
      folderId={home.folderId}
      folderName={homeRow?.name ?? "All Folders"}
      path={homeRow?.path ?? []}
      syncToken={sync.syncToken}
      onRefresh={sync.resync}
      backFolderId={null}
      missingFocus={home.missingFocus}
      extraLoading={
        sync.isSyncing || projectIdQuery.isLoading || allFolders.isLoading
      }
    />
  );
}
