import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { getDatabase } from "@/data/client";
import { getStatus } from "@/services/status";

let dir: string;
let file: string;

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "simple-pipeline-"));
  file = join(dir, "data", "test.db");
  vi.stubEnv("DATABASE_URL", `file:${file}`);
});

afterAll(() => {
  getDatabase().close();
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

test("le service lit la base désignée par DATABASE_URL", async () => {
  expect(existsSync(file)).toBe(false);
  expect(await getStatus()).toEqual({
    sqliteVersion: expect.stringMatching(/^3\.\d+/),
  });
  expect(existsSync(file)).toBe(true);
});
