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
import { todayInParis } from "@/services/follow-ups";
import { startApp } from "./browser";
import { add, moveTo, save } from "./steps";

// Critères du lot 6, dans un vrai navigateur (voir plan/plan-lot-6.md).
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

const navLink = (name: string) =>
  page.getByRole("navigation").getByRole("link", { name, exact: true });
const button = (name: string) =>
  page.getByRole("button", { name, exact: true });
const region = (name: string) =>
  page.getByRole("region", { name, exact: true });
const card = (column: string, name: string) =>
  region(column).getByRole("heading", { name, exact: true });

test("la barre mène aux trois écrans et marque celui qui est ouvert", async () => {
  await page.goto(app!.url);
  for (const [link, path, title] of [
    ["Pipeline", "/pipeline", "Pipeline"],
    ["Contacts", "/contacts", "Contacts"],
    ["Aujourd'hui", "/", "Tu es à jour"],
  ]) {
    await navLink(link).click();
    await page.waitForURL(`${app!.url}${path}`);
    await page.getByRole("heading", { level: 1, name: title }).waitFor();
    expect(
      await page
        .getByRole("navigation")
        .locator("a[aria-current=page]:visible")
        .allTextContents(),
    ).toEqual([link]);
  }
});

test("Aujourd'hui ne montre que les relances dues", async () => {
  await add("Sans relance");
  const id = await add("Camille Exemple");
  await save(id, { followUp: todayInParis() });

  await page.goto(app!.url);
  await button("C'est fait").waitFor();
  expect(
    await page.getByRole("article").getByRole("heading").allTextContents(),
  ).toEqual(["Camille Exemple"]);

  await page.getByRole("link", { name: "Camille Exemple" }).click();
  await page.waitForURL(`${app!.url}/contacts/${id}`);
});

test("un contact ajouté dans Contacts apparaît en tête de liste", async () => {
  await add("Sacha Exemple");
  await page.goto(`${app!.url}/contacts`);
  await button("Nouveau contact").click();
  await page.getByLabel("Nom", { exact: true }).fill("Camille Exemple");
  await button("Ajouter").click();
  await card("Tous les contacts", "Camille Exemple").waitFor();
  expect(
    await page.getByRole("article").getByRole("heading").allTextContents(),
  ).toEqual(["Camille Exemple", "Sacha Exemple"]);
});

test("Pipeline range chaque contact dans sa colonne, avec le bon nombre", async () => {
  await add("Alix");
  await add("Sacha");
  await add("Morgan", 2);
  await add("Zoé", 4);
  await moveTo(await add("Camille", 1), "lost");

  await page.goto(`${app!.url}/pipeline`);
  for (const [column, count, names] of [
    ["À contacter", "2 contacts", ["Sacha", "Alix"]],
    ["Contacté", "Aucun contact", []],
    ["Rendez-vous", "1 contact", ["Morgan"]],
    ["Proposition", "Aucun contact", []],
    ["Signé", "1 contact", ["Zoé"]],
    ["Perdu", "1 contact", ["Camille"]],
  ] as const) {
    await region(column).getByText(count, { exact: true }).waitFor();
    expect(
      await region(column)
        .getByRole("article")
        .getByRole("heading")
        .allTextContents(),
    ).toEqual(names);
  }
  expect(
    await region("Signé").getByRole("button").count(),
  ).toBe(0);
});

test("« Étape suivante » change le contact de colonne, et Contacts suit", async () => {
  await add("Camille Exemple");
  await page.goto(`${app!.url}/contacts`);
  await navLink("Pipeline").click();
  await card("À contacter", "Camille Exemple").waitFor();
  await button("Étape suivante").click();
  await card("Contacté", "Camille Exemple").waitFor();
  expect(await card("À contacter", "Camille Exemple").count()).toBe(0);

  // Contacts, déjà visité, ne doit pas montrer l'ancienne étape.
  await navLink("Contacts").click();
  await region("Tous les contacts")
    .getByText("Contacté", { exact: true })
    .waitFor();
});

test("un contact perdu, rouvert dans Pipeline, revient dans sa colonne", async () => {
  await moveTo(await add("Camille Exemple", 3), "lost");
  await page.goto(`${app!.url}/pipeline`);
  await card("Perdu", "Camille Exemple").waitFor();
  await button("Rouvrir").click();
  await card("Proposition", "Camille Exemple").waitFor();
  expect(await region("Perdu").count()).toBe(0);
});
