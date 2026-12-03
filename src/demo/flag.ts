import { existsSync } from "node:fs";
import { join } from "node:path";

/** Name of the flag file in the extension's support directory. */
export const DEMO_FLAG_FILE = "demo-mode";

/**
 * Demo mode needs both a development build (`ray develop`) and the flag file.
 * A Store install always has `isDevelopment === false`, so it can never
 * enter demo mode even if the file exists.
 *
 * Kept free of `@raycast/api` so vitest can import it.
 */
export function demoModeEnabled(
  env: { isDevelopment: boolean; supportPath: string },
  fileExists: (path: string) => boolean = existsSync,
): boolean {
  if (env.isDevelopment !== true) return false;
  return fileExists(join(env.supportPath, DEMO_FLAG_FILE));
}
