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
import {
  addContact,
  getContact,
  getContacts,
  loseContact,
  removeContact,
  updateContact,
} from "@/services/contacts";
import { startApp } from "./browser";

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
  await addContact({ name: "Camille Exemple", company: "" });
  [{ id }] = await getContacts();
  page = await app!.newPage();
});

afterEach(async () => {
  await page.close();
});

const button = (name: string) =>
  page.getByRole("button", { name, exact: true });
const card = () => page.getByRole("article");
const field = () => page.getByLabel("Relance (facultatif)");

/** Change l'étape ou la relance sans passer par l'écran. */
async function save(changes: { stage?: string; followUp?: string }) {
  const { version } = (await getContact(String(id)))!;
  expect(
    await updateContact(id, version, {
      name: "Camille Exemple",
      company: "",
      email: "",
      phone: "",
      ...changes,
    }),
  ).toEqual({ ok: true });
}

test("une date future choisie dans la fiche s'affiche sur la carte", async () => {
  await page.goto(`${app!.url}/contacts/${id}`);
  await field().fill("2099-12-28");
  await button("Enregistrer").click();
  await card().getByText("28/12/2099", { exact: true }).waitFor();
});

test("une date passée affiche l'erreur sous le champ et ne change rien", async () => {
  await save({ followUp: "2099-12-28" });
  await page.goto(`${app!.url}/contacts/${id}`);
  await field().fill("2020-01-01");
  await button("Enregistrer").click();

  const error = page.getByText("La date de relance est déjà passée.");
  await error.waitFor();
  expect(await field().getAttribute("aria-describedby")).toBe(
    await error.getAttribute("id"),
  );
  expect(await field().inputValue()).toBe("2020-01-01");

  await page.goto(`${app!.url}/contacts`);
  await card().getByText("28/12/2099", { exact: true }).waitFor();
});

test("effacer la date retire la relance de la carte", async () => {
  await save({ followUp: "2099-12-28" });
  await page.goto(`${app!.url}/contacts/${id}`);
  expect(await field().inputValue()).toBe("2099-12-28");
  await field().fill("");
  await button("Enregistrer").click();

  await page.waitForURL(`${app!.url}/contacts`);
  await card().waitFor();
  await card().getByText("Relance").waitFor({ state: "detached" });
});

test.each<[string, () => Promise<void>]>([
  ["« Signé »", () => save({ stage: "signed" })],
  ["« Perdu »", () => loseContact(id)],
])("la fiche d'un contact %s ne propose pas de relance", async (_, close) => {
  await close();
  await page.goto(`${app!.url}/contacts/${id}`);
  await page
    .getByText("Un contact signé ou perdu n'a pas de relance.")
    .waitFor();
  expect(await field().count()).toBe(0);
});

test.each([
  ["« Marquer perdu »", "Marquer perdu", "Perdu"],
  ["arriver à « Signé »", "Étape suivante", "Signé"],
])("%s efface la relance de la carte", async (_, action, label) => {
  await save({ stage: "proposal", followUp: "2099-12-28" });
  await page.goto(`${app!.url}/contacts`);
  await card().getByText("28/12/2099", { exact: true }).waitFor();
  await button(action).click();
  await card().getByText(label, { exact: true }).waitFor();
  expect(await card().getByText("Relance").count()).toBe(0);
});
