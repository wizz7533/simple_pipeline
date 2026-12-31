import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { getDatabase } from "@/data/client";
import {
  addContact,
  advanceContact,
  getContact,
  updateContact,
} from "@/services/contacts";
import { todayInParis } from "@/services/follow-ups";
import { startServer } from "./server";

let dir: string;
let server: Awaited<ReturnType<typeof startServer>> | undefined;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "simple-pipeline-"));
  vi.stubEnv("DATABASE_URL", `file:${join(dir, "test.db")}`);
  server = await startServer({ DATABASE_URL: process.env.DATABASE_URL! });
});

afterAll(async () => {
  await server?.stop();
  getDatabase().close();
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

const html = async (path: string) =>
  (await fetch(`${server!.url}${path}`)).text();
const home = () => html("/");
const list = () => html("/contacts");

test("l'accueil invite à ajouter un premier contact", async () => {
  const page = await home();
  expect(page).toContain("Ajoute ton premier contact");
  expect(page).toContain("Tu es à jour");
  expect(await list()).toContain("Ajoute ton premier contact");
});

test("un contact et son étape restent après un redémarrage", async () => {
  await addContact({ name: "Camille Exemple", company: "Atelier Modèle" });
  expect(await list()).toMatch(/<h4[^>]*>Camille Exemple<\/h4>/);

  await advanceContact(1, "to_contact");
  await server!.stop();
  server = await startServer({ DATABASE_URL: process.env.DATABASE_URL! });

  const page = await list();
  expect(page).toMatch(/<h4[^>]*>Camille Exemple<\/h4>/);
  expect(page).toMatch(/<p[^>]*>Contacté<\/p>/);
  expect(page).not.toContain("Ajoute ton premier contact");
});

test("la fiche affiche les valeurs du contact", async () => {
  const response = await fetch(`${server!.url}/contacts/1`);
  expect(response.status).toBe(200);
  expect(await response.text()).toMatch(/<input[^>]*value="Camille Exemple"/);
});

test.each(["999", "abc"])(
  "la fiche %s propose de créer le contact ou de revenir à l'accueil",
  async (id) => {
    const page = await html(`/contacts/${id}`);
    expect(page).toContain("Ce contact n&#x27;existe pas");
    expect(page).toContain("Créer le contact");
    expect(page).toContain("Revenir à l&#x27;accueil");
  },
);

test("la relance s'affiche sur la carte", async () => {
  expect(
    await updateContact(1, (await getContact("1"))!.version, {
      name: "Camille Exemple",
      company: "",
      email: "",
      phone: "",
      followUp: "2099-12-28",
    }),
  ).toEqual({ ok: true });
  expect(await list()).toContain("28/12/2099");
});

test("une relance du jour est listée en haut de l'accueil", async () => {
  await updateContact(1, (await getContact("1"))!.version, {
    name: "Camille Exemple",
    company: "",
    email: "",
    phone: "",
    followUp: todayInParis(),
  });
  const page = await home();
  expect(page).toContain("C&#x27;est fait");
  expect(page).not.toContain("Tu es à jour");
});
