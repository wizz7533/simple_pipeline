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
import { add, save } from "./steps";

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
  id = await add("Camille");
  await save(id, { company: "Atelier" });
  page = await app!.newPage();
});

afterEach(async () => {
  await page.close();
});

const field = (label: string) =>
  page.getByLabel(label, { exact: true }).filter({ visible: true });
const button = (name: string) =>
  page.getByRole("button", { name, exact: true });
const link = (name: string) => page.getByRole("link", { name, exact: true });
const card = (name: string) =>
  page
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { name, exact: true }) });

async function openCard() {
  await link("Camille").click();
  await page.getByRole("dialog", { name: "Camille" }).waitFor();
}

/** Remplit un champ et en sort : il s'enregistre. */
async function fill(label: string, value: string) {
  await field(label).fill(value);
  await field(label).press("Tab");
}

const fillCoordinates = () => save(id, { email: EMAIL, phone: PHONE });

test("depuis la liste, la fiche complétée met la carte à jour", async () => {
  await page.goto(`${app!.url}/contacts`);
  expect(await card("Camille").textContent()).not.toContain("@");
  await openCard();
  await fill("Nom", "Camille Exemple");
  await fill("Entreprise", "Studio Fictif");
  await fill("Email", EMAIL);
  await fill("Téléphone", PHONE);
  await button("Fermer").click();

  const updated = card("Camille Exemple");
  await updated.getByText(EMAIL).waitFor();
  await updated.getByText(PHONE).waitFor();
  await updated.getByText("Studio Fictif").waitFor();
  expect(await page.getByRole("article").count()).toBe(1);
});

test("un email mal formé affiche l'erreur sous le champ et ne change pas la carte", async () => {
  await fillCoordinates();
  await page.goto(`${app!.url}/contacts/${id}`);
  await fill("Email", "camille@example..com");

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
  await fill("Téléphone", "");
  await button("Fermer").click();

  await page.waitForURL(`${app!.url}/contacts`);
  await card("Camille").getByText(EMAIL).waitFor();
  await card("Camille").getByText(PHONE).waitFor({ state: "detached" });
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
  await button("Créer le contact").click();
  await page.getByRole("dialog", { name: "Nouveau contact" }).waitFor();
  // Le champ « Nom » a déjà le focus.
  await page.keyboard.type("Sacha Exemple");
  await button("Ajouter").click();
  await page.getByText("Sacha Exemple : contact ajouté").waitFor();
  await link("Contacts").click();
  await card("Sacha Exemple").waitFor();
});
