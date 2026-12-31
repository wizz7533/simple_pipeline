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
  getContact,
  getContacts,
  removeContact,
} from "@/services/contacts";
import { addDays, addMonth, todayInParis } from "@/services/follow-ups";
import { startApp } from "./browser";

// Critères du lot 8, dans un vrai navigateur (voir plan/plan-lot-8.md).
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

const LATE = "2020-01-02";

/** Écrit en base : le service refuse, à raison, de planifier dans le passé. */
async function add(
  name: string,
  followUp: string | null = null,
  { email = null, phone = null }: { email?: string | null; phone?: string | null } = {},
): Promise<number> {
  await addContact({ name, company: "" });
  const [{ id }] = await getContacts();
  await getDatabase().execute({
    sql: "update contacts set follow_up = ?, email = ?, phone = ? where id = ?",
    args: [followUp, email, phone, id],
  });
  return id;
}

const button = (name: string) =>
  page.getByRole("button", { name, exact: true });
const region = (name: string) =>
  page.getByRole("region", { name, exact: true });
const title = (name: string) =>
  page.getByRole("heading", { level: 1, name, exact: true });
const followUpOf = async (id: number) =>
  (await getContact(String(id)))?.followUp;
const expectFollowUp = (id: number, date: string | null) =>
  vi.waitFor(async () => expect(await followUpOf(id)).toBe(date));

test.each([
  ["Demain", (today: string) => addDays(today, 1)],
  ["Dans 3 jours", (today: string) => addDays(today, 3)],
  ["Dans 1 semaine", (today: string) => addDays(today, 7)],
  ["Dans 1 mois", addMonth],
])("« C'est fait » puis « %s » programme la relance", async (name, expected) => {
  const id = await add("Camille Exemple", LATE);
  await page.goto(app!.url);
  await button("C'est fait").click();
  await button(name).click();
  await title("Tu es à jour").waitFor();
  await expectFollowUp(id, expected(todayInParis()));
});

test("une date au choix est acceptée, une date passée est refusée", async () => {
  const id = await add("Camille Exemple", LATE);
  await page.goto(app!.url);
  await button("C'est fait").click();
  await page.getByLabel("Autre date").fill("2020-01-05");
  await button("Valider").click();
  await page.getByText("Choisis une date après aujourd'hui.").waitFor();
  expect(await followUpOf(id)).toBe(LATE);

  await page.getByLabel("Autre date").fill("2099-12-28");
  await button("Valider").click();
  await title("Tu es à jour").waitFor();
  await expectFollowUp(id, "2099-12-28");
});

test("« Plus de relance » retire la relance", async () => {
  const id = await add("Camille Exemple", LATE);
  await page.goto(app!.url);
  await button("C'est fait").click();
  await button("Plus de relance").click();
  await title("Tu es à jour").waitFor();
  await expectFollowUp(id, null);
});

test("« Reporter à demain », puis « Annuler » qui rend la date en retard", async () => {
  const id = await add("Camille Exemple", LATE);
  await page.goto(app!.url);
  await button("Reporter à demain").click();
  await title("Tu es à jour").waitFor();
  await expectFollowUp(id, addDays(todayInParis(), 1));

  await button("Annuler").click();
  await region("En retard").getByText("02/01/2020").waitFor();
  await title("1 personne à relancer").waitFor();
  expect(await followUpOf(id)).toBe(LATE);
});

test("appeler et écrire n'apparaissent qu'avec des coordonnées", async () => {
  const today = todayInParis();
  await add("Camille", today, {
    email: "camille@example.com",
    phone: "01 99 00 12 34",
  });
  await add("Sacha", today);
  await page.goto(app!.url);
  const link = (name: string) => page.getByRole("link", { name, exact: true });
  await link("Appeler Camille").waitFor();
  expect(await link("Appeler Camille").getAttribute("href")).toBe(
    "tel:0199001234",
  );
  expect(await link("Écrire à Camille").getAttribute("href")).toBe(
    "mailto:camille@example.com",
  );
  expect(await link("Appeler Sacha").count()).toBe(0);
  expect(await link("Écrire à Sacha").count()).toBe(0);
});

test("les retards et le jour sont séparés, et le titre donne le nombre", async () => {
  await add("Du jour", todayInParis());
  await add("Petit retard", "2020-01-03");
  await add("Gros retard", LATE);
  await page.goto(app!.url);
  await title("3 personnes à relancer").waitFor();
  const names = (group: string) =>
    region(group).getByRole("article").getByRole("heading").allTextContents();
  expect(await names("En retard")).toEqual(["Gros retard", "Petit retard"]);
  expect(await names("Aujourd'hui")).toEqual(["Du jour"]);
});

test("les 5 prochaines relances et les contacts sans relance sont visibles", async () => {
  for (const day of [6, 5, 4, 3, 2, 1]) {
    await add(`Relance ${day}`, `2099-01-0${day}`);
  }
  await add("Rien de prévu");
  await page.goto(app!.url);
  await region("À venir").waitFor();
  expect(await region("À venir").getByRole("link").allTextContents()).toEqual(
    [1, 2, 3, 4, 5].map((day) => `Relance ${day}`),
  );
  expect(
    await region("Sans relance prévue").getByRole("link").allTextContents(),
  ).toEqual(["Rien de prévu"]);
});

test("le menu affiche partout le nombre de relances dues", async () => {
  await add("Camille", LATE);
  await add("Sacha", todayInParis());
  await add("Plus tard", "2099-12-28");
  for (const path of ["/", "/pipeline", "/contacts"]) {
    await page.goto(`${app!.url}${path}`);
    await page
      .getByRole("navigation")
      .getByText("2 à relancer", { exact: true })
      .waitFor();
  }
  await page.goto(app!.url);
  await button("Reporter à demain").first().click();
  await page
    .getByRole("navigation")
    .getByText("1 à relancer", { exact: true })
    .waitFor();
});
