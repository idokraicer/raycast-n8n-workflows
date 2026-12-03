/**
 * A `fetch` stand-in that answers the n8n endpoints this extension calls
 * (public `/api/v1/*` and internal `/rest/*`) from the demo fixtures, so the
 * normal client, sync and search code run unchanged with no network access.
 *
 * Kept free of `@raycast/api` so vitest can import it.
 */
import {
  buildDemoExecutions,
  buildDemoFolders,
  buildDemoWorkflows,
  buildExecutionData,
  DemoExecution,
  DemoWorkflowMeta,
} from "./fixtures.js";

function json(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    ...init,
    headers: { "Content-Type": "application/json", ...init.headers },
  });
}

function notFound(path: string): Response {
  return json(
    { message: `Demo mode has no fixture for ${path}` },
    { status: 404 },
  );
}

function page<T>(items: T[], params: URLSearchParams) {
  const offset = Number(params.get("cursor") ?? 0) || 0;
  const limit = Number(params.get("limit") ?? 100) || 100;
  const slice = items.slice(offset, offset + limit);
  const next = offset + limit < items.length ? String(offset + limit) : null;
  return { data: slice, nextCursor: next };
}

function folderNameOf(id: string | null, workflows: DemoWorkflowMeta[]) {
  if (!id) return null;
  const folder = buildDemoFolders(workflows).find((f) => f.id === id);
  return folder ? { id: folder.id, name: String(folder.name ?? "") } : null;
}

function handleRest(url: URL, workflows: DemoWorkflowMeta[]): Response {
  if (url.pathname === "/rest/login") {
    return json(
      { data: { email: "demo@example.com" } },
      { headers: { "Set-Cookie": "n8n-auth=demo-session; Path=/; HttpOnly" } },
    );
  }
  if (url.pathname !== "/rest/workflows") return notFound(url.pathname);

  const skip = Number(url.searchParams.get("skip") ?? 0) || 0;
  const take = Number(url.searchParams.get("take") ?? 100) || 100;

  if (url.searchParams.get("includeFolders") !== "true") {
    const all = workflows.map((meta) => ({
      id: meta.workflow.id,
      parentFolder: folderNameOf(meta.folderId, workflows),
    }));
    return json({ count: all.length, data: all.slice(skip, skip + take) });
  }

  let filter: { parentFolderId?: string; projectId?: string } = {};
  try {
    filter = JSON.parse(url.searchParams.get("filter") ?? "{}");
  } catch {
    // Treat an unparsable filter as "project root of every project".
  }
  const parent =
    !filter.parentFolderId || filter.parentFolderId === "0"
      ? null
      : filter.parentFolderId;
  const inProject = (projectId: string | undefined | null) =>
    !filter.projectId || projectId === filter.projectId;

  const folders = buildDemoFolders(workflows)
    .filter((f) => f.parentFolderId === parent && inProject(f.homeProject?.id))
    .map((f) => ({ resource: "folder", ...f }));
  const items = workflows
    .filter(
      (meta) =>
        meta.folderId === parent &&
        inProject(meta.workflow.shared?.[0]?.projectId),
    )
    .map((meta) => ({ resource: "workflow", id: meta.workflow.id }));
  const all = [...folders, ...items];
  return json({ count: all.length, data: all.slice(skip, skip + take) });
}

function handlePublic(
  url: URL,
  workflows: DemoWorkflowMeta[],
  executions: DemoExecution[],
): Response {
  const path = url.pathname.replace(/^\/api\/v1/, "");

  if (path === "/workflows") {
    return json(
      page(
        workflows.map((meta) => meta.workflow),
        url.searchParams,
      ),
    );
  }

  const folders = path.match(/^\/projects\/([^/]+)\/folders$/);
  if (folders) {
    const projectId = decodeURIComponent(folders[1]);
    const data = buildDemoFolders(workflows).filter(
      (f) => f.homeProject?.id === projectId,
    );
    return json({ count: data.length, data });
  }

  if (path === "/executions") {
    const workflowId = url.searchParams.get("workflowId");
    const status = url.searchParams.get("status");
    const matching = executions
      .filter((e) => !workflowId || e.workflowId === workflowId)
      .filter((e) => !status || e.status === status)
      .map(({ payload, triggerName, ...execution }) => {
        void payload;
        void triggerName;
        return execution;
      });
    return json(page(matching, url.searchParams));
  }

  const single = path.match(/^\/executions\/([^/]+)$/);
  if (single) {
    const execution = executions.find(
      (e) => e.id === decodeURIComponent(single[1]),
    );
    if (!execution) return notFound(path);
    const { payload, triggerName, ...meta } = execution;
    void payload;
    void triggerName;
    return json({ ...meta, data: buildExecutionData(execution) });
  }

  return notFound(path);
}

/**
 * Returns a fetch implementation backed by the demo fixtures. Timestamps are
 * computed relative to `now()` on every call so "updated 10 minutes ago"
 * stays true whenever a screenshot is taken.
 */
export function createDemoFetch(now: () => number = Date.now): typeof fetch {
  return async (input) => {
    const raw =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;
    const url = new URL(raw);
    const at = now();
    const workflows = buildDemoWorkflows(at);
    if (url.pathname.startsWith("/rest/")) return handleRest(url, workflows);
    if (url.pathname.startsWith("/api/v1/")) {
      return handlePublic(url, workflows, buildDemoExecutions(at));
    }
    return notFound(url.pathname);
  };
}
