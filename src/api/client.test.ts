import { describe, expect, it, vi } from "vitest";
import { N8nClient } from "./client.js";
import { N8nApiError } from "./types.js";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

describe("N8nClient.request", () => {
  it("sends the API key header and returns parsed JSON", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(jsonResponse({ data: [], nextCursor: null }));
    const client = new N8nClient({
      baseUrl: "https://n8n.example.com/",
      apiKey: "secret",
      fetchImpl,
    });

    const result = await client.request<{ data: unknown[] }>("/workflows", {
      limit: "10",
    });

    expect(result).toEqual({ data: [], nextCursor: null });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://n8n.example.com/api/v1/workflows?limit=10");
    expect((init.headers as Record<string, string>)["X-N8N-API-KEY"]).toBe(
      "secret",
    );
  });

  it("retries on HTTP 429 then succeeds", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, 429))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));
    const client = new N8nClient({
      baseUrl: "https://n8n.example.com",
      apiKey: "k",
      fetchImpl,
      retryBaseMs: 1,
    });

    const result = await client.request<{ ok: boolean }>("/workflows");

    expect(result).toEqual({ ok: true });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("throws N8nApiError with status on a non-ok response", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(jsonResponse({ message: "unauthorized" }, 401));
    const client = new N8nClient({
      baseUrl: "https://n8n.example.com",
      apiKey: "k",
      fetchImpl,
    });

    await expect(client.request("/workflows")).rejects.toMatchObject({
      name: "N8nApiError",
      status: 401,
    });
  });

  it("throws when the base URL is empty", async () => {
    const client = new N8nClient({
      baseUrl: "",
      apiKey: "k",
      fetchImpl: vi.fn(),
    });
    await expect(client.request("/workflows")).rejects.toBeInstanceOf(
      N8nApiError,
    );
  });
});
