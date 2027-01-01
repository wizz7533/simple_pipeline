import { globSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

// Hors d'un serveur Next.js, `refresh` lève une erreur.
const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ refresh }));
// Sans session : l'accès est libre tant que l'app n'a pas de mot de passe.
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
}));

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

const empty = { name: "", company: "", email: "", phone: "", followUp: "" };
const initialState = { attempt: 0, values: empty };

function form(values: Record<string, string>): FormData {
  const formData = new FormData();
  for (const [field, value] of Object.entries(values)) {
    formData.set(field, value);
  }
  return formData;
}

const filled = {
  name: "Camille",
  company: "Atelier",
  email: "camille@example.com",
  phone: "01 99 00 12 34",
  followUp: "2099-12-28",
};

test("un ajout réussi vide le formulaire et rafraîchit la liste", async () => {
  expect(await actions.addContactAction(initialState, form(filled))).toEqual({
    attempt: 1,
    values: empty,
  });
  expect(refresh).toHaveBeenCalledOnce();
  expect(await service.getContacts()).toMatchObject([filled]);
});

test("un ajout refusé renvoie les erreurs, garde la saisie et ne rafraîchit pas", async () => {
  const values = { ...filled, name: "   ", email: "camille@example..com" };
  expect(await actions.addContactAction(initialState, form(values))).toEqual({
    attempt: 1,
    values,
    errors: {
      name: "Le nom est obligatoire.",
      email: "L'email n'est pas valide.",
    },
  });
  expect(refresh).not.toHaveBeenCalled();
  expect(await service.getContacts()).toEqual([]);
});

test("supprimer puis annuler rafraîchissent la liste", async () => {
  const id = await addPlanned();
  const [before] = await service.getContacts();
  const removed = (await actions.removeContactAction(id))!;
  expect(refresh).toHaveBeenCalledOnce();
  expect(await service.getContacts()).toEqual([]);

  expect(await actions.restoreContactAction(removed)).toEqual({ ok: true });
  expect(refresh).toHaveBeenCalledTimes(2);
  expect(await service.getContacts()).toEqual([
    { ...before, version: before.version + 1 },
  ]);
});

test("un champ enregistré puis annulé rafraîchit la fiche", async () => {
  const id = await addPlanned();
  const result = await actions.updateContactAction(id, 1, { name: "Alix" });
  if (!result.ok) throw new Error("refusé");
  expect(refresh).toHaveBeenCalledOnce();
  expect(await service.getContacts()).toMatchObject([
    { name: "Alix", followUp: "2099-12-28" },
  ]);

  await actions.undoChangeAction(id, result.undo);
  expect(refresh).toHaveBeenCalledTimes(2);
  expect(await service.getContacts()).toMatchObject([{ name: "Camille" }]);
});

test("un champ refusé renvoie l'erreur et n'écrit rien", async () => {
  const id = await addPlanned();
  const before = await service.getContacts();
  expect(
    await actions.updateContactAction(id, 1, { email: "camille@example..com" }),
  ).toEqual({ ok: false, errors: { email: "L'email n'est pas valide." } });
  expect(await service.getContacts()).toEqual(before);
});

/** Ajoute un contact à relancer le 28/12/2099. */
async function addPlanned(): Promise<number> {
  await service.addContact({
    name: "Camille",
    company: "Atelier",
    followUp: "2099-12-28",
  });
  return (await service.getContacts())[0].id;
}

test("déplacer puis annuler rafraîchissent le pipeline", async () => {
  const id = await addPlanned();
  const [{ version }] = await service.getContacts();
  const result = await actions.moveContactAction(id, version, "lost");
  if (!result.ok) throw new Error(result.error);
  expect(refresh).toHaveBeenCalledOnce();
  expect(await service.getContacts()).toMatchObject([
    { lost: true, followUp: null },
  ]);

  expect(await actions.undoChangeAction(id, result.undo)).toEqual({ ok: true });
  expect(refresh).toHaveBeenCalledTimes(2);
  expect(await service.getContacts()).toMatchObject([
    { lost: false, followUp: "2099-12-28" },
  ]);
});

