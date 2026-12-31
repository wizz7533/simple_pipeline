import type { Page } from "playwright-core";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  test,
  vi,
} from "vitest";
import { addContact, getContacts, removeContact } from "@/services/contacts";
import { startApp } from "./browser";

// Critères du lot 1 qui demandent un vrai navigateur (voir plan/plan-lot-1.md).
vi.setConfig({ testTimeout: 20_000 });

let app: Awaited<ReturnType<typeof startApp>> | undefined;
let page: Page;

beforeAll(async () => {
  app = await startApp();
});

afterAll(async () => {
  await app?.stop();
});

beforeEach(async () => {
  for (const { id } of await getContacts()) await removeContact(id);
  page = await app!.newPage();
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
  await page.goto(`${app!.url}/contacts`);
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
    await page.goto(`${app!.url}/contacts`);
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
  await page.goto(`${app!.url}/contacts`);
  await button("Supprimer le contact").click();
  await button("Annuler").click();
  await page.getByRole("alertdialog").waitFor({ state: "hidden" });

  await page.reload();
  await names().getByText("Camille Exemple").waitFor();
});

test("confirmer supprime le contact, même après rechargement", async () => {
  await addContact({ name: "Camille Exemple", company: "" });
  await page.goto(`${app!.url}/contacts`);
  await button("Supprimer le contact").click();
  await button("Supprimer").click();
  await page.getByText("Ajoute ton premier contact").waitFor();

  await page.reload();
  await page.getByText("Ajoute ton premier contact").waitFor();
  expect(await names().count()).toBe(0);
});
