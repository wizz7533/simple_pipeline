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
import { startApp } from "./browser";
import { add, moveTo, save } from "./steps";

// Critères du lot 4, dans un vrai navigateur (voir plan/plan-lot-4.md).
vi.setConfig({ testTimeout: 20_000 });

let app: Awaited<ReturnType<typeof startApp>> | undefined;
let page: Page;
let id: number;

beforeAll(async () => {
  app = await startApp();
});

afterAll(async () => {
  await app?.stop();
});

beforeEach(async () => {
  for (const contact of await getContacts()) await removeContact(contact.id);
  id = await add("Camille Exemple");
  page = await app!.newPage();
});

afterEach(async () => {
  await page.close();
});

const button = (name: string) =>
  page.getByRole("button", { name, exact: true });
const card = () => page.getByRole("article");
const field = () => page.getByLabel("Autre date");
const openList = () => page.goto(`${app!.url}/contacts`);

test("une date future choisie dans la fiche s'affiche sur la carte", async () => {
  await page.goto(`${app!.url}/contacts/${id}`);
  await field().fill("2099-12-28");
  await button("Valider").click();
  await page.getByText("relance le 28/12/2099").waitFor();
  await openList();
  await card().getByText("28/12/2099", { exact: true }).waitFor();
});

test("une date passée affiche l'erreur sous le champ et ne change rien", async () => {
  await save(id, { followUp: "2099-12-28" });
  await page.goto(`${app!.url}/contacts/${id}`);
  await field().fill("2020-01-01");
  await button("Valider").click();

  const error = page.getByText("La date de relance est déjà passée.");
  await error.waitFor();
  expect(await field().getAttribute("aria-describedby")).toBe(
    await error.getAttribute("id"),
  );
  expect(await field().inputValue()).toBe("2020-01-01");

  await openList();
  await card().getByText("28/12/2099", { exact: true }).waitFor();
});

test("« Plus de relance » retire la relance de la carte", async () => {
  await save(id, { followUp: "2099-12-28" });
  await page.goto(`${app!.url}/contacts/${id}`);
  await button("Plus de relance").click();
  await page.getByText("Camille Exemple : plus de relance").waitFor();

  await openList();
  await card().waitFor();
  expect(await card().getByText("28/12/2099").count()).toBe(0);
});

test.each([
  ["« Signé »", "signed"],
  ["« Perdu »", "lost"],
])("la fiche d'un contact %s ne propose pas de relance", async (_, place) => {
  await moveTo(id, place);
  await page.goto(`${app!.url}/contacts/${id}`);
  await page
    .getByText("Un contact signé ou perdu n'a pas de relance.")
    .waitFor();
  expect(await field().count()).toBe(0);
});

test.each([
  ["« Marquer perdu »", "Marquer perdu", "Perdu"],
  ["arriver à « Signé »", "Signé", "Signé"],
])("%s efface la relance de la carte", async (_, action, label) => {
  await moveTo(id, "proposal");
  await save(id, { followUp: "2099-12-28" });
  await page.goto(`${app!.url}/contacts/${id}`);
  await page.getByText("28/12/2099", { exact: true }).waitFor();
  await button(action).click();
  await page.getByText(`Camille Exemple : ${label}`).waitFor();

  await openList();
  await card().getByText(label, { exact: true }).waitFor();
  expect(await card().getByText("28/12/2099").count()).toBe(0);
});
