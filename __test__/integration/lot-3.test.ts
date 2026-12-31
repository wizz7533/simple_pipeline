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
import { getContacts, removeContact } from "@/services/contacts";
import { STAGES } from "@/services/stages";
import { startApp } from "./browser";
import { add } from "./steps";

// Critères du lot 3, dans un vrai navigateur (voir plan/plan-lot-3.md).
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

const button = (name: string) =>
  page.getByRole("button", { name, exact: true });
const shown = (label: string) =>
  page.getByRole("article").getByText(label, { exact: true });
const column = (name: string) =>
  page.getByRole("region", { name, exact: true }).getByRole("article");

test("un contact ajouté est à « À contacter »", async () => {
  await page.goto(`${app!.url}/contacts`);
  await button("Nouveau contact").click();
  await page.getByLabel("Nom", { exact: true }).fill("Camille Exemple");
  await button("Ajouter").click();
  await shown("À contacter").waitFor();
});

test("« Étape suivante » mène jusqu'à « Signé », où le bouton disparaît", async () => {
  const id = await add("Camille Exemple");
  await page.goto(`${app!.url}/pipeline`);
  await column("À contacter").waitFor();
  for (const label of ["Contacté", "Rendez-vous", "Proposition", "Signé"]) {
    await button("Étape suivante").click();
    await column(label).waitFor();
  }
  expect(await button("Étape suivante").count()).toBe(0);

  await page.goto(`${app!.url}/contacts/${id}`);
  await button("Supprimer le contact").waitFor();
  expect(await button("Marquer perdu").count()).toBe(0);
});

test.each(STAGES.slice(0, -1).map(({ label }, index) => ({ label, index })))(
  "à l'étape $label, un contact perdu n'avance plus, puis revient à son étape",
  async ({ label, index }) => {
    const id = await add("Camille Exemple", index);
    await page.goto(`${app!.url}/contacts/${id}`);
    await button("Marquer perdu").click();
    await page.getByText("Camille Exemple : Perdu").waitFor();

    await page.goto(`${app!.url}/pipeline`);
    await column("Perdu").waitFor();
    expect(await button("Étape suivante").count()).toBe(0);

    await page.goto(`${app!.url}/contacts/${id}`);
    await button("Rouvrir").click();
    await page.getByText("contact rouvert").waitFor();
    await page.goto(`${app!.url}/pipeline`);
    await column(label).waitFor();
    expect(await button("Étape suivante").count()).toBe(1);
  },
);
