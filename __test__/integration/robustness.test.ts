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
import { getDatabase } from "@/data/client";
import {
  addContact,
  advanceContact,
  getContact,
  getContacts,
  removeContact,
} from "@/services/contacts";
import { startApp } from "./browser";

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

const breakDatabase = () =>
  getDatabase().execute("alter table contacts rename to en_panne");
const repairDatabase = () =>
  getDatabase().execute("alter table en_panne rename to contacts");
const button = (name: string) =>
  page.getByRole("button", { name, exact: true });
const card = () => page.getByRole("heading", { name: "Camille Exemple" });
const errorPage = () =>
  page.getByRole("heading", { name: "Une erreur est survenue" });

test("base en panne à l'affichage : un message, puis « Réessayer » suffit", async () => {
  await breakDatabase();
  try {
    await page.goto(`${app!.url}/contacts`);
    await errorPage().waitFor();
  } finally {
    await repairDatabase();
  }
  await button("Réessayer").click();
  await card().waitFor();
});

test("base en panne à l'enregistrement : un message, puis « Réessayer » suffit", async () => {
  await page.goto(`${app!.url}/contacts`);
  await card().waitFor();
  await breakDatabase();
  try {
    await page.getByLabel("Nom", { exact: true }).fill("Sacha Exemple");
    await button("Ajouter le contact").click();
    await errorPage().waitFor();
  } finally {
    await repairDatabase();
  }
  await button("Réessayer").click();
  await card().waitFor();
  expect(await getContacts()).toHaveLength(1);
});

test("une fiche périmée n'écrase pas l'étape changée ailleurs", async () => {
  await page.goto(`${app!.url}/contacts/${id}`);
  await page.getByLabel("Entreprise").fill("Atelier");
  await advanceContact(id, "to_contact");

  await button("Enregistrer").click();
  await page.getByText("Ce contact a été modifié entre-temps.").waitFor();
  expect(await page.getByLabel("Entreprise").inputValue()).toBe("Atelier");
  expect(await getContact(String(id))).toMatchObject({
    stage: "contacted",
    company: null,
  });

  await page.reload();
  await page.getByLabel("Entreprise").fill("Atelier");
  await button("Enregistrer").click();
  await card().waitFor();
  expect(await getContact(String(id))).toMatchObject({
    stage: "contacted",
    company: "Atelier",
  });
});

test("un double clic sur « Enregistrer » n'affiche pas d'erreur", async () => {
  await page.goto(`${app!.url}/contacts/${id}`);
  await page.getByLabel("Entreprise").fill("Atelier");
  await button("Enregistrer").dblclick();
  await card().waitFor();
  expect(await getContact(String(id))).toMatchObject({ company: "Atelier" });
});

test("une étape inconnue en base s'affiche et se corrige dans la fiche", async () => {
  await getDatabase().execute("update contacts set stage = 'ancienne'");
  await page.goto(`${app!.url}/contacts`);
  await page.getByText("Étape inconnue", { exact: true }).waitFor();
  expect(await button("Étape suivante").count()).toBe(0);

  await page.getByRole("link", { name: "Ouvrir la fiche" }).click();
  await button("Enregistrer").click();
  await page.getByText("Choisis une étape.").waitFor();
  await page.getByRole("combobox").click();
  await page.getByRole("option", { name: "Rendez-vous" }).click();
  await button("Enregistrer").click();
  await page.getByRole("paragraph").getByText("Rendez-vous").waitFor();
  expect(await getContact(String(id))).toMatchObject({ stage: "meeting" });
});
