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
    {
      id: expect.any(Number),
      name: "Camille",
      company: "Atelier Modèle",
      email: null,
      phone: null,
      stage: "to_contact",
      lost: false,
    },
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

const fiche = {
  name: "Camille",
  company: "Atelier",
  email: "camille@example.com",
  phone: "01 99 00 12 34",
};

async function addCamille(): Promise<number> {
  await service.addContact({ name: "Camille", company: "Atelier" });
  return (await service.getContacts())[0].id;
}

test("un contact se retrouve par son identifiant", async () => {
  const id = await addCamille();
  expect(await service.getContact(String(id))).toMatchObject({
    id,
    name: "Camille",
  });
});

test.each(["999", "0", "-1", "1.5", "abc", "", "1 or 1=1", "9".repeat(30)])(
  "l'identifiant %j ne correspond à aucun contact",
  async (id) => {
    await addCamille();
    expect(await service.getContact(id)).toBeNull();
  },
);

test("la fiche complétée est enregistrée, sans espaces superflus", async () => {
  const id = await addCamille();
  expect(
    await service.updateContact(id, {
      name: " Camille Exemple ",
      company: " Studio ",
      email: " camille@example.com ",
      phone: " 01 99 00 12 34 ",
    }),
  ).toEqual({ ok: true });
  expect(await service.getContact(String(id))).toEqual({
    id,
    name: "Camille Exemple",
    company: "Studio",
    email: "camille@example.com",
    phone: "01 99 00 12 34",
    stage: "to_contact",
    lost: false,
  });
});

test("un champ facultatif vidé est enregistré comme absent", async () => {
  const id = await addCamille();
  await service.updateContact(id, fiche);
  expect(
    await service.updateContact(id, {
      name: "Camille",
      company: "",
      email: " ",
      phone: "",
    }),
  ).toEqual({ ok: true });
  expect(await service.getContact(String(id))).toMatchObject({
    company: null,
    email: null,
    phone: null,
  });
});

test.each(["camille", "camille@", "@example.com", "camille@example", "a b@example.com", "a@b@example.com"])(
  "l'email %j est refusé et l'ancienne fiche est conservée",
  async (email) => {
    const id = await addCamille();
    await service.updateContact(id, fiche);
    expect(
      await service.updateContact(id, { ...fiche, name: "Autre", email }),
    ).toEqual({ ok: false, errors: { email: "L'email n'est pas valide." } });
    expect(await service.getContact(String(id))).toMatchObject({ id, ...fiche });
  },
);

test("un nom vide et un email mal formé sont signalés ensemble", async () => {
  const id = await addCamille();
  expect(
    await service.updateContact(id, { ...fiche, name: " ", email: "camille@" }),
  ).toEqual({
    ok: false,
    errors: {
      name: "Le nom est obligatoire.",
      email: "L'email n'est pas valide.",
    },
  });
  expect(await service.getContact(String(id))).toMatchObject({
    name: "Camille",
    email: null,
  });
});

test("modifier un contact ne change pas les autres", async () => {
  const camille = await addCamille();
  await service.addContact({ name: "Sacha", company: "" });
  await service.updateContact(camille, { ...fiche, name: "Alix" });
  const names = (await service.getContacts()).map(({ name }) => name);
  expect(names).toEqual(["Sacha", "Alix"]);
});

test("modifier un contact supprimé entre-temps est signalé", async () => {
  const id = await addCamille();
  await service.removeContact(id);
  expect(await service.updateContact(id, fiche)).toEqual({
    ok: false,
    errors: { form: "Ce contact n'existe plus." },
  });
  expect(await service.getContacts()).toEqual([]);
});

const camille = async (id: number) => service.getContact(String(id));

test("« Étape suivante » avance d'une étape, jusqu'à « Signé »", async () => {
  const id = await addCamille();
  for (const [from, to] of [
    ["to_contact", "contacted"],
    ["contacted", "meeting"],
    ["meeting", "proposal"],
    ["proposal", "signed"],
    ["signed", "signed"],
  ]) {
    await service.advanceContact(id, from);
    expect(await camille(id)).toMatchObject({ stage: to, lost: false });
  }
});

test("un double clic sur « Étape suivante » n'avance qu'une fois", async () => {
  const id = await addCamille();
  await service.advanceContact(id, "to_contact");
  await service.advanceContact(id, "to_contact");
  expect(await camille(id)).toMatchObject({ stage: "contacted" });
});

test("avancer un contact ne change pas les autres", async () => {
  const id = await addCamille();
  await service.addContact({ name: "Sacha", company: "" });
  await service.advanceContact(id, "to_contact");
  expect(await service.getContacts()).toMatchObject([
    { name: "Sacha", stage: "to_contact" },
    { name: "Camille", stage: "contacted" },
  ]);
});

test.each(["to_contact", "contacted", "meeting", "proposal"])(
  "à l'étape %s, un contact peut être perdu, n'avance plus, puis est rouvert à la même étape",
  async (stage) => {
    const id = await addCamille();
    await service.updateContact(id, { ...fiche, stage });

    await service.loseContact(id);
    expect(await camille(id)).toMatchObject({ stage, lost: true });

    await service.advanceContact(id, stage);
    expect(await camille(id)).toMatchObject({ stage, lost: true });

    await service.reopenContact(id);
    expect(await camille(id)).toMatchObject({ stage, lost: false });
  },
);

test("un contact « Signé » ne peut pas être perdu", async () => {
  const id = await addCamille();
  await service.updateContact(id, { ...fiche, stage: "signed" });
  await service.loseContact(id);
  expect(await camille(id)).toMatchObject({ stage: "signed", lost: false });
});

test("l'étape se corrige dans la fiche, même en arrière depuis « Signé »", async () => {
  const id = await addCamille();
  await service.updateContact(id, { ...fiche, stage: "signed" });
  expect(
    await service.updateContact(id, { ...fiche, stage: "contacted" }),
  ).toEqual({ ok: true });
  expect(await camille(id)).toMatchObject({ stage: "contacted" });
});

test("une fiche enregistrée sans étape garde l'étape actuelle", async () => {
  const id = await addCamille();
  await service.advanceContact(id, "to_contact");
  await service.updateContact(id, fiche);
  expect(await camille(id)).toMatchObject({ stage: "contacted" });
});

test("une étape inconnue est refusée", async () => {
  const id = await addCamille();
  expect(
    await service.updateContact(id, { ...fiche, stage: "lost" }),
  ).toEqual({ ok: false, errors: { stage: "Cette étape n'existe pas." } });
  expect(await camille(id)).toMatchObject({ stage: "to_contact", email: null });
});

test("un contact « Perdu » garde son étape, mais sa fiche reste modifiable", async () => {
  const id = await addCamille();
  await service.loseContact(id);
  expect(
    await service.updateContact(id, { ...fiche, stage: "meeting" }),
  ).toEqual({
    ok: false,
    errors: { stage: "Rouvre ce contact avant de changer son étape." },
  });
  expect(await service.updateContact(id, fiche)).toEqual({ ok: true });
  expect(await camille(id)).toMatchObject({
    email: fiche.email,
    stage: "to_contact",
    lost: true,
  });
});
