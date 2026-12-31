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
import { getContact, getContacts, removeContact } from "@/services/contacts";
import { addDays, todayInParis } from "@/services/follow-ups";
import { startApp } from "./browser";
import { add, moveTo, save } from "./steps";

// Critères du lot 9, dans un vrai navigateur (voir plan/plan-lot-9.md).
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
  page = await app!.newPage({ viewport: { width: 1360, height: 860 } });
});

afterEach(async () => {
  await page.close();
});

const NAME = "Camille Exemple";
const button = (name: string) =>
  page.getByRole("button", { name, exact: true });
const panel = (name = NAME) => page.getByRole("dialog", { name, exact: true });
const field = (label: string) =>
  page.getByRole("dialog").getByLabel(label, { exact: true });
const names = () =>
  page.getByRole("article").getByRole("heading").allTextContents();

async function openPanel(path = "/contacts") {
  await page.goto(`${app!.url}${path}`);
  await page.getByRole("link", { name: NAME, exact: true }).click();
  await panel().waitFor();
}

const expectContact = (id: number, expected: object) =>
  vi.waitFor(async () =>
    expect(await getContact(String(id))).toMatchObject(expected),
  );

test.each(["/", "/pipeline", "/contacts"])(
  "depuis %s, la fiche s'ouvre en panneau et se ferme de trois façons",
  async (path) => {
    const id = await add(NAME);
    await save(id, { followUp: todayInParis() });
    await page.goto(`${app!.url}${path}`);
    const title = await page.getByRole("heading", { level: 1 }).textContent();
    for (const close of [
      () => page.keyboard.press("Escape"),
      () => button("Fermer").click(),
      () => page.goBack(),
    ]) {
      await page.getByRole("link", { name: NAME, exact: true }).click();
      await panel().waitFor();
      expect(page.url()).toBe(`${app!.url}/contacts/${id}`);
      // L'écran d'avant est toujours là, derrière.
      expect(
        await page.locator("h1").filter({ visible: true }).textContent(),
      ).toBe(title);

      await close();
      await panel().waitFor({ state: "hidden" });
      await page.waitForURL(`${app!.url}${path}`);
    }
  },
);

test("un lien direct ou un rechargement montre la même fiche en pleine page", async () => {
  await add(NAME);
  await openPanel();
  await page.reload();
  await page.getByRole("heading", { level: 1, name: NAME }).waitFor();
  expect(await page.getByRole("dialog").count()).toBe(0);
  await page.getByLabel("Entreprise", { exact: true }).waitFor();
});

test("quitter un champ l'enregistre, et la liste derrière suit", async () => {
  const id = await add(NAME);
  await openPanel();
  await field("Entreprise").fill("  Studio Fictif ");
  await field("Entreprise").press("Tab");
  await page.getByText("modification enregistrée").waitFor();
  expect(await button("Enregistrer").count()).toBe(0);
  await expectContact(id, { company: "Studio Fictif" });

  await button("Fermer").click();
  await page.getByRole("article").getByText("Studio Fictif").waitFor();
});

test.each<[string, () => Promise<unknown>]>([
  ["Échap", () => page.keyboard.press("Escape")],
  ["« Fermer »", () => button("Fermer").click()],
  ["le bouton retour", () => page.goBack()],
])("fermer avec %s enregistre le champ en cours", async (_, close) => {
  const id = await add(NAME);
  await openPanel();
  await field("Entreprise").fill("Studio Fictif");
  await close();
  await panel().waitFor({ state: "hidden" });
  await page.getByRole("article").getByText("Studio Fictif").waitFor();
  await expectContact(id, { company: "Studio Fictif" });
});

test.each([
  ["Nom", " ", "Le nom est obligatoire."],
  ["Email", "camille@", "L'email n'est pas valide."],
])("%s refusé : l'erreur s'affiche dessous, même en fermant", async (label, value, message) => {
  const id = await add(NAME);
  const before = await getContact(String(id));
  await openPanel();
  await field(label).fill(value);
  await button("Fermer").click();

  const error = page.getByText(message);
  await error.waitFor();
  expect(await field(label).getAttribute("aria-describedby")).toBe(
    await error.getAttribute("id"),
  );
  const above = (await field(label).boundingBox())!;
  const below = (await error.boundingBox())!;
  expect(below.y).toBeGreaterThanOrEqual(above.y + above.height);
  expect(await getContact(String(id))).toEqual(before);

  // L'erreur est vue : fermer à nouveau abandonne la saisie.
  await button("Fermer").click();
  await panel().waitFor({ state: "hidden" });
});

test("l'étape, « perdu » et la relance changent en un clic, puis s'annulent", async () => {
  const id = await add(NAME, 1);
  const followUp = addDays(todayInParis(), 7);
  await openPanel("/pipeline");

  await button("Dans 1 semaine").click();
  await expectContact(id, { followUp });
  await button("Proposition").click();
  await expectContact(id, { stage: "proposal", followUp });
  await button("Marquer perdu").click();
  await expectContact(id, { lost: true, followUp: null });

  await button("Annuler").click();
  await expectContact(id, { stage: "proposal", lost: false, followUp });
  // Le message est dans le panneau, qui reste ouvert.
  await panel().waitFor();
  await button("Marquer perdu").waitFor();
});

