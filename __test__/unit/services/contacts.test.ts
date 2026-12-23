import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

let dir: string;
let service: typeof import("@/services/contacts");

// Modules rechargés à chaque test : chacun a sa propre base temporaire.
beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "simple-pipeline-"));
  vi.stubEnv("DATABASE_URL", `file:${join(dir, "test.db")}`);
  vi.stubEnv("DATABASE_AUTH_TOKEN", "");
  vi.resetModules();
  service = await import("@/services/contacts");
});

afterEach(async () => {
  const { getDatabase } = await import("@/data/client");
  getDatabase().close();
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

test("la liste est vide au départ", async () => {
  expect(await service.getContacts()).toEqual([]);
});

test("un contact avec un nom et une entreprise est enregistré", async () => {
  expect(
    await service.addContact({ name: "Camille", company: "Atelier Modèle" }),
  ).toEqual({ ok: true });
  expect(await service.getContacts()).toEqual([
    { id: expect.any(Number), name: "Camille", company: "Atelier Modèle" },
  ]);
});

test("les espaces autour du nom et de l'entreprise sont retirés", async () => {
  await service.addContact({ name: "  Camille ", company: " Atelier  " });
  expect(await service.getContacts()).toMatchObject([
    { name: "Camille", company: "Atelier" },
  ]);
});

test.each(["", "   "])(
  "l'entreprise est facultative : %j est enregistré comme absent",
  async (company) => {
    expect(await service.addContact({ name: "Camille", company })).toEqual({
      ok: true,
    });
    expect(await service.getContacts()).toMatchObject([{ company: null }]);
  },
);

test.each(["", "   ", "\t\n"])(
  "le nom %j est refusé et rien n'est enregistré",
  async (name) => {
    expect(await service.addContact({ name, company: "Atelier" })).toEqual({
      ok: false,
      errors: { name: "Le nom est obligatoire." },
    });
    expect(await service.getContacts()).toEqual([]);
  },
);

test("le dernier contact ajouté est en tête de liste", async () => {
  for (const name of ["Zoé", "Alix", "Morgan"]) {
    await service.addContact({ name, company: "" });
  }
  const names = (await service.getContacts()).map(({ name }) => name);
  expect(names).toEqual(["Morgan", "Alix", "Zoé"]);
});

test("seul le contact supprimé disparaît", async () => {
  await service.addContact({ name: "Camille", company: "" });
  await service.addContact({ name: "Sacha", company: "" });
  const [sacha] = await service.getContacts();
  await service.removeContact(sacha.id);
  expect(await service.getContacts()).toMatchObject([{ name: "Camille" }]);
});

test("supprimer un contact déjà supprimé ne change rien", async () => {
  await service.addContact({ name: "Camille", company: "" });
  const [{ id }] = await service.getContacts();
  await service.removeContact(id);
  await service.removeContact(id);
  expect(await service.getContacts()).toEqual([]);
});
