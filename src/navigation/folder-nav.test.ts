import { describe, expect, it } from "vitest";
import {
  ROOT_FOLDER_ID,
  focusToggle,
  goUpTarget,
  parentFolderId,
  popsToHome,
  resolveHome,
} from "./folder-nav.js";

const folders = [
  { id: "sales", parentFolderId: null, name: "Sales Ops", path: ["Sales Ops"] },
  {
    id: "lead",
    parentFolderId: "sales",
    name: "Lead Routing",
    path: ["Sales Ops", "Lead Routing"],
  },
];

describe("parentFolderId", () => {
  it("maps top-level folders to the root and nested ones to their parent", () => {
    expect(parentFolderId(folders, "sales")).toBe(ROOT_FOLDER_ID);
    expect(parentFolderId(folders, "lead")).toBe("sales");
    expect(parentFolderId(folders, ROOT_FOLDER_ID)).toBeNull();
  });

  it("returns null for an unknown folder", () => {
    expect(parentFolderId(folders, "missing")).toBeNull();
  });
});

describe("goUpTarget", () => {
  it("pops when the view underneath is the parent", () => {
    expect(
      goUpTarget({ folders, currentId: "lead", backFolderId: "sales" }),
    ).toEqual({ kind: "pop" });
  });

  it("pushes the real parent when the view underneath is something else", () => {
    // e.g. reached through folder search, or the focused folder is the root view
    expect(
      goUpTarget({ folders, currentId: "lead", backFolderId: null }),
    ).toEqual({ kind: "push", folderId: "sales" });
    expect(
      goUpTarget({ folders, currentId: "lead", backFolderId: "elsewhere" }),
    ).toEqual({ kind: "push", folderId: "sales" });
  });

  it("goes to All Folders from a top-level folder and nowhere from the root", () => {
    expect(
      goUpTarget({ folders, currentId: "sales", backFolderId: null }),
    ).toEqual({ kind: "push", folderId: ROOT_FOLDER_ID });
    expect(
      goUpTarget({ folders, currentId: ROOT_FOLDER_ID, backFolderId: null }),
    ).toBeNull();
  });
});

describe("focusToggle", () => {
  it("focuses the current folder, exits when it is already focused", () => {
    expect(focusToggle({ currentId: "lead", focusedId: null })).toEqual({
      kind: "focus",
      folderId: "lead",
    });
    expect(focusToggle({ currentId: "lead", focusedId: "lead" })).toEqual({
      kind: "exit",
    });
    expect(focusToggle({ currentId: "lead", focusedId: "sales" })).toEqual({
      kind: "focus",
      folderId: "lead",
    });
  });

  it("cannot focus All Folders", () => {
    expect(
      focusToggle({ currentId: ROOT_FOLDER_ID, focusedId: null }),
    ).toBeNull();
  });
});

describe("resolveHome", () => {
  it("waits while focus or folders are loading", () => {
    expect(
      resolveHome({ focusedId: null, focusLoading: true, folders: undefined }),
    ).toEqual({ kind: "loading" });
    expect(
      resolveHome({
        focusedId: "lead",
        focusLoading: false,
        folders: undefined,
      }),
    ).toEqual({ kind: "loading" });
  });

  it("is All Folders without focus, even before folders load", () => {
    expect(
      resolveHome({ focusedId: null, focusLoading: false, folders: undefined }),
    ).toEqual({ kind: "ready", folderId: ROOT_FOLDER_ID, missingFocus: false });
  });

  it("is the focused folder once folders load", () => {
    expect(
      resolveHome({ focusedId: "lead", focusLoading: false, folders }),
    ).toEqual({ kind: "ready", folderId: "lead", missingFocus: false });
  });

  it("falls back to All Folders and says so when the focused folder is gone", () => {
    expect(
      resolveHome({ focusedId: "gone", focusLoading: false, folders }),
    ).toEqual({ kind: "ready", folderId: ROOT_FOLDER_ID, missingFocus: true });
  });
});

describe("popsToHome", () => {
  it("pops exactly the pushed depth so the command's first view stays open", () => {
    expect(popsToHome(0)).toBe(0);
    expect(popsToHome(3)).toBe(3);
  });

  it("never pops a negative or fractional count", () => {
    expect(popsToHome(-1)).toBe(0);
    expect(popsToHome(Number.NaN)).toBe(0);
  });
});
