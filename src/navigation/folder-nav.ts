/**
 * Pure folder-navigation decisions for the workflow browser. Folders open as pushed
 * views (Esc goes back one step), but "Go up" and "Go Home" follow the real folder
 * tree rather than the navigation stack, which differs after a folder search or when
 * the focused folder is the root view.
 */

export const ROOT_FOLDER_ID = "0";

export interface FolderNode {
  id: string;
  parentFolderId: string | null;
}

/** The parent of a folder: ROOT_FOLDER_ID for top-level folders, null for the root or an unknown folder. */
export function parentFolderId(
  folders: FolderNode[],
  folderId: string,
): string | null {
  if (folderId === ROOT_FOLDER_ID) return null;
  const row = folders.find((f) => f.id === folderId);
  if (!row) return null;
  return row.parentFolderId ?? ROOT_FOLDER_ID;
}

export type GoUpTarget = { kind: "pop" } | { kind: "push"; folderId: string };

/**
 * Where "Go up" leads. Pops when the view underneath shows the parent folder;
 * otherwise pushes the parent, so the result is always the real parent.
 */
export function goUpTarget({
  folders,
  currentId,
  backFolderId,
}: {
  folders: FolderNode[];
  currentId: string;
  /** Folder shown by the view underneath this one, or null for none/unknown. */
  backFolderId: string | null;
}): GoUpTarget | null {
  const parent = parentFolderId(folders, currentId);
  if (parent === null) return null;
  return backFolderId === parent
    ? { kind: "pop" }
    : { kind: "push", folderId: parent };
}

export type FocusToggle =
  | { kind: "focus"; folderId: string }
  | { kind: "exit" };

/** ⌘⇧F on the folder you are in: focus it, or exit focus if it is the focused one. */
export function focusToggle({
  currentId,
  focusedId,
}: {
  currentId: string;
  focusedId: string | null;
}): FocusToggle | null {
  if (currentId === focusedId) return { kind: "exit" };
  if (currentId === ROOT_FOLDER_ID) return null;
  return { kind: "focus", folderId: currentId };
}

export type HomeState =
  | { kind: "loading" }
  | { kind: "ready"; folderId: string; missingFocus: boolean };

/**
 * The folder the command opens on. Waits for the focus setting (and, when a folder
 * is focused, the folder list) instead of showing All Folders first and swapping.
 */
export function resolveHome({
  focusedId,
  focusLoading,
  folders,
}: {
  focusedId: string | null;
  focusLoading: boolean;
  folders: FolderNode[] | undefined;
}): HomeState {
  if (focusLoading) return { kind: "loading" };
  if (!focusedId) {
    return { kind: "ready", folderId: ROOT_FOLDER_ID, missingFocus: false };
  }
  if (!folders) return { kind: "loading" };
  const exists = folders.some((f) => f.id === focusedId);
  return exists
    ? { kind: "ready", folderId: focusedId, missingFocus: false }
    : { kind: "ready", folderId: ROOT_FOLDER_ID, missingFocus: true };
}

/**
 * How many views to pop to get back to the command's first (home) view. Raycast's
 * popToRoot() closes the command back to Raycast's own search, so the browser
 * counts its pushed depth instead.
 */
export function popsToHome(depth: number): number {
  return Number.isInteger(depth) && depth > 0 ? depth : 0;
}
