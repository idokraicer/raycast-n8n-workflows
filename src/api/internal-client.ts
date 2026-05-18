import { LocalStorage } from "@raycast/api";

const BROWSER_ID_STORAGE_KEY = "n8n-internal-browser-id";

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

const PAGE_SIZE = 100;

export class N8nInternalClient {
  private cookie: string | null = null;
  private browserId: string | null = null;

  constructor(
    private readonly baseUrl: string,
    private readonly email: string,
    private readonly password: string,
  ) {}

  private async getBrowserId(): Promise<string> {
    if (this.browserId) return this.browserId;
    let id = await LocalStorage.getItem<string>(BROWSER_ID_STORAGE_KEY);
    if (!id) {
      id = crypto.randomUUID();
      await LocalStorage.setItem(BROWSER_ID_STORAGE_KEY, id);
    }
    this.browserId = id;
    return id;
  }

  private async login(): Promise<void> {
    const browserId = await this.getBrowserId();
    const response = await fetch(`${this.baseUrl}/rest/login`, {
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
  }

  private async restGet<T>(path: string): Promise<T> {
    if (!this.cookie) await this.login();
    const browserId = await this.getBrowserId();

    const send = () =>
      fetch(`${this.baseUrl}${path}`, {
        headers: {
          Accept: "application/json",
          "browser-id": browserId,
          Cookie: this.cookie ?? "",
        },
      });

    let response = await send();
    if (response.status === 401) {
      await this.login();
      response = await send();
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
}
