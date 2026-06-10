import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  collectWorkflowMap,
  searchFolderRows,
  searchWorkflowRows,
} from "./search.js";
import { FolderRow, WorkflowRow } from "./types.js";

const dir = mkdtempSync(join(tmpdir(), "n8n-catalog-"));

function workflow(
  partial: Partial<WorkflowRow> & { id: string; name: string },
): WorkflowRow {
  return {
    active: true,
    isArchived: false,
    tags: [],
    triggerCount: 0,
    projectId: null,
    webhooks: [],
    url: "",
    updatedAt: "",
    folderId: null,
    folderName: null,
    ...partial,
  };
}

const workflows: WorkflowRow[] = [
  workflow({
    id: "1",
    name: "Sales sync",
    tags: ["prod"],
    folderId: "fX",
    folderName: "Folder X",
  }),
  workflow({ id: "2", name: "Lead intake", active: false }),
  workflow({ id: "3", name: "Archived flow", isArchived: true }),
];
const workflowsPath = join(dir, "workflows.jsonl");
writeFileSync(
  workflowsPath,
  workflows.map((w) => JSON.stringify(w)).join("\n") + "\n",
);

const folders: FolderRow[] = [
  {
    id: "f1",
    name: "tools",
    projectId: "p1",
    projectName: "Revo",
    parentFolderId: null,
    path: ["Revo Fitness", "tools"],
    workflowCount: 17,
    url: "",
  },
  {
    id: "f2",
    name: "agents",
    projectId: "p1",
    projectName: "Revo",
    parentFolderId: null,
    path: ["Revo Fitness", "agents"],
    workflowCount: 4,
    url: "",
  },
];
const foldersPath = join(dir, "folders.jsonl");
writeFileSync(
  foldersPath,
  folders.map((f) => JSON.stringify(f)).join("\n") + "\n",
);

afterAll(() => {
  // tmp dir is left for the OS to reclaim
});

describe("searchWorkflowRows", () => {
  it("hides archived rows by default", async () => {
    const result = await searchWorkflowRows(workflowsPath, {});
    expect(result.totalCount).toBe(2);
    expect(result.rows.map((r) => r.id)).not.toContain("3");
  });

  it("includes archived rows when showArchived is set", async () => {
    const result = await searchWorkflowRows(workflowsPath, {
      showArchived: true,
    });
    expect(result.totalCount).toBe(3);
    expect(result.rows.map((r) => r.id)).toContain("3");
  });

  it("filters by query against name", async () => {
    const result = await searchWorkflowRows(workflowsPath, { query: "lead" });
    expect(result.rows.map((r) => r.id)).toEqual(["2"]);
  });

  it("filters by active status", async () => {
    const result = await searchWorkflowRows(workflowsPath, {
      status: "active",
    });
    expect(result.rows.map((r) => r.id)).toEqual(["1"]);
  });

  it("filters by archived status", async () => {
    const result = await searchWorkflowRows(workflowsPath, {
      status: "archived",
    });
    expect(result.rows.map((r) => r.id)).toEqual(["3"]);
  });

  it("paginates with offset and limit", async () => {
    const result = await searchWorkflowRows(workflowsPath, {
      showArchived: true,
      offset: 1,
      limit: 1,
    });
    expect(result.rows).toHaveLength(1);
    expect(result.hasMore).toBe(true);
    expect(result.totalCount).toBe(3);
  });

  it("returns an empty result for a missing file", async () => {
    const result = await searchWorkflowRows(join(dir, "missing.jsonl"), {});
    expect(result).toEqual({ rows: [], hasMore: false, totalCount: 0 });
  });

  it("filters by folderIds", async () => {
    const result = await searchWorkflowRows(workflowsPath, {
      folderIds: ["fX"],
    });
    expect(result.rows.every((r) => r.folderId === "fX")).toBe(true);
  });

  it("matches via Hebrew-layout transliteration of the query", async () => {
    // "דשךקד" typed on a Hebrew keyboard layout is "sales" on QWERTY
    const result = await searchWorkflowRows(workflowsPath, { query: "דשךקד" });
    expect(result.rows.map((r) => r.id)).toEqual(["1"]);
  });
});

describe("searchFolderRows", () => {
  it("matches a folder by a path segment", async () => {
    const result = await searchFolderRows(foldersPath, {
      query: "revo fitness",
    });
    expect(result.totalCount).toBe(2);
  });

  it("matches a folder by name", async () => {
    const result = await searchFolderRows(foldersPath, { query: "tools" });
    expect(result.rows.map((r) => r.id)).toEqual(["f1"]);
  });

  it("matches a folder via Hebrew-layout transliteration of the query", async () => {
    // "אםםךד" typed on a Hebrew keyboard layout is "tools" on QWERTY
    const result = await searchFolderRows(foldersPath, { query: "אםםךד" });
    expect(result.rows.map((r) => r.id)).toEqual(["f1"]);
  });
});

describe("collectWorkflowMap", () => {
  it("maps workflow id to row", async () => {
    const map = await collectWorkflowMap(workflowsPath);
    expect(map.get("2")?.name).toBe("Lead intake");
    expect(map.size).toBe(3);
  });
});
