import { LocalStorage } from "@raycast/api";
import { randomUUID } from "node:crypto";

const BROWSER_ID_STORAGE_KEY = "n8n-internal-browser-id";
const AUTH_COOKIE_STORAGE_KEY = "n8n-internal-auth-cookie";

interface InternalWorkflow {
  id: string;
  parentFolder: { id: string; name: string } | null;
}

interface InternalWorkflowsResponse {
  count: number;
  data: InternalWorkflow[];
}

export interface WorkflowFolderRef {
  folderId: string;
  folderName: string;
}

export interface FolderChild {
  id: string;
  name: string;
  parentFolderId: string | null;
  workflowCount: number;
  subFolderCount: number;
}

export interface FolderChildren {
  folders: FolderChild[];
  workflowIds: string[];
}

const PAGE_SIZE = 100;

export interface InternalClientOptions {
  fetchImpl?: typeof fetch;
  /** Prefix for LocalStorage keys, so a demo session never touches the real one. */
  storageKeyPrefix?: string;
}

export class N8nInternalClient {
  private cookie: string | null = null;
  private cookieLoaded = false;
  private browserId: string | null = null;
  private loginInFlight: Promise<void> | null = null;
  private readonly fetchImpl: typeof fetch;
  private readonly browserIdKey: string;
  private readonly authCookieKey: string;

  constructor(
    private readonly baseUrl: string,
    private readonly email: string,
    private readonly password: string,
    options: InternalClientOptions = {},
  ) {
    this.fetchImpl = options.fetchImpl ?? ((...args) => fetch(...args));
    const prefix = options.storageKeyPrefix ?? "";
    this.browserIdKey = `${prefix}${BROWSER_ID_STORAGE_KEY}`;
    this.authCookieKey = `${prefix}${AUTH_COOKIE_STORAGE_KEY}`;
  }

  private async getBrowserId(): Promise<string> {
    if (this.browserId) return this.browserId;
    let id = await LocalStorage.getItem<string>(this.browserIdKey);
    if (!id) {
      id = randomUUID();
      await LocalStorage.setItem(this.browserIdKey, id);
    }
    this.browserId = id;
    return id;
  }

  /** Returns the auth cookie, lazily restoring a persisted session if present. */
  private async getCookie(): Promise<string | null> {
    if (this.cookie) return this.cookie;
    if (!this.cookieLoaded) {
      this.cookieLoaded = true;
      this.cookie =
        (await LocalStorage.getItem<string>(this.authCookieKey)) ?? null;
    }
    return this.cookie;
  }

  private async clearCookie(): Promise<void> {
    this.cookie = null;
    this.cookieLoaded = true;
    await LocalStorage.removeItem(this.authCookieKey);
  }

  /**
   * Logs in and persists the session cookie. Concurrent callers share a single
   * in-flight request so a cold start never fires more than one `/rest/login`.
   */
  private async login(): Promise<void> {
    if (!this.loginInFlight) {
      this.loginInFlight = this.performLogin().finally(() => {
        this.loginInFlight = null;
      });
    }
    return this.loginInFlight;
  }

  private async performLogin(): Promise<void> {
    const browserId = await this.getBrowserId();
    const response = await this.fetchImpl(`${this.baseUrl}/rest/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "browser-id": browserId },
      body: JSON.stringify({
        emailOrLdapLoginId: this.email,
        password: this.password,
      }),
    });
    if (!response.ok) {
      throw new Error(
        `n8n login failed (HTTP ${response.status}). Check the n8n login email and password in preferences.`,
      );
    }
    const setCookies = response.headers.getSetCookie?.() ?? [];
    const authCookie = setCookies
      .map((entry) => entry.split(";")[0])
      .find((entry) => entry.startsWith("n8n-auth="));
    if (!authCookie) {
      throw new Error("n8n login succeeded but returned no auth cookie.");
    }
    this.cookie = authCookie;
    this.cookieLoaded = true;
    // Persisted so hot reloads and other call sites reuse the session
    // instead of re-logging in, which n8n rate-limits (HTTP 429).
    await LocalStorage.setItem(this.authCookieKey, authCookie);
  }

  private async restGet<T>(path: string): Promise<T> {
    let cookie = await this.getCookie();
    if (!cookie) {
      await this.login();
      cookie = this.cookie;
    }
    const browserId = await this.getBrowserId();

    const send = (authCookie: string | null) =>
      this.fetchImpl(`${this.baseUrl}${path}`, {
        headers: {
          Accept: "application/json",
          "browser-id": browserId,
          Cookie: authCookie ?? "",
        },
      });

    let response = await send(cookie);
    if (response.status === 401) {
      await this.clearCookie();
      await this.login();
      response = await send(this.cookie);
    }
    if (!response.ok) {
      throw new Error(
        `n8n internal API error (HTTP ${response.status}) on ${path}`,
      );
    }
    return (await response.json()) as T;
  }

  /** Maps workflow id -> its folder, for every workflow that lives inside a folder. */
  async fetchWorkflowFolderMap(): Promise<Map<string, WorkflowFolderRef>> {
    const map = new Map<string, WorkflowFolderRef>();
    let skip = 0;
    for (;;) {
      const page = await this.restGet<InternalWorkflowsResponse>(
        `/rest/workflows?includeFolders=false&skip=${skip}&take=${PAGE_SIZE}&sortBy=updatedAt:desc`,
      );
      for (const workflow of page.data) {
        if (workflow.parentFolder) {
          map.set(String(workflow.id), {
            folderId: String(workflow.parentFolder.id),
            folderName: String(workflow.parentFolder.name),
          });
        }
      }
      skip += page.data.length;
      if (page.data.length < PAGE_SIZE || skip >= page.count) break;
    }
    return map;
  }

  /** Direct children of a folder. Pass parentFolderId "0" for the project root. */
  async fetchFolderChildren(
    projectId: string,
    parentFolderId: string,
  ): Promise<FolderChildren> {
    const folders: FolderChild[] = [];
    const workflowIds: string[] = [];
    let skip = 0;
    for (;;) {
      const filter = JSON.stringify({ parentFolderId, projectId });
      const page = await this.restGet<{
        count: number;
        data: Array<{
          resource: string;
          id: string;
          name?: string;
          parentFolderId?: string | null;
          workflowCount?: number;
          subFolderCount?: number;
        }>;
      }>(
        `/rest/workflows?includeFolders=true&filter=${encodeURIComponent(filter)}` +
          `&skip=${skip}&take=100&sortBy=updatedAt:desc`,
      );
      for (const item of page.data) {
        if (item.resource === "folder") {
          folders.push({
            id: String(item.id),
            name: String(item.name ?? ""),
            parentFolderId: item.parentFolderId ?? null,
            workflowCount: Number(item.workflowCount ?? 0),
            subFolderCount: Number(item.subFolderCount ?? 0),
          });
        } else {
          workflowIds.push(String(item.id));
        }
      }
      skip += page.data.length;
      if (page.data.length === 0 || skip >= page.count) break;
    }
    return { folders, workflowIds };
  }
}
