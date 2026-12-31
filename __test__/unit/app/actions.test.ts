import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

// Hors d'un serveur Next.js, `refresh` lève une erreur.
const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ refresh }));

// Comme le vrai `redirect`, qui interrompt l'action en levant une erreur.
const redirect = vi.hoisted(() =>
  vi.fn((path: string) => {
    throw new Error(`redirection vers ${path}`);
  }),
);
vi.mock("next/navigation", () => ({ redirect }));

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
  redirect.mockClear();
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

async function openCard() {
  await service.addContact({ name: "Camille", company: "Atelier" });
  const [contact] = await service.getContacts();
  const values = { name: "Camille", company: "Atelier", email: "", phone: "" };
  return { contact, state: { attempt: 0, version: contact.version, values } };
}

test("une fiche valide est enregistrée, rafraîchit la liste et ramène aux contacts", async () => {
  const { contact, state } = await openCard();
  const values = {
    name: "Camille Exemple",
    company: "Studio",
    email: "camille@example.com",
    phone: "01 99 00 12 34",
  };
  await expect(
    actions.updateContactAction(contact.id, state, form(values)),
  ).rejects.toThrow("redirection vers /contacts");
  expect(refresh).toHaveBeenCalledOnce();
  expect(redirect).toHaveBeenCalledExactlyOnceWith("/contacts");
  expect(await service.getContacts()).toMatchObject([values]);
});

test("un email mal formé renvoie l'erreur, garde la saisie et ne rafraîchit pas", async () => {
  const { contact, state } = await openCard();
  const values = {
    name: "Alix",
    company: "Studio",
    email: "camille@example..com",
    phone: "01 99 00 12 34",
  };
  expect(
    await actions.updateContactAction(contact.id, state, form(values)),
  ).toEqual({
    attempt: 1,
    version: contact.version,
    values,
    errors: { email: "L'email n'est pas valide." },
  });
  expect(refresh).not.toHaveBeenCalled();
  expect(redirect).not.toHaveBeenCalled();
  expect(await service.getContacts()).toEqual([contact]);
});

test("avancer, perdre et rouvrir un contact rafraîchissent la liste", async () => {
  const { contact } = await openCard();
  const { id } = contact;
  const steps: [() => Promise<void>, object][] = [
    [
      () => actions.advanceContactAction(id, "to_contact"),
      { stage: "contacted", lost: false },
    ],
    [() => actions.loseContactAction(id), { stage: "contacted", lost: true }],
    [
      () => actions.reopenContactAction(id),
      { stage: "contacted", lost: false },
    ],
  ];
  for (const [act, expected] of steps) {
    refresh.mockClear();
    await act();
    expect(refresh).toHaveBeenCalledOnce();
    expect(await service.getContacts()).toMatchObject([expected]);
  }
});

const plannedValues = {
  name: "Camille",
  company: "Atelier",
  email: "",
  phone: "",
  stage: "to_contact",
};

test("une relance choisie dans la fiche est enregistrée", async () => {
  const { contact, state } = await openCard();
  await expect(
    actions.updateContactAction(
      contact.id,
      state,
      form({ ...plannedValues, followUp: "2099-12-28" }),
    ),
  ).rejects.toThrow("redirection vers /contacts");
  expect(await service.getContacts()).toMatchObject([
    { followUp: "2099-12-28" },
  ]);
});

test("une relance passée renvoie l'erreur, garde la saisie et ne rafraîchit pas", async () => {
  const { contact, state } = await openCard();
  const values = { ...plannedValues, followUp: "2020-01-01" };
  expect(
    await actions.updateContactAction(contact.id, state, form(values)),
  ).toEqual({
    attempt: 1,
    version: contact.version,
    values,
    errors: { followUp: "La date de relance est déjà passée." },
  });
  expect(refresh).not.toHaveBeenCalled();
  expect(await service.getContacts()).toEqual([contact]);
});

test("une fiche envoyée sans champ de relance garde la relance", async () => {
  const { contact } = await openCard();
  await service.updateContact(contact.id, contact.version, {
    ...plannedValues,
    followUp: "2099-12-28",
  });
  const [{ version }] = await service.getContacts();
  await expect(
    actions.updateContactAction(
      contact.id,
      { attempt: 0, version, values: plannedValues },
      form({ ...plannedValues, name: "Alix" }),
    ),
  ).rejects.toThrow("redirection vers /contacts");
  expect(await service.getContacts()).toMatchObject([
    { name: "Alix", followUp: "2099-12-28" },
  ]);
});

/** Ajoute un contact à relancer le 28/12/2099. */
async function addPlanned(): Promise<number> {
  const { contact } = await openCard();
  await service.updateContact(contact.id, contact.version, {
    ...plannedValues,
    followUp: "2099-12-28",
  });
  return contact.id;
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
  expect(await actions.moveContactAction(id, 1, "contacted")).toMatchObject({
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
