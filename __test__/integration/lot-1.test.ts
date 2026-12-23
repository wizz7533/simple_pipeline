import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Browser, chromium, type Page } from "playwright-core";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  test,
  vi,
} from "vitest";
import { getDatabase } from "@/data/client";
import { addContact, getContacts, removeContact } from "@/services/contacts";
import { startServer } from "./server";

// Critères du lot 1 qui demandent un vrai navigateur (voir plan/plan-lot-1.md).
vi.setConfig({ testTimeout: 20_000 });

let dir: string;
let server: Awaited<ReturnType<typeof startServer>> | undefined;
let browser: Browser | undefined;
let page: Page;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "simple-pipeline-"));
  vi.stubEnv("DATABASE_URL", `file:${join(dir, "test.db")}`);
  server = await startServer({ DATABASE_URL: process.env.DATABASE_URL! });
  // Le Chrome installé sur la machine : playwright-core n'en télécharge pas.
  browser = await chromium.launch({ channel: "chrome" });
});

afterAll(async () => {
  await browser?.close();
  await server?.stop();
  getDatabase().close();
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

beforeEach(async () => {
  for (const { id } of await getContacts()) await removeContact(id);
  page = await browser!.newPage();
  page.setDefaultTimeout(5_000);
});

afterEach(async () => {
  await page.close();
});

const names = () => page.getByRole("article").getByRole("heading");
const button = (name: string) =>
  page.getByRole("button", { name, exact: true });

async function submit(name: string) {
  await page.getByLabel("Nom", { exact: true }).fill(name);
  await button("Ajouter le contact").click();
}

test("deux contacts saisis s'affichent, le dernier en tête", async () => {
  await page.goto(server!.url);
  await submit("Camille Exemple");
  await names().getByText("Camille Exemple").waitFor();
  await submit("Sacha Exemple");
  await names().getByText("Sacha Exemple").waitFor();

  expect(await names().allTextContents()).toEqual([
    "Sacha Exemple",
    "Camille Exemple",
  ]);
});

test.each(["", "   "])(
  "un nom vide (%j) affiche l'erreur sous le champ et n'ajoute rien",
  async (name) => {
    await page.goto(server!.url);
    await submit(name);

    const error = page.getByText("Le nom est obligatoire.");
    await error.waitFor();
    const field = page.getByLabel("Nom", { exact: true });
    // Le message est rattaché au champ, et affiché dessous.
    expect(await field.getAttribute("aria-describedby")).toBe(
      await error.getAttribute("id"),
    );
    const above = (await field.boundingBox())!;
    const below = (await error.boundingBox())!;
    expect(below.y).toBeGreaterThanOrEqual(above.y + above.height);

    expect(await getContacts()).toEqual([]);
  },
);

test("annuler la suppression garde le contact", async () => {
  await addContact({ name: "Camille Exemple", company: "" });
  await page.goto(server!.url);
  await button("Supprimer le contact").click();
  await button("Annuler").click();
  await page.getByRole("alertdialog").waitFor({ state: "hidden" });

  await page.reload();
  await names().getByText("Camille Exemple").waitFor();
});

test("confirmer supprime le contact, même après rechargement", async () => {
  await addContact({ name: "Camille Exemple", company: "" });
  await page.goto(server!.url);
  await button("Supprimer le contact").click();
  await button("Supprimer").click();
  await page.getByText("Ajoute ton premier contact").waitFor();

  await page.reload();
  await page.getByText("Ajoute ton premier contact").waitFor();
  expect(await names().count()).toBe(0);
});
