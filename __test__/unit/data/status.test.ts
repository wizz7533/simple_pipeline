import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { openDatabase } from "@/data/client";
import { readSqliteVersion } from "@/data/status";

test("fumée : la base s'ouvre et répond", async () => {
  const dir = mkdtempSync(join(tmpdir(), "simple-pipeline-"));
  const database = openDatabase(`file:${join(dir, "data", "test.db")}`);
  try {
    expect(await readSqliteVersion(database)).toMatch(/^3\.\d+/);
  } finally {
    database.close();
    rmSync(dir, { recursive: true });
  }
});
