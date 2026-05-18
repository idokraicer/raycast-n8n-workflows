import { describe, expect, it } from "vitest";
import { folderDescendantIds } from "./folder-tree.js";
import { FolderRow } from "./types.js";

function folder(id: string, parentFolderId: string | null): FolderRow {
  return {
    id,
    name: id,
    projectId: "p1",
    projectName: "Project",
    parentFolderId,
    path: [id],
    workflowCount: 0,
    url: "",
  };
}

// root -> a -> a1, a2 ; root -> b
const folders: FolderRow[] = [
  folder("root", null),
  folder("a", "root"),
  folder("a1", "a"),
  folder("a2", "a"),
  folder("b", "root"),
];

describe("folderDescendantIds", () => {
  it("includes the folder itself and all nested descendants", () => {
    expect([...folderDescendantIds(folders, "root")].sort()).toEqual(
      ["a", "a1", "a2", "b", "root"].sort(),
    );
  });

  it("includes a mid-tree folder and its children only", () => {
    expect([...folderDescendantIds(folders, "a")].sort()).toEqual(
      ["a", "a1", "a2"].sort(),
    );
  });

  it("returns just the folder itself for a leaf", () => {
    expect([...folderDescendantIds(folders, "a1")]).toEqual(["a1"]);
  });

  it("returns just the id when the folder is not in the list", () => {
    expect([...folderDescendantIds(folders, "missing")]).toEqual(["missing"]);
  });
});
