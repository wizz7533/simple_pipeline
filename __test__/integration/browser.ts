import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type BrowserContextOptions, chromium } from "playwright-core";
import { vi } from "vitest";
import { getDatabase } from "@/data/client";
import { startServer } from "./server";

/** L'app et Chrome, sur une base temporaire que le test partage. */
export async function startApp() {
  const dir = mkdtempSync(join(tmpdir(), "simple-pipeline-"));
  vi.stubEnv("DATABASE_URL", `file:${join(dir, "test.db")}`);
  const server = await startServer({ DATABASE_URL: process.env.DATABASE_URL! });
  // Le Chrome installé sur la machine : playwright-core n'en télécharge pas.
  const browser = await chromium.launch({ channel: "chrome" });

  return {
    url: server.url,
    async newPage(options?: BrowserContextOptions) {
      const page = await browser.newPage(options);
      page.setDefaultTimeout(5_000);
      return page;
    },
    async stop() {
      await browser.close();
      await server.stop();
      getDatabase().close();
      vi.unstubAllEnvs();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
