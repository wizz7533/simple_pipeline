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

const home = async () => (await fetch(server!.url)).text();

test("l'accueil invite à ajouter un premier contact", async () => {
  const html = await home();
  expect(html).toContain("Ajoute ton premier contact");
  expect(html).toContain("Tu es à jour");
});

test("un contact et son étape restent après un redémarrage", async () => {
  await addContact({ name: "Camille Exemple", company: "Atelier Modèle" });
  expect(await home()).toMatch(/<h4[^>]*>Camille Exemple<\/h4>/);

  await advanceContact(1, "to_contact");
  await server!.stop();
  server = await startServer({ DATABASE_URL: process.env.DATABASE_URL! });

  const html = await home();
  expect(html).toMatch(/<h4[^>]*>Camille Exemple<\/h4>/);
  expect(html).toMatch(/<p[^>]*>Contacté<\/p>/);
  expect(html).not.toContain("Ajoute ton premier contact");
});

test("la fiche affiche les valeurs du contact", async () => {
  const response = await fetch(`${server!.url}/contacts/1`);
  expect(response.status).toBe(200);
  expect(await response.text()).toMatch(/<input[^>]*value="Camille Exemple"/);
});

test.each(["999", "abc"])(
  "la fiche %s propose de créer le contact ou de revenir à l'accueil",
  async (id) => {
    const html = await (await fetch(`${server!.url}/contacts/${id}`)).text();
    expect(html).toContain("Ce contact n&#x27;existe pas");
    expect(html).toContain("Créer le contact");
    expect(html).toContain("Revenir à l&#x27;accueil");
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
  expect(await home()).toContain("28/12/2099");
});

test("une relance du jour est listée en haut de l'accueil", async () => {
  await updateContact(1, (await getContact("1"))!.version, {
    name: "Camille Exemple",
    company: "",
    email: "",
    phone: "",
    followUp: todayInParis(),
  });
  const html = await home();
  expect(html).toContain("Relance faite");
  expect(html).not.toContain("Tu es à jour");
});
