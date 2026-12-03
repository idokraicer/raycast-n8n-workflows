import { environment } from "@raycast/api";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { isDemoMode } from "../demo/index.js";
import { CatalogManifest } from "./types.js";

// Demo mode gets its own directory so fake data never mixes with a real catalog.
const CATALOG_DIR = join(
  environment.supportPath,
  isDemoMode() ? "demo-catalog" : "catalog",
);

export const catalogPaths = {
  dir: CATALOG_DIR,
  workflows: join(CATALOG_DIR, "workflows.jsonl"),
  folders: join(CATALOG_DIR, "folders.jsonl"),
  manifest: join(CATALOG_DIR, "manifest.json"),
  lock: join(CATALOG_DIR, "sync.lock"),
};

export function ensureCatalogDir(): void {
  mkdirSync(CATALOG_DIR, { recursive: true });
}

export function readManifest(): CatalogManifest | null {
  if (!existsSync(catalogPaths.manifest)) return null;
  try {
    return JSON.parse(
      readFileSync(catalogPaths.manifest, "utf8"),
    ) as CatalogManifest;
  } catch {
    return null;
  }
}

export function writeManifestAtomic(manifest: CatalogManifest): void {
  const tmp = `${catalogPaths.manifest}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(manifest, null, 2)}\n`);
  renameSync(tmp, catalogPaths.manifest);
}
