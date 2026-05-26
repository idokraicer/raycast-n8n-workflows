import {
  Action,
  ActionPanel,
  Color,
  Icon,
  List,
  useNavigation,
} from "@raycast/api";
import { useLocalStorage } from "@raycast/utils";
import { useMemo, useState } from "react";
import { FolderChild } from "../api/internal-client.js";
import { folderDescendantIds } from "../catalog/folder-tree.js";
import {
  useAllFolders,
  useFolderSearch,
  useWorkflowSearch,
} from "../hooks/use-catalog-search.js";
import { useFocusedFolder } from "../hooks/use-focused-folder.js";
import { useFolderChildren } from "../hooks/use-folder-children.js";
import { usePinned } from "../hooks/use-pinned.js";
import { useVisits } from "../hooks/use-visits.js";
import { WorkflowListItem } from "./workflow-list-item.js";

const ROOT_FOLDER_ID = "0";

export function FolderBrowser({
  projectId,
  folderId,
  folderName,
  path,
  syncToken,
  onRefresh,
  isPushed,
  isFocusRoot = false,
  onSetFocus,
  onClearFocus,
  extraLoading,
}: {
  projectId: string | null;
  folderId: string;
  folderName: string;
  path: string[];
  syncToken: number;
  onRefresh: () => void;
  isPushed: boolean;
  isFocusRoot?: boolean;
  onSetFocus?: (folderId: string) => void;
  onClearFocus?: () => void;
  extraLoading?: boolean;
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
  const pinned = usePinned();
  const visits = useVisits();
  const focusState = useFocusedFolder();
  const hasFocus = focusState.focusedFolderId !== null;
  const focusedRow = hasFocus
    ? (allFolders.data ?? []).find((f) => f.id === focusState.focusedFolderId)
    : undefined;
  const focusedName = focusedRow?.name ?? "focused folder";

  const trimmed = searchText.trim();
  const folderOnly = trimmed.startsWith(">");
  const query = folderOnly ? trimmed.slice(1).trimStart() : trimmed;
  const isSearching = trimmed.length > 0;
  const isRoot = folderId === ROOT_FOLDER_ID;

  const searchFolderIds = useMemo(() => {
    if (isRoot || !allFolders.data) return undefined;
    return [...folderDescendantIds(allFolders.data, folderId)];
  }, [isRoot, allFolders.data, folderId]);

  const foldersReady = isRoot || searchFolderIds !== undefined;
  const search = useWorkflowSearch({
    query,
    status: "all",
    folderIds: searchFolderIds,
    visits: visits.visits,
    showArchived,
    syncToken,
    enabled: isSearching && !folderOnly && foldersReady,
  });
  const folderSearch = useFolderSearch({
    query,
    syncToken,
    enabled: isSearching && folderOnly,
  });

  const folders = contents.data?.folders ?? [];
  const workflows = contents.data?.workflows ?? [];
  const searchResults = search.data ?? [];
  const folderSearchResults = folderSearch.data ?? [];
  const breadcrumb = path.length > 0 ? path.join(" / ") : folderName;
  const focusLabel = isFocusRoot ? `Focused: ${breadcrumb}` : breadcrumb;

  function openFolder(child: FolderChild) {
    push(
      <FolderBrowser
        projectId={projectId}
        folderId={child.id}
        folderName={child.name}
        path={[...path, child.name]}
        syncToken={syncToken}
        onRefresh={onRefresh}
        isPushed
        onSetFocus={onSetFocus}
        onClearFocus={onClearFocus}
      />,
    );
  }

  const clearFocus = onClearFocus ?? (() => void focusState.clearFocus());
  const setFocus =
    onSetFocus ?? ((id: string) => void focusState.setFocus(id));

  const focusActions = (
    <>
      {isFocusRoot && (
        <Action
          title={`Exit Focus (${folderName})`}
          icon={Icon.XMarkCircle}
          shortcut={{ modifiers: ["cmd", "shift"], key: "f" }}
          onAction={clearFocus}
        />
      )}
      {!isFocusRoot && hasFocus && (
        <Action
          title={`Exit Focus (${focusedName})`}
          icon={Icon.XMarkCircle}
          shortcut={{ modifiers: ["cmd", "shift"], key: "x" }}
          onAction={clearFocus}
        />
      )}
      {!isFocusRoot && !hasFocus && !isRoot && (
        <Action
          title={`Focus on "${folderName}"`}
          icon={Icon.Eye}
          shortcut={{ modifiers: ["cmd", "shift"], key: "f" }}
          onAction={() => setFocus(folderId)}
        />
      )}
    </>
  );

  const currentRow = (allFolders.data ?? []).find((f) => f.id === folderId);
  const parentId = currentRow?.parentFolderId ?? null;
  const parentRow =
    parentId != null
      ? (allFolders.data ?? []).find((f) => f.id === parentId)
      : null;

  function pushFolder(id: string, name: string, pathSegs: string[]) {
    push(
      <FolderBrowser
        projectId={projectId}
        folderId={id}
        folderName={name}
        path={pathSegs}
        syncToken={syncToken}
        onRefresh={onRefresh}
        isPushed
        onSetFocus={onSetFocus}
        onClearFocus={onClearFocus}
      />,
    );
  }

  const goUpAction = isPushed ? (
    <Action
      title="Go up"
      icon={Icon.ArrowUp}
      shortcut={{ modifiers: ["cmd"], key: "arrowUp" }}
      onAction={pop}
    />
  ) : parentRow ? (
    <Action
      title="Go up"
      icon={Icon.ArrowUp}
      shortcut={{ modifiers: ["cmd"], key: "arrowUp" }}
      onAction={() => pushFolder(parentRow.id, parentRow.name, parentRow.path)}
    />
  ) : !isRoot ? (
    <Action
      title="Go up"
      icon={Icon.ArrowUp}
      shortcut={{ modifiers: ["cmd"], key: "arrowUp" }}
      onAction={() => pushFolder("0", "All Folders", [])}
    />
  ) : null;

  const goToRootAction =
    !isRoot || isPushed ? (
      <Action
        title="Go to Root"
        icon={Icon.House}
        shortcut={{ modifiers: ["cmd", "shift"], key: "[" }}
        onAction={() => {
          if (isPushed) {
            for (let i = 0; i < path.length; i++) pop();
          } else {
            pushFolder("0", "All Folders", []);
          }
        }}
      />
    ) : null;

  const navActions = (
    <>
      {goUpAction}
      {goToRootAction}
    </>
  );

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

  const refreshAction = (
    <Action
      title="Refresh"
      icon={Icon.ArrowClockwise}
      shortcut={{ modifiers: ["cmd"], key: "r" }}
      onAction={onRefresh}
    />
  );

  const isLoading =
    extraLoading ||
    contents.isLoading ||
    showArchivedLoading ||
    (isSearching &&
      (allFolders.isLoading ||
        (folderOnly ? folderSearch.isLoading : search.isLoading)));

  return (
    <List
      isLoading={isLoading}
      navigationTitle={focusLabel}
      searchBarPlaceholder={
        isRoot
          ? 'Search all workflows ("> name" for folders)...'
          : `Search in "${folderName}" and subfolders ("> name" for folders)...`
      }
      onSearchTextChange={setSearchText}
      filtering={false}
      throttle
      pagination={
        isSearching
          ? folderOnly
            ? folderSearch.pagination
            : search.pagination
          : undefined
      }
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
              ? "No workflows here or in any subfolder match the search."
              : "This folder has no subfolders or workflows."
        }
        icon={isSearching ? Icon.MagnifyingGlass : Icon.Folder}
        actions={
          <ActionPanel>
            {focusActions}
            {navActions}
            {refreshAction}
            {toggleArchivedAction}
          </ActionPanel>
        }
      />
      {isSearching &&
        folderOnly &&
        "root".startsWith(query.toLowerCase()) && (
          <List.Section title="Special">
            <List.Item
              id="__root__"
              title="Root (All Folders)"
              icon={{ source: Icon.House, tintColor: Color.Blue }}
              accessories={[{ text: "Top-level browse" }]}
              actions={
                <ActionPanel>
                  <Action
                    title="Open Root"
                    icon={Icon.ArrowRight}
                    onAction={() => pushFolder("0", "All Folders", [])}
                  />
                  <Action
                    title="Focus on Root"
                    icon={Icon.Eye}
                    shortcut={{ modifiers: ["cmd", "shift"], key: "f" }}
                    onAction={clearFocus}
                  />
                  {navActions}
                  {refreshAction}
                  {toggleArchivedAction}
                </ActionPanel>
              }
            />
          </List.Section>
        )}
      {isSearching && folderOnly && folderSearchResults.length > 0 && (
        <List.Section
          title="Folders"
          subtitle={String(folderSearchResults.length)}
        >
          {folderSearchResults.map((row) => (
            <List.Item
              key={row.id}
              id={row.id}
              title={row.name}
              subtitle={row.path.length > 1 ? row.path.join(" / ") : undefined}
              keywords={row.path}
              icon={{ source: Icon.Folder, tintColor: Color.Blue }}
              accessories={[
                {
                  text: `${row.workflowCount} workflow${row.workflowCount === 1 ? "" : "s"}`,
                },
              ]}
              actions={
                <ActionPanel>
                  <Action
                    title="Open Folder"
                    icon={Icon.ArrowRight}
                    onAction={() =>
                      push(
                        <FolderBrowser
                          projectId={projectId}
                          folderId={row.id}
                          folderName={row.name}
                          path={row.path}
                          syncToken={syncToken}
                          onRefresh={onRefresh}
                          isPushed
                          onSetFocus={onSetFocus}
                          onClearFocus={onClearFocus}
                        />,
                      )
                    }
                  />
                  {!hasFocus && (
                    <Action
                      title={`Focus on "${row.name}"`}
                      icon={Icon.Eye}
                      shortcut={{ modifiers: ["cmd", "shift"], key: "f" }}
                      onAction={() => setFocus(row.id)}
                    />
                  )}
                  {focusActions}
                  {navActions}
                  {refreshAction}
                  {toggleArchivedAction}
                </ActionPanel>
              }
            />
          ))}
        </List.Section>
      )}
      {isSearching && !folderOnly
        ? searchResults.length > 0 && (
            <List.Section
              title={isRoot ? "All Workflows" : `In "${folderName}"`}
              subtitle={String(searchResults.length)}
            >
              {searchResults.map((row) => (
                <WorkflowListItem
                  key={row.id}
                  workflow={row}
                  isPinned={pinned.pinnedIds.includes(row.id)}
                  onTogglePin={() => pinned.togglePin(row.id)}
                  onVisit={() => visits.recordVisit(row.id)}
                  onRefresh={onRefresh}
                  archivedToggle={toggleArchivedAction}
                />
              ))}
            </List.Section>
          )
        : !isSearching && [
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
                        {!hasFocus && (
                          <Action
                            title={`Focus on "${child.name}"`}
                            icon={Icon.Eye}
                            shortcut={{
                              modifiers: ["cmd", "shift"],
                              key: "f",
                            }}
                            onAction={() => setFocus(child.id)}
                          />
                        )}
                        {focusActions}
                        {navActions}
                        {refreshAction}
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
                    isPinned={pinned.pinnedIds.includes(row.id)}
                    onTogglePin={() => pinned.togglePin(row.id)}
                    onVisit={() => visits.recordVisit(row.id)}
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
