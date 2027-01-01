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
import { getContact, getContacts, removeContact } from "@/services/contacts";
import { startApp } from "./browser";
import { add, moveTo } from "./steps";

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
  await button("Nouveau contact").click();
  await breakDatabase();
  try {
    await page.getByLabel("Nom", { exact: true }).fill("Sacha Exemple");
    await button("Ajouter").click();
    await errorPage().waitFor();
  } finally {
    await repairDatabase();
  }
  await button("Réessayer").click();
  await card().waitFor();
  expect(await getContacts()).toHaveLength(1);
});

const company = () => page.getByLabel("Entreprise", { exact: true });

test("base en panne dans la fiche : la saisie reste, puis en ressortir suffit", async () => {
  await page.goto(`${app!.url}/contacts/${id}`);
  await company().fill("Atelier");
  await breakDatabase();
  try {
    await company().press("Tab");
    await page.getByText("Le changement n'a pas été enregistré.").waitFor();
  } finally {
    await repairDatabase();
  }
  expect(await company().inputValue()).toBe("Atelier");
  await company().press("Tab");
  await page.getByText("modification enregistrée").waitFor();
  expect(await getContact(String(id))).toMatchObject({ company: "Atelier" });
});

test("base en panne à l'ouverture du panneau : un message, puis « Réessayer » suffit", async () => {
  await page.goto(`${app!.url}/contacts`);
  await card().waitFor();
  await breakDatabase();
  try {
    await page.getByRole("link", { name: "Camille Exemple" }).click();
    await page
      .getByRole("dialog", { name: "Une erreur est survenue" })
      .waitFor();
  } finally {
    await repairDatabase();
  }
  await button("Réessayer").click();
  await page.getByRole("dialog", { name: "Camille Exemple" }).waitFor();
});

test("une fiche périmée n'écrase pas l'étape changée ailleurs", async () => {
  await page.goto(`${app!.url}/contacts/${id}`);
  await company().fill("Atelier");
  await moveTo(id, "contacted");

  await company().press("Tab");
  await page.getByText("Ce contact a été modifié entre-temps").waitFor();
  expect(await company().inputValue()).toBe("Atelier");
  expect(await getContact(String(id))).toMatchObject({
    stage: "contacted",
    company: null,
  });

  // La fiche montre maintenant l'étape réelle : ressortir du champ suffit.
  await page
    .getByRole("button", { name: "Contacté", exact: true, pressed: true })
    .waitFor();
  await company().press("Tab");
  await page.getByText("modification enregistrée").waitFor();
  expect(await getContact(String(id))).toMatchObject({
    stage: "contacted",
    company: "Atelier",
  });
});

test("deux champs remplis à la suite s'enregistrent tous les deux", async () => {
  await page.goto(`${app!.url}/contacts/${id}`);
  await company().fill("Atelier");
  await company().press("Tab");
  await page.keyboard.type("camille@example.com");
  await page.keyboard.press("Tab");
  await page.keyboard.type("0199001234");
  await page.keyboard.press("Enter");
  await vi.waitFor(async () =>
    expect(await getContact(String(id))).toMatchObject({
      company: "Atelier",
      email: "camille@example.com",
      phone: "0199001234",
    }),
  );
  expect(await page.getByText("modifié entre-temps").count()).toBe(0);
});

test("une étape inconnue en base s'affiche et se corrige dans la fiche", async () => {
  await getDatabase().execute("update contacts set stage = 'ancienne'");
  await page.goto(`${app!.url}/contacts`);
  await page.getByText("Étape inconnue", { exact: true }).waitFor();

  await page.getByRole("link", { name: "Camille Exemple" }).click();
  await button("Rendez-vous").click();
  await page.getByText("Camille Exemple : Rendez-vous").waitFor();
  expect(await getContact(String(id))).toMatchObject({ stage: "meeting" });
});

test("une entreprise et un téléphone trop longs affichent leur erreur, à l'ajout et dans la fiche", async () => {
  const company = "L'entreprise est trop longue : 200 caractères au plus.";
  const phone = "Le téléphone est trop long : 30 caractères au plus.";

  await page.goto(`${app!.url}/contacts`);
  await button("Nouveau contact").click();
  await page.getByLabel("Nom", { exact: true }).fill("Sacha Exemple");
  await page.getByLabel("Entreprise (facultatif)").fill("e".repeat(201));
  await page.getByLabel("Téléphone (facultatif)").fill("0".repeat(31));
  await button("Ajouter").click();
  await page.getByText(company).waitFor();
  await page.getByText(phone).waitFor();
  expect(await getContacts()).toHaveLength(1);

  await page.goto(`${app!.url}/contacts/${id}`);
  const field = page.getByLabel("Téléphone", { exact: true });
  await field.fill("0".repeat(31));
  await field.press("Enter");
  await page.getByText(phone).waitFor();
  expect(await getContact(String(id))).toMatchObject({ phone: null });
});
