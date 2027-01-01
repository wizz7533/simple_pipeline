import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { startServer } from "./server";
import { signedIn } from "./session";

let dir: string;
let file: string;
let server: Awaited<ReturnType<typeof startServer>> | undefined;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "simple-pipeline-"));
  file = join(dir, "data", "test.db");
  server = await startServer({ DATABASE_URL: `file:${file}` });
});

afterAll(async () => {
  await server?.stop();
  rmSync(dir, { recursive: true, force: true });
});

const get = (path: string) => 
  fetch(`${server!.url}${path}`, signedIn());

// En premier : les autres routes qui lisent la base créeraient le fichier.
test("/exemple interroge la base à la requête", async () => {
  expect(existsSync(file)).toBe(false);
  const response = await get("/exemple");
  expect(response.status).toBe(200);
  expect(await response.text()).toMatch(/SQLite 3\.\d+/);
  expect(existsSync(file)).toBe(true);
});

test.each([
  ["/", "Tu es à jour"],
  ["/contacts", "Contacts"],
  ["/pipeline", "Pipeline"],
])("%s affiche son titre", async (path, title) => {
  const response = await get(path);
  expect(response.status).toBe(200);
  expect(await response.text()).toMatch(
    new RegExp(`<h1[^>]*>${title}</h1>`),
  );
});

test("/design-system affiche les versions claire et sombre", async () => {
  const response = await get("/design-system");
  expect(response.status).toBe(200);
  const html = await response.text();
  expect(html).toMatch(/<section[^>]*class="light /);
  expect(html).toMatch(/<section[^>]*class="dark /);
  for (const section of html.split(/<section[^>]*class="(?:light|dark) /).slice(1)) {
    expect(section).toContain('data-slot="skeleton"');
  }
});

test("une route inconnue renvoie une 404", async () => {
  expect((await get("/inconnue")).status).toBe(404);
});
