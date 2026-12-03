import { LocalStorage } from "@raycast/api";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { N8nInternalClient } from "./internal-client.js";

interface FakeResponseInit {
  status?: number;
  body?: unknown;
  setCookie?: string[];
}

function fakeResponse({
  status = 200,
  body = {},
  setCookie = [],
}: FakeResponseInit): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { getSetCookie: () => setCookie },
    json: async () => body,
  } as unknown as Response;
}

beforeEach(async () => {
  await LocalStorage.clear();
  vi.unstubAllGlobals();
});

describe("N8nInternalClient session reuse", () => {
  it("generates a browser id when the crypto global is unavailable", async () => {
    vi.stubGlobal("crypto", undefined);

    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- typed so the test can read the init argument
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
      if (url.includes("/rest/login")) {
        return fakeResponse({
          setCookie: ["n8n-auth=TOKEN; Path=/; HttpOnly"],
        });
      }
      return fakeResponse({ body: { count: 0, data: [] } });
    });
    vi.stubGlobal("fetch", fetchMock);

    const client = new N8nInternalClient("https://n8n.test", "e@e.com", "pw");
    await client.fetchFolderChildren("proj", "0");

    const loginCall = fetchMock.mock.calls.find(([url]) =>
      String(url).includes("/rest/login"),
    );
    expect(loginCall?.[1]?.headers).toMatchObject({
      "browser-id": expect.any(String),
    });
  });

  it("logs in once and reuses the persisted cookie across instances", async () => {
    let loginCount = 0;
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("/rest/login")) {
        loginCount += 1;
        return fakeResponse({
          setCookie: ["n8n-auth=TOKEN; Path=/; HttpOnly"],
        });
      }
      return fakeResponse({ body: { count: 0, data: [] } });
    });
    vi.stubGlobal("fetch", fetchMock);

    const first = new N8nInternalClient("https://n8n.test", "e@e.com", "pw");
    await first.fetchFolderChildren("proj", "0");

    // A fresh instance simulates a hot reload / a different call site.
    const second = new N8nInternalClient("https://n8n.test", "e@e.com", "pw");
    await second.fetchFolderChildren("proj", "0");

    expect(loginCount).toBe(1);
  });

  it("re-logs in when the stored cookie is rejected with 401", async () => {
    let loginCount = 0;
    let workflowCalls = 0;
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("/rest/login")) {
        loginCount += 1;
        return fakeResponse({ setCookie: [`n8n-auth=TOKEN${loginCount}`] });
      }
      workflowCalls += 1;
      if (workflowCalls === 1) return fakeResponse({ status: 401 });
      return fakeResponse({ body: { count: 0, data: [] } });
    });
    vi.stubGlobal("fetch", fetchMock);

    const client = new N8nInternalClient("https://n8n.test", "e@e.com", "pw");
    await client.fetchFolderChildren("proj", "0");

    expect(loginCount).toBe(2);
  });
});
