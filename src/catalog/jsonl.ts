import {
  createReadStream,
  existsSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { createInterface } from "node:readline";

export function writeJsonlAtomic<T>(filePath: string, rows: T[]): void {
  const tmp = `${filePath}.tmp`;
  const body = rows.map((row) => JSON.stringify(row)).join("\n");
  writeFileSync(tmp, rows.length > 0 ? `${body}\n` : "");
  renameSync(tmp, filePath);
}

export async function* streamJsonl<T>(filePath: string): AsyncGenerator<T> {
  if (!existsSync(filePath)) return;
  const rl = createInterface({
    input: createReadStream(filePath, "utf8"),
    crlfDelay: Infinity,
  });
  try {
    for await (const line of rl) {
      const trimmed = line.trim();
      if (trimmed) yield JSON.parse(trimmed) as T;
    }
  } finally {
    rl.close();
  }
}