test("« Annuler » rend la valeur d'avant dans le champ", async () => {
  const id = await add(NAME);
  await save(id, { phone: "01 99 00 12 34" });
  await openPanel();
  await field("Téléphone").fill("");
  await field("Téléphone").press("Tab");
  await expectContact(id, { phone: null });
  await button("Annuler").click();
  await expectContact(id, { phone: "01 99 00 12 34" });
  await vi.waitFor(async () =>
    expect(await field("Téléphone").inputValue()).toBe("01 99 00 12 34"),
  );
});

test("un contact modifié ailleurs n'est pas écrasé, même par « Annuler »", async () => {
  const id = await add(NAME);
  await openPanel();
  await field("Entreprise").fill("Studio Fictif");
  await field("Entreprise").press("Tab");
  await page.getByText("modification enregistrée").waitFor();
  await save(id, { company: "Atelier Modèle" });
  await button("Annuler").click();
  await page.getByText("modifié entre-temps").waitFor();
  await expectContact(id, { company: "Atelier Modèle" });
});

test.each(["/", "/pipeline", "/contacts"])(
  "depuis %s, « Nouveau contact » saisit tout en une fois",
  async (path) => {
    await page.goto(`${app!.url}${path}`);
    await page
      .getByRole("navigation")
      .getByRole("button", { name: "Nouveau contact" })
      .click();
    await field("Nom").fill(NAME);
    await field("Entreprise (facultatif)").fill("Studio Fictif");
    await field("Email (facultatif)").fill("camille@");
    await field("Téléphone (facultatif)").fill("01 99 00 12 34");
    await button("Dans 3 jours").click();
    await button("Ajouter").click();

    // Une erreur garde le reste de la saisie.
    await page.getByText("L'email n'est pas valide.").waitFor();
    expect(await getContacts()).toEqual([]);
    await field("Email (facultatif)").fill("camille@example.com");
    await button("Ajouter").click();
    await page.getByText(`${NAME} : contact ajouté`).waitFor();
    expect(await getContacts()).toMatchObject([
      {
        name: NAME,
        company: "Studio Fictif",
        email: "camille@example.com",
        phone: "01 99 00 12 34",
        followUp: addDays(todayInParis(), 3),
      },
    ]);
  },
);

test("la recherche réduit la liste aussitôt, sans accents ni majuscules", async () => {
  await save(await add("Zoé Témoin"), { company: "Atelier" });
  await save(await add("Alix"), { email: "alix@example.com" });
  await save(await add("Sacha"), { phone: "01 99 00 12 34" });
  await page.goto(`${app!.url}/contacts`);
  const search = page.getByRole("searchbox", { name: "Rechercher un contact" });
  for (const [query, expected] of [
    ["ZOE temoin", ["Zoé Témoin"]],
    ["atelier", ["Zoé Témoin"]],
    ["ALIX@", ["Alix"]],
    ["0199001234", ["Sacha"]],
    ["", ["Sacha", "Alix", "Zoé Témoin"]],
  ] as const) {
    await search.fill(query);
    expect(await names()).toEqual(expected);
  }
  await search.fill("inconnu");
  await page.getByText("Aucun contact trouvé.").waitFor();
});

test("chaque filtre affiche son nombre et ne montre que ses contacts", async () => {
  await add("Alix");
  await add("Sacha", 2);
  await add("Morgan", 2);
  await moveTo(await add("Zoé", 2), "lost");
  await page.goto(`${app!.url}/contacts`);
  const filters = page.getByRole("group", { name: "Filtrer par étape" });
  await filters.waitFor();
  expect(await filters.getByRole("button").allTextContents()).toEqual([
    "Tous 4",
    "À contacter 1",
    "Contacté 0",
    "Rendez-vous 2",
    "Proposition 0",
    "Signé 0",
    "Perdu 1",
  ]);
  await button("Rendez-vous 2").click();
  expect(await names()).toEqual(["Morgan", "Sacha"]);
  await button("Perdu 1").click();
  expect(await names()).toEqual(["Zoé"]);

  // Le filtre reste après être passé par une fiche.
  await page.getByRole("link", { name: "Zoé" }).click();
  await panel("Zoé").waitFor();
  await button("Fermer").click();
  await panel("Zoé").waitFor({ state: "hidden" });
  expect(await names()).toEqual(["Zoé"]);
});

test("un contact supprimé revient avec toutes ses données", async () => {
  const id = await add(NAME, 3);
  await save(id, {
    company: "Studio Fictif",
    email: "camille@example.com",
    phone: "01 99 00 12 34",
    followUp: "2099-12-28",
  });
  const before = (await getContact(String(id)))!;
  await openPanel("/pipeline");
  await button("Supprimer le contact").click();
  await panel().waitFor({ state: "hidden" });
  await page.waitForURL(`${app!.url}/pipeline`);
  await page.getByRole("article").waitFor({ state: "detached" });
  expect(await getContact(String(id))).toBeNull();

  await button("Annuler").click();
  await page.getByRole("article").getByText("28/12/2099").waitFor();
  expect(await getContact(String(id))).toEqual({
    ...before,
    version: before.version + 1,
  });
});
