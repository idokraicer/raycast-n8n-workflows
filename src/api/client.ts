import { N8nApiError } from "./types.js";

export interface ClientConfig {
  baseUrl: string;
  apiKey: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxRetries?: number;
  retryBaseMs?: number;
}

const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_RETRY_BASE_MS = 500;

function normalize(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function errorMessage(status: number, path: string): string {
  if (status === 401)
    return "Authentication failed. Check your n8n API key in extension preferences.";
  if (status === 403)
    return `Access denied for ${path}. The API key lacks permission or the feature is not licensed.`;
  if (status === 404) return `Not found: ${path}`;
  if (status === 429) return "n8n API rate limit exceeded. Try again shortly.";
  return `n8n API error ${status} on ${path}`;
}

export class N8nClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly retryBaseMs: number;

  constructor(config: ClientConfig) {
    this.baseUrl = normalize(config.baseUrl);
    this.apiKey = config.apiKey.trim();
    this.fetchImpl = config.fetchImpl ?? fetch;
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = config.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.retryBaseMs = config.retryBaseMs ?? DEFAULT_RETRY_BASE_MS;
  }

  async request<T>(
    path: string,
    params: Record<string, string | undefined> = {},
  ): Promise<T> {
    if (!this.baseUrl) {
      throw new N8nApiError(
        0,
        "n8n instance URL is not set. Add it in extension preferences.",
      );
    }
    if (!this.apiKey) {
      throw new N8nApiError(
        0,
        "n8n API key is not set. Add it in extension preferences.",
      );
    }

    const url = new URL(`${this.baseUrl}/api/v1${path}`);
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) url.searchParams.set(key, value);
    }

    for (let attempt = 0; ; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      let response: Response;
      try {
        response = await this.fetchImpl(url.toString(), {
          headers: { "X-N8N-API-KEY": this.apiKey, Accept: "application/json" },
          signal: controller.signal,
        });
      } catch (error) {
        clearTimeout(timer);
        if (controller.signal.aborted) {
          throw new N8nApiError(
            0,
            `Request to ${path} timed out after ${this.timeoutMs}ms`,
          );
        }
        throw new N8nApiError(
          0,
          `Request to ${path} failed: ${(error as Error).message}`,
        );
      }
      clearTimeout(timer);

      if (response.status === 429 && attempt < this.maxRetries) {
        await delay(this.retryBaseMs * 2 ** attempt);
        continue;
      }
      if (!response.ok) {
        throw new N8nApiError(
          response.status,
          errorMessage(response.status, path),
        );
      }
      return (await response.json()) as T;
    }
  }
}
