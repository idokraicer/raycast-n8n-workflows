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
import {
  focusToggle,
  goUpTarget,
  popsToHome,
  ROOT_FOLDER_ID,
} from "../navigation/folder-nav.js";
import { WorkflowListItem } from "./workflow-list-item.js";

/**
 * One folder view. Opening a folder pushes another FolderBrowser, so Esc goes back
 * one step. The command's root view is always the home folder: the focused folder,
 * or All Folders. Focus lives in one shared store, and the focus and navigation
 * actions are on every row, with one shortcut each:
 * - ⌘⇧F  focus the folder you are in (or exit focus when it is the focused one)
 * - ⌥⌘F  focus the selected folder row
 * - ⌘⇧X  exit focus (when another folder is focused)
 * - ⌘⇧↑  go up to the real parent folder (⌘↑ is Raycast's "first item")
 * - ⌘⇧H  go home (the focused folder, or All Folders)
 * - ⌘⇧[  browse All Folders while focused
 */
export function FolderBrowser({
  projectId,
  folderId,
  folderName,
  path,
  syncToken,
  onRefresh,
  backFolderId,
  depth = 0,
  missingFocus = false,
  extraLoading,
}: {
  projectId: string | null;
  folderId: string;
  folderName: string;
  path: string[];
  syncToken: number;
  onRefresh: () => void;
  /** Folder shown by the view underneath, so "Go up" can pop instead of push. */
  backFolderId: string | null;
  /** How many views were pushed above the command's first view. */
  depth?: number;
  /** Root view only: a folder is focused but no longer exists. */
  missingFocus?: boolean;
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
  const focus = useFocusedFolder();

  const trimmed = searchText.trim();
  const folderOnly = trimmed.startsWith(">");
  const query = folderOnly ? trimmed.slice(1).trimStart() : trimmed;
  const isSearching = trimmed.length > 0;
  // Search results get ids tied to the query: Raycast keeps a selected row while
  // its id stays in the list, so without this the selection stuck on a row picked
  // earlier in typing (">", ">r", ...) instead of moving to the best match.
  const resultId = (id: string) => `${id}::${trimmed}`;
  const isRoot = folderId === ROOT_FOLDER_ID;
  const folderRows = allFolders.data ?? [];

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

  const focusedId = focus.focusedFolderId;
  const isFocusedHere = focusedId !== null && focusedId === folderId;
  const focusedName =
    folderRows.find((f) => f.id === focusedId)?.name ?? "focused folder";
  const breadcrumb = path.length > 0 ? path.join(" / ") : folderName;
  const navigationTitle = isFocusedHere ? `Focused: ${breadcrumb}` : breadcrumb;

  function openFolder(id: string, name: string, pathSegs: string[]) {
    push(
      <FolderBrowser
        projectId={projectId}
        folderId={id}
        folderName={name}
        path={pathSegs}
        syncToken={syncToken}
        onRefresh={onRefresh}
        backFolderId={folderId}
        depth={depth + 1}
      />,
    );
  }

  /**
   * Back to the command's first view (the home folder), not Raycast's root. In the
   * first view itself it clears the search, so it always lands on the plain home list.
   */
  function goHome() {
    const pops = popsToHome(depth);
    if (pops === 0) {
      setSearchText("");
      return;
    }
    for (let i = 0; i < pops; i++) pop();
  }

  /** Focus changes the home folder, which is the first view, so show it. */
  async function changeFocus(change: () => Promise<void>) {
    await change();
    goHome();
  }

  const toggle = focusToggle({ currentId: folderId, focusedId });
  const upTarget = allFolders.data
    ? goUpTarget({ folders: folderRows, currentId: folderId, backFolderId })
    : null;

  const navActions = (
    <ActionPanel.Section title="Folder">
      {toggle?.kind === "focus" && (
        <Action
          title={`Focus on "${folderName}"`}
          icon={Icon.Eye}
          shortcut={{ modifiers: ["cmd", "shift"], key: "f" }}
          onAction={() =>
            void changeFocus(() => focus.setFocus(toggle.folderId))
          }
        />
      )}
      {toggle?.kind === "exit" && (
        <Action
          title={`Exit Focus (${folderName})`}
          icon={Icon.XMarkCircle}
          shortcut={{ modifiers: ["cmd", "shift"], key: "f" }}
          onAction={() => void changeFocus(focus.clearFocus)}
        />
      )}
      {focusedId !== null && !isFocusedHere && (
        <Action
          title={`Exit Focus (${focusedName})`}
          icon={Icon.XMarkCircle}
          shortcut={{ modifiers: ["cmd", "shift"], key: "x" }}
          onAction={() => void changeFocus(focus.clearFocus)}
        />
      )}
      {upTarget && (
        <Action
          title="Go up"
          icon={Icon.ArrowUp}
          shortcut={{ modifiers: ["cmd", "shift"], key: "arrowUp" }}
          onAction={() => {
            if (upTarget.kind === "pop") {
              pop();
              return;
            }
            const parent = folderRows.find((f) => f.id === upTarget.folderId);
            openFolder(
              upTarget.folderId,
              parent?.name ?? "All Folders",
              parent?.path ?? [],
            );
          }}
        />
      )}
      <Action
        title={`Go Home (${focusedId !== null ? focusedName : "All Folders"})`}
        icon={Icon.House}
        shortcut={{ modifiers: ["cmd", "shift"], key: "h" }}
        onAction={goHome}
      />
      {focusedId !== null && !isRoot && (
        <Action
          title="Browse All Folders"
          icon={Icon.List}
          shortcut={{ modifiers: ["cmd", "shift"], key: "[" }}
          onAction={() => openFolder(ROOT_FOLDER_ID, "All Folders", [])}
        />
      )}
      <Action
        title={
          showArchived ? "Hide Archived Workflows" : "Show Archived Workflows"
        }
        icon={showArchived ? Icon.EyeDisabled : Icon.Eye}
        shortcut={{ modifiers: ["cmd", "shift"], key: "a" }}
        onAction={() => setShowArchived(!showArchived)}
      />
    </ActionPanel.Section>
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
    focus.isLoading ||
    contents.isLoading ||
    showArchivedLoading ||
    (isSearching &&
      (allFolders.isLoading ||
        (folderOnly ? folderSearch.isLoading : search.isLoading)));

  return (
    <List
      isLoading={isLoading}
      navigationTitle={navigationTitle}
      searchBarPlaceholder={
        isRoot
          ? 'Search all workflows ("> name" for folders)...'
          : `Search in "${folderName}" and subfolders ("> name" for folders)...`
      }
      searchText={searchText}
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
            {navActions}
            {refreshAction}
          </ActionPanel>
        }
      />
      {missingFocus && !isSearching && (
        <List.Section title="Focus">
          <List.Item
            id="__missing_focus__"
            title="The focused folder no longer exists"
            subtitle="Showing All Folders"
            icon={{ source: Icon.Warning, tintColor: Color.Orange }}
            actions={
              <ActionPanel>
                <Action
                  title="Exit Focus"
                  icon={Icon.XMarkCircle}
                  onAction={() => void focus.clearFocus()}
                />
                {navActions}
                {refreshAction}
              </ActionPanel>
            }
          />
        </List.Section>
      )}
      {isSearching && folderOnly && "root".startsWith(query.toLowerCase()) && (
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
                  onAction={() => openFolder(ROOT_FOLDER_ID, "All Folders", [])}
                />
                {navActions}
                {refreshAction}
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
              id={resultId(row.id)}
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
                    onAction={() => openFolder(row.id, row.name, row.path)}
                  />
                  {row.id !== focusedId && (
                    <Action
                      title={`Focus on "${row.name}"`}
                      icon={Icon.Eye}
                      shortcut={{ modifiers: ["opt", "cmd"], key: "f" }}
                      onAction={() =>
                        void changeFocus(() => focus.setFocus(row.id))
                      }
                    />
                  )}
                  {navActions}
                  {refreshAction}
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
                  itemId={resultId(row.id)}
                  key={row.id}
                  workflow={row}
                  isPinned={pinned.pinnedIds.includes(row.id)}
                  onTogglePin={() => pinned.togglePin(row.id)}
                  onVisit={() => visits.recordVisit(row.id)}
                  onRefresh={onRefresh}
                  extraActions={navActions}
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
                          onAction={() =>
                            openFolder(child.id, child.name, [
                              ...path,
                              child.name,
                            ])
                          }
                        />
                        {child.id !== focusedId && (
                          <Action
                            title={`Focus on "${child.name}"`}
                            icon={Icon.Eye}
                            shortcut={{ modifiers: ["opt", "cmd"], key: "f" }}
                            onAction={() =>
                              void changeFocus(() => focus.setFocus(child.id))
                            }
                          />
                        )}
                        {navActions}
                        {refreshAction}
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
                    extraActions={navActions}
                  />
                ))}
              </List.Section>
            ),
          ]}
    </List>
  );
}
