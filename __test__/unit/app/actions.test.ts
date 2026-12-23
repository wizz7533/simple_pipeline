import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

// Hors d'un serveur Next.js, `refresh` lève une erreur.
const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ refresh }));

let dir: string;
let actions: typeof import("@/app/actions");
let service: typeof import("@/services/contacts");

// Modules rechargés à chaque test : chacun a sa propre base temporaire.
beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "simple-pipeline-"));
  vi.stubEnv("DATABASE_URL", `file:${join(dir, "test.db")}`);
  vi.stubEnv("DATABASE_AUTH_TOKEN", "");
  vi.resetModules();
  refresh.mockClear();
  actions = await import("@/app/actions");
  service = await import("@/services/contacts");
});

afterEach(async () => {
  const { getDatabase } = await import("@/data/client");
  getDatabase().close();
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

const initialState = { attempt: 0, values: { name: "", company: "" } };

function form(values: Record<string, string>): FormData {
  const formData = new FormData();
  for (const [field, value] of Object.entries(values)) {
    formData.set(field, value);
  }
  return formData;
}

test("un ajout réussi vide le formulaire et rafraîchit la liste", async () => {
  const state = await actions.addContactAction(
    initialState,
    form({ name: "Camille", company: "Atelier" }),
  );
  expect(state).toEqual({ attempt: 1, values: { name: "", company: "" } });
  expect(refresh).toHaveBeenCalledOnce();
  expect(await service.getContacts()).toMatchObject([
    { name: "Camille", company: "Atelier" },
  ]);
});

test("un nom vide renvoie l'erreur, garde la saisie et ne rafraîchit pas", async () => {
  const values = { name: "   ", company: "Atelier" };
  const state = await actions.addContactAction(initialState, form(values));
  expect(state).toEqual({
    attempt: 1,
    values,
    errors: { name: "Le nom est obligatoire." },
  });
  expect(refresh).not.toHaveBeenCalled();
});

test("supprimer un contact rafraîchit la liste", async () => {
  await service.addContact({ name: "Camille", company: "" });
  const [{ id }] = await service.getContacts();
  await actions.removeContactAction(id);
  expect(refresh).toHaveBeenCalledOnce();
  expect(await service.getContacts()).toEqual([]);
});
