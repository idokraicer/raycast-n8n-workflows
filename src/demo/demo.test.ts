import { LocalStorage } from "@raycast/api";
import { beforeEach, describe, expect, it } from "vitest";
import { N8nClient } from "../api/client.js";
import {
  forEachWorkflowPage,
  fetchExecutions,
  fetchProjectFolders,
} from "../api/endpoints.js";
import { N8nInternalClient } from "../api/internal-client.js";
import { RawWorkflow } from "../api/types.js";
import { createDemoFetch } from "./fetch.js";
import {
  buildDemoExecutions,
  buildDemoWorkflows,
  DEMO_INSTANCE_URL,
  demoProjects,
} from "./fixtures.js";
import { DEMO_FLAG_FILE, demoModeEnabled } from "./flag.js";

const NOW = Date.parse("2026-12-01T10:00:00Z");

function demoClient() {
  return new N8nClient({
    baseUrl: DEMO_INSTANCE_URL,
    apiKey: "demo",
    fetchImpl: createDemoFetch(() => NOW),
  });
}

describe("demoModeEnabled", () => {
  const always = () => true;
  const never = () => false;

  it("is off in a Store build even when the flag file exists", () => {
    expect(
      demoModeEnabled({ isDevelopment: false, supportPath: "/s" }, always),
    ).toBe(false);
  });

  it("is off in development without the flag file", () => {
    expect(
      demoModeEnabled({ isDevelopment: true, supportPath: "/s" }, never),
    ).toBe(false);
  });

  it("checks the flag file inside supportPath in development", () => {
    const seen: string[] = [];
    const enabled = demoModeEnabled(
      { isDevelopment: true, supportPath: "/support" },
      (path) => {
        seen.push(path);
        return true;
      },
    );
    expect(enabled).toBe(true);
    expect(seen).toEqual([`/support/${DEMO_FLAG_FILE}`]);
  });
});

describe("demo fixtures through the real clients", () => {
  beforeEach(async () => {
    await LocalStorage.clear();
  });

  it("serves workflows and folders through the public API client", async () => {
    const client = demoClient();
    const workflows: RawWorkflow[] = [];
    await forEachWorkflowPage(client, (page) => {
      workflows.push(...page);
    });
    expect(workflows.length).toBeGreaterThanOrEqual(15);
    expect(workflows.length).toBeLessThanOrEqual(25);
    expect(workflows.some((w) => w.active)).toBe(true);
    expect(workflows.some((w) => !w.active)).toBe(true);

    const folders = await fetchProjectFolders(client, demoProjects[0].id);
    expect(folders.map((f) => f.name)).toEqual(
      expect.arrayContaining(["Sales Ops", "Customer Support", "Finance"]),
    );
  });

  it("serves executions with mixed statuses and filters", async () => {
    const client = demoClient();
    const all = await fetchExecutions(client, { limit: 500 });
    const statuses = new Set(all.data.map((e) => e.status));
    for (const status of ["success", "error", "running", "waiting"]) {
      expect(statuses.has(status)).toBe(true);
    }

    const workflowId = all.data[0].workflowId;
    const filtered = await fetchExecutions(client, {
      workflowId,
      status: "success",
    });
    expect(filtered.data.length).toBeGreaterThan(0);
    expect(
      filtered.data.every(
        (e) => e.workflowId === workflowId && e.status === "success",
      ),
    ).toBe(true);

    const detail = await client.request<{ data?: unknown }>(
      `/executions/${all.data[0].id}`,
      { includeData: "true" },
    );
    expect(detail.data).toBeTruthy();
  });

  it("serves folder data through the internal client without touching the real session", async () => {
    await LocalStorage.setItem("n8n-internal-auth-cookie", "n8n-auth=REAL");
    const internal = new N8nInternalClient(
      DEMO_INSTANCE_URL,
      "demo@example.com",
      "demo",
      { fetchImpl: createDemoFetch(() => NOW), storageKeyPrefix: "demo:" },
    );

    const folderMap = await internal.fetchWorkflowFolderMap();
    expect(folderMap.size).toBeGreaterThan(0);

    const root = await internal.fetchFolderChildren(demoProjects[0].id, "0");
    expect(root.folders.map((f) => f.name)).toContain("Sales Ops");

    expect(await LocalStorage.getItem("n8n-internal-auth-cookie")).toBe(
      "n8n-auth=REAL",
    );
  });

  it("uses only example.com addresses", () => {
    const blob = JSON.stringify([
      buildDemoWorkflows(NOW),
      buildDemoExecutions(NOW),
    ]);
    const emails = blob.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) ?? [];
    expect(emails.length).toBeGreaterThan(0);
    expect(emails.every((e) => e.endsWith("@example.com"))).toBe(true);
    const hosts = blob.match(/https?:\/\/[^"/]+/g) ?? [];
    expect(hosts.every((h) => h.endsWith("example.com"))).toBe(true);
  });
});