test("un déplacement refusé renvoie l'erreur et rafraîchit, pour montrer l'état réel", async () => {
  const id = await addPlanned();
  expect(await actions.moveContactAction(id, 99, "contacted")).toMatchObject({
    ok: false,
  });
  expect(refresh).toHaveBeenCalledOnce();
  expect(await service.getContacts()).toMatchObject([{ stage: "to_contact" }]);
});

test("une relance faite puis annulée rafraîchit la liste", async () => {
  const id = await addPlanned();
  const [{ version }] = await service.getContacts();
  const result = await actions.completeFollowUpAction(id, version, "2100-01-04");
  if (!result.ok) throw new Error(result.error);
  expect(refresh).toHaveBeenCalledOnce();
  expect(await service.getContacts()).toMatchObject([
    { followUp: "2100-01-04" },
  ]);

  await actions.undoChangeAction(id, result.undo);
  expect(refresh).toHaveBeenCalledTimes(2);
  expect(await service.getContacts()).toMatchObject([
    { followUp: "2099-12-28" },
  ]);
});

test("une prochaine date refusée renvoie l'erreur et garde la relance", async () => {
  const id = await addPlanned();
  const [{ version }] = await service.getContacts();
  expect(
    await actions.completeFollowUpAction(id, version, "2020-01-01"),
  ).toEqual({ ok: false, error: "Choisis une date après aujourd'hui." });
  expect(await service.getContacts()).toMatchObject([
    { followUp: "2099-12-28" },
  ]);
});

/** Les seules actions utilisables sans session. */
const PUBLIC_ACTIONS = ["signInAction", "signOutAction"];

/** Le nom de toutes les actions de `src`, quel que soit leur fichier. */
async function listActions(): Promise<string[]> {
  const names: string[] = [];
  for (const file of globSync("src/**/*.{ts,tsx}")) {
    const code = readFileSync(file, "utf8");
    if (!/["']use server["']/.test(code)) continue;
    // Une action écrite dans un composant échapperait à cette liste.
    expect(code, `${file} : "use server" va en tête de fichier`).toMatch(
      /^["']use server["']/,
    );
    names.push(...Object.keys(await import(resolve(file))));
  }
  return names.sort();
}

test("sans session, chaque action renvoie vers la connexion et n'écrit rien", async () => {
  const id = await addPlanned();
  const [contact] = await service.getContacts();
  const row = { ...contact, stage: "meeting" };
  const removed = { ...row, id: id + 1, createdAt: "2026-12-23 10:00:00" };
  vi.stubEnv("APP_PASSWORD", "un mot de passe très long");
  vi.stubEnv("SESSION_SECRET", "s".repeat(32));

  const calls: Record<string, () => Promise<unknown>> = {
    addContactAction: () => actions.addContactAction(initialState, form(filled)),
    updateContactAction: () =>
      actions.updateContactAction(id, contact.version, { name: "Alix" }),
    removeContactAction: () => actions.removeContactAction(id),
    restoreContactAction: () => actions.restoreContactAction(removed),
    moveContactAction: () =>
      actions.moveContactAction(id, contact.version, "proposal"),
    undoChangeAction: () => actions.undoChangeAction(id, row),
    completeFollowUpAction: () =>
      actions.completeFollowUpAction(id, contact.version, ""),
  };
  // Une nouvelle action doit être ajoutée ci-dessus, même dans un autre fichier.
  expect(await listActions()).toEqual(
    [...Object.keys(calls), ...PUBLIC_ACTIONS].sort(),
  );

  for (const [name, call] of Object.entries(calls)) {
    await expect(call(), name).rejects.toMatchObject({
      digest: expect.stringContaining("/connexion"),
    });
  }
  expect(refresh).not.toHaveBeenCalled();
  expect(await service.getContacts()).toEqual([contact]);
});
