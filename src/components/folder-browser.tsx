import {
  Action,
  ActionPanel,
  Color,
  Icon,
  List,
  LocalStorage,
  useNavigation,
} from "@raycast/api";
import { useLocalStorage } from "@raycast/utils";
import { useEffect, useMemo, useState } from "react";
import { FolderChild } from "../api/internal-client.js";
import { folderDescendantIds } from "../catalog/folder-tree.js";
import {
  useAllFolders,
  useWorkflowSearch,
} from "../hooks/use-catalog-search.js";
import { useFolderChildren } from "../hooks/use-folder-children.js";
import { WorkflowListItem } from "./workflow-list-item.js";

const LAST_FOLDER_KEY = "last-folder-id";
const ROOT_FOLDER_ID = "0";

export function FolderBrowser({
  projectId,
  folderId,
  folderName,
  syncToken,
  onRefresh,
  isPushed,
}: {
  projectId: string | null;
  folderId: string;
  folderName: string;
  syncToken: number;
  onRefresh: () => void;
  isPushed: boolean;
}) {
  const { push, pop } = useNavigation();
  const [searchText, setSearchText] = useState("");
  const {
    value: showArchivedValue,
    setValue: setShowArchived,
    isLoading: showArchivedLoading,
  } = useLocalStorage<boolean>("show-archived", false);
  const showArchived = showArchivedValue ?? false;
  const contents = useFolderChildren({
    projectId,
    folderId,
    showArchived,
    syncToken,
  });
  const allFolders = useAllFolders(syncToken);

  useEffect(() => {
    void LocalStorage.setItem(LAST_FOLDER_KEY, folderId);
  }, [folderId]);

  const query = searchText.trim();
  const isSearching = query.length > 0;
  const isRoot = folderId === ROOT_FOLDER_ID;

  // When searching inside a real folder, scope the catalog search to that
  // folder and every folder nested beneath it. At the project root there is
  // nothing to scope to, so the search spans the whole instance.
  const searchFolderIds = useMemo(() => {
    if (isRoot || !allFolders.data) return undefined;
    return [...folderDescendantIds(allFolders.data, folderId)];
  }, [isRoot, allFolders.data, folderId]);

  const foldersReady = isRoot || searchFolderIds !== undefined;
  const search = useWorkflowSearch({
    query,
    status: "all",
    folderIds: searchFolderIds,
    visits: {},
    showArchived,
    syncToken,
    enabled: isSearching && foldersReady,
  });

  const folders = contents.data?.folders ?? [];
  const workflows = contents.data?.workflows ?? [];
  const searchResults = search.data ?? [];

  function openFolder(child: FolderChild) {
    push(
      <FolderBrowser
        projectId={projectId}
        folderId={child.id}
        folderName={child.name}
        syncToken={syncToken}
        onRefresh={onRefresh}
        isPushed
      />,
    );
  }

  const upAction = isPushed ? (
    <Action
      title="Go up"
      icon={Icon.ArrowUp}
      shortcut={{ modifiers: ["cmd"], key: "[" }}
      onAction={pop}
    />
  ) : null;

  const toggleArchivedAction = (
    <Action
      title={
        showArchived ? "Hide Archived Workflows" : "Show Archived Workflows"
      }
      icon={showArchived ? Icon.EyeDisabled : Icon.Eye}
      shortcut={{ modifiers: ["cmd", "shift"], key: "a" }}
      onAction={() => setShowArchived(!showArchived)}
    />
  );

  const isLoading =
    contents.isLoading ||
    showArchivedLoading ||
    (isSearching && (allFolders.isLoading || search.isLoading));

  return (
    <List
      isLoading={isLoading}
      navigationTitle={folderName}
      searchBarPlaceholder={`Search in "${folderName}" and subfolders...`}
      onSearchTextChange={setSearchText}
      filtering={false}
      throttle
      pagination={isSearching ? search.pagination : undefined}
    >
      <List.EmptyView
        title={
          contents.isLoading || search.isLoading
            ? "Loading..."
            : isSearching
              ? "No matching workflows"
              : "Empty folder"
        }
        description={
          contents.error
            ? String(contents.error.message ?? contents.error)
            : isSearching
              ? "No workflows in this folder or its subfolders match the search."
              : "This folder has no subfolders or workflows."
        }
        icon={isSearching ? Icon.MagnifyingGlass : Icon.Folder}
        actions={
          <ActionPanel>
            {upAction}
            {toggleArchivedAction}
          </ActionPanel>
        }
      />
      {isSearching
        ? searchResults.length > 0 && (
            <List.Section
              title="Workflows"
              subtitle={String(searchResults.length)}
            >
              {searchResults.map((row) => (
                <WorkflowListItem
                  key={row.id}
                  workflow={row}
                  isPinned={false}
                  onTogglePin={() => undefined}
                  onVisit={() => undefined}
                  onRefresh={onRefresh}
                  archivedToggle={toggleArchivedAction}
                />
              ))}
            </List.Section>
          )
        : [
            folders.length > 0 && (
              <List.Section
                key="folders"
                title="Folders"
                subtitle={String(folders.length)}
              >
                {folders.map((child) => (
                  <List.Item
                    key={child.id}
                    title={child.name}
                    icon={{ source: Icon.Folder, tintColor: Color.Blue }}
                    accessories={[
                      {
                        text: `${child.workflowCount} workflow${child.workflowCount === 1 ? "" : "s"}`,
                      },
                      ...(child.subFolderCount > 0
                        ? [{ text: `${child.subFolderCount} folders` }]
                        : []),
                    ]}
                    actions={
                      <ActionPanel>
                        <Action
                          title="Open Folder"
                          icon={Icon.ArrowRight}
                          onAction={() => openFolder(child)}
                        />
                        {upAction}
                        {toggleArchivedAction}
                      </ActionPanel>
                    }
                  />
                ))}
              </List.Section>
            ),
            workflows.length > 0 && (
              <List.Section
                key="workflows"
                title="Workflows"
                subtitle={String(workflows.length)}
              >
                {workflows.map((row) => (
                  <WorkflowListItem
                    key={row.id}
                    workflow={row}
                    isPinned={false}
                    onTogglePin={() => undefined}
                    onVisit={() => undefined}
                    onRefresh={onRefresh}
                    archivedToggle={toggleArchivedAction}
                  />
                ))}
              </List.Section>
            ),
          ]}
    </List>
  );
}

export { LAST_FOLDER_KEY };
