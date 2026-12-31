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
import { addContact, getContacts, removeContact } from "@/services/contacts";
import { todayInParis } from "@/services/follow-ups";
import { startApp } from "./browser";
import { startServer } from "./server";

// Critères du lot 5, dans un vrai navigateur (voir plan/plan-lot-5.md).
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

/** Écrit en base : le service refuse, à raison, de planifier dans le passé. */
async function addWithFollowUp(name: string, followUp: string) {
  await addContact({ name, company: "" });
  const [{ id }] = await getContacts();
  await getDatabase().execute({
    sql: "update contacts set follow_up = ? where id = ?",
    args: [followUp, id],
  });
}

const section = (name: string) => page.getByRole("region", { name });
const due = () => section("À relancer aujourd'hui");
const contacts = () => section("Tous les contacts");
const openContacts = () => page.goto(new URL("/contacts", page.url()).href);
const done = () => due().getByRole("button", { name: "C'est fait" });
const upToDate = () => due().getByText("Tu es à jour");

test("l'accueil liste les retards et les relances du jour, la plus ancienne en premier", async () => {
  await addWithFollowUp("Du jour", todayInParis());
  await addWithFollowUp("À venir", "2099-12-28");
  await addWithFollowUp("Gros retard", "2020-01-01");
  await addWithFollowUp("Petit retard", "2020-01-02");

  await page.goto(app!.url);
  await done().first().waitFor();
  expect(
    await due().getByRole("article").getByRole("heading").allTextContents(),
  ).toEqual(["Gros retard", "Petit retard", "Du jour"]);
});

test("une relance faite sans nouvelle date quitte la liste, le contact reste", async () => {
  await addWithFollowUp("Camille Exemple", todayInParis());
  await page.goto(app!.url);
  await done().click();
  await due().getByRole("button", { name: "Plus de relance" }).click();

  await upToDate().waitFor();
  expect(await due().getByRole("article").count()).toBe(0);
  await openContacts();
  const card = contacts().getByRole("article");
  await card.getByRole("heading", { name: "Camille Exemple" }).waitFor();
  expect(await card.getByText(/\d{2}\/\d{2}\/\d{4}|Aujourd'hui/).count()).toBe(0);
});

test("une relance faite avec une nouvelle date l'affiche sur la carte", async () => {
  await addWithFollowUp("Camille Exemple", todayInParis());
  await page.goto(app!.url);
  await done().click();
  await due().getByLabel("Autre date").fill("2099-12-28");
  await due().getByRole("button", { name: "Valider" }).click();

  await upToDate().waitFor();
  await openContacts();
  await contacts().getByText("28/12/2099", { exact: true }).waitFor();
});

test("sans relance due, l'accueil dit que je suis à jour", async () => {
  await addWithFollowUp("À venir", "2099-12-28");
  await page.goto(app!.url);
  await upToDate().waitFor();
  expect(await due().getByRole("article").count()).toBe(0);
});

test.each([
  ["23 h 59", "2026-12-23T22:59:00Z", false],
  ["0 h 30", "2026-12-23T23:30:00Z", true],
])(
  "serveur en UTC, %s à Paris (%s) : la relance du 24 est due : %s",
  async (_, now, isDue) => {
    await addWithFollowUp("Camille Exemple", "2026-12-24");
    const server = await startServer({
      TZ: "UTC",
      TEST_NOW: now,
      NODE_OPTIONS: "--import ./__test__/integration/fixed-clock.mjs",
    });
    try {
      await page.goto(server.url);
      await (isDue ? done() : upToDate()).waitFor();
      expect(await due().getByRole("article").count()).toBe(isDue ? 1 : 0);
      await openContacts();
      await contacts().getByRole("article").waitFor();
      expect(
        await contacts().getByText("Aujourd'hui", { exact: true }).count(),
      ).toBe(isDue ? 1 : 0);
    } finally {
      await server.stop();
    }
  },
);
