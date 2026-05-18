import { FolderRow } from "./types.js";

export function folderDescendantIds(
  folders: FolderRow[],
  rootFolderId: string,
): Set<string> {
  const childrenByParent = new Map<string, string[]>();
  for (const folder of folders) {
    if (!folder.parentFolderId) continue;
    const siblings = childrenByParent.get(folder.parentFolderId) ?? [];
    siblings.push(folder.id);
    childrenByParent.set(folder.parentFolderId, siblings);
  }

  const result = new Set<string>([rootFolderId]);
  const queue: string[] = [rootFolderId];
  while (queue.length > 0) {
    const current = queue.shift() as string;
    for (const child of childrenByParent.get(current) ?? []) {
      if (!result.has(child)) {
        result.add(child);
        queue.push(child);
      }
    }
  }
  return result;
}
