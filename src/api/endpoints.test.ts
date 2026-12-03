import { describe, expect, it } from "vitest";
import { N8nClient } from "./client.js";
import { fetchProjectFolders, forEachWorkflowPage } from "./endpoints.js";

/** Mimics n8n's public /projects/:id/folders: 10 per page by default, skip/take paging, total count. */
function folderApi(total: number) {
  const folders = Array.from({ length: total }, (_, i) => ({
    id: `f${i + 1}`,
    name: i === total - 1 ? "Revo Fitness" : `Folder ${i + 1}`,
  }));
  const calls: string[] = [];
  const fetchImpl = async (input: string | URL | Request) => {
    const url = new URL(String(input));
    calls.push(url.search);
    const skip = Number(url.searchParams.get("skip") ?? 0);
    const take = Number(url.searchParams.get("take") ?? 10);
    return new Response(
      JSON.stringify({ count: total, data: folders.slice(skip, skip + take) }),
      { status: 200 },
    );
  };
  return {
    calls,
    client: new N8nClient({
      baseUrl: "https://n8n.example.com",
      apiKey: "k",
      fetchImpl: fetchImpl as typeof fetch,
    }),
  };
}

describe("fetchProjectFolders", () => {
  it("returns every folder, not just the API's first page of 10", async () => {
    const { client } = folderApi(51);
    const folders = await fetchProjectFolders(client, "proj");
    expect(folders).toHaveLength(51);
    expect(folders.map((f) => f.name)).toContain("Revo Fitness");
  });

  it("stops when it has the reported count", async () => {
    const { client, calls } = folderApi(3);
    expect(await fetchProjectFolders(client, "proj")).toHaveLength(3);
    expect(calls).toHaveLength(1);
  });

  it("stops on an empty page even if the count is off", async () => {
    const { client, calls } = folderApi(0);
    expect(await fetchProjectFolders(client, "proj")).toEqual([]);
    expect(calls).toHaveLength(1);
  });
});

describe("forEachWorkflowPage", () => {
  function workflowApi(total: number) {
    const requests: URLSearchParams[] = [];
    const fetchImpl = async (input: string | URL | Request) => {
      const url = new URL(String(input));
      requests.push(url.searchParams);
      const limit = Number(url.searchParams.get("limit"));
      const start = Number(url.searchParams.get("cursor") ?? 0);
      const data = Array.from(
        { length: Math.max(0, Math.min(limit, total - start)) },
        (_, i) => ({ id: String(start + i), nodes: [] }),
      );
      const next = start + limit < total ? String(start + limit) : null;
      return new Response(JSON.stringify({ data, nextCursor: next }), {
        status: 200,
      });
    };
    return {
      requests,
      client: new N8nClient({
        baseUrl: "https://n8n.example.com",
        apiKey: "k",
        fetchImpl: fetchImpl as typeof fetch,
      }),
    };
  }

  it("hands over small pages one at a time instead of collecting everything", async () => {
    const { client, requests } = workflowApi(120);
    const pageSizes: number[] = [];
    await forEachWorkflowPage(client, (page) => {
      pageSizes.push(page.length);
    });
    expect(pageSizes.reduce((a, b) => a + b, 0)).toBe(120);
    // Raycast kills an extension past 100 MB of JS heap; a 250-workflow page of a
    // real instance is over 20 MB of JSON, so pages stay small.
    expect(Math.max(...pageSizes)).toBeLessThanOrEqual(50);
    expect(requests.every((p) => p.get("excludePinnedData") === "true")).toBe(
      true,
    );
  });
});
