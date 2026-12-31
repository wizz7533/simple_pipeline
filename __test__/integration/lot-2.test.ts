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
  removeContact,
  updateContact,
} from "@/services/contacts";
import { startApp } from "./browser";

// Critères du lot 2, dans un vrai navigateur (voir plan/plan-lot-2.md).
vi.setConfig({ testTimeout: 20_000 });

const EMAIL = "camille@example.com";
const PHONE = "01 99 00 12 34";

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
  await addContact({ name: "Camille", company: "Atelier" });
  [{ id }] = await getContacts();
  page = await app!.newPage();
});

afterEach(async () => {
  await page.close();
});

// Next.js garde l'accueil, caché, avec ses propres champs « Nom » et « Entreprise ».
const field = (label: string) =>
  page.getByLabel(label).filter({ visible: true });
const button = (name: string) =>
  page.getByRole("button", { name, exact: true });
const link = (name: string) => page.getByRole("link", { name, exact: true });
const card = (name: string) =>
  page
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { name, exact: true }) });

async function openCard() {
  await link("Ouvrir la fiche").click();
  await page.getByRole("heading", { name: "Fiche du contact" }).waitFor();
}

/** Enregistre un email et un téléphone sans passer par l'écran. */
async function fillCoordinates() {
  const { version } = (await getContact(String(id)))!;
  const result = await updateContact(id, version, {
    name: "Camille",
    company: "Atelier",
    email: EMAIL,
    phone: PHONE,
  });
  expect(result).toEqual({ ok: true });
}

test("depuis la liste, la fiche complétée met la carte à jour", async () => {
  await page.goto(`${app!.url}/contacts`);
  expect(await card("Camille").textContent()).not.toContain("Email");
  await openCard();
  await field("Nom").fill("Camille Exemple");
  await field("Entreprise").fill("Studio Fictif");
  await field("Email").fill(EMAIL);
  await field("Téléphone").fill(PHONE);
  await button("Enregistrer").click();

  const updated = card("Camille Exemple");
  await updated.getByText(EMAIL).waitFor();
  await updated.getByText(PHONE).waitFor();
  await updated.getByText("Studio Fictif").waitFor();
  expect(await page.getByRole("article").count()).toBe(1);
});

test("un email mal formé affiche l'erreur sous le champ et ne change pas la carte", async () => {
  await fillCoordinates();
  await page.goto(`${app!.url}/contacts/${id}`);
  await field("Nom").fill("Autre");
  await field("Email").fill("camille@example..com");
  await button("Enregistrer").click();

  const error = page.getByText("L'email n'est pas valide.");
  await error.waitFor();
  // Le message est rattaché au champ, et affiché dessous.
  expect(await field("Email").getAttribute("aria-describedby")).toBe(
    await error.getAttribute("id"),
  );
  const above = (await field("Email").boundingBox())!;
  const below = (await error.boundingBox())!;
  expect(below.y).toBeGreaterThanOrEqual(above.y + above.height);
  expect(await field("Email").inputValue()).toBe("camille@example..com");

  await page.goto(`${app!.url}/contacts`);
  await card("Camille").getByText(EMAIL).waitFor();
});

test("vider le téléphone le retire de la carte", async () => {
  await fillCoordinates();
  await page.goto(`${app!.url}/contacts`);
  await card("Camille").getByText(PHONE).waitFor();
  await openCard();
  await field("Téléphone").fill("");
  await button("Enregistrer").click();

  await page.waitForURL(`${app!.url}/contacts`);
  await card("Camille").getByText(EMAIL).waitFor();
  await card("Camille").getByText("Téléphone").waitFor({ state: "detached" });
});

test("depuis une fiche inexistante, on peut créer un contact ou revenir à l'accueil", async () => {
  const missing = page.getByRole("heading", {
    name: "Ce contact n'existe pas",
  });
  await page.goto(`${app!.url}/contacts/999999`);
  await missing.waitFor();
  await link("Revenir à l'accueil").click();
  await page.waitForURL(`${app!.url}/`);
  await page.getByText("Tu es à jour").waitFor();

  await page.goto(`${app!.url}/contacts/999999`);
  await missing.waitFor();
  await link("Créer le contact").click();
  await page.waitForURL(`${app!.url}/contacts#new-name`);
  await page.locator("#new-name:focus").waitFor();
  await page.keyboard.type("Sacha Exemple");
  await button("Ajouter le contact").click();
  await card("Sacha Exemple").waitFor();
});
