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
  // Midi à Paris, le 23/12/2026.
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-23T11:00:00Z") });
  vi.resetModules();
  service = await import("@/services/contacts");
});

afterEach(async () => {
  const { getDatabase } = await import("@/data/client");
  getDatabase().close();
  vi.useRealTimers();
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
      followUp: null,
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
    followUp: null,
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

test.each(["2026-12-23", "2026-12-28"])(
  "une relance du jour ou à venir est enregistrée : %s",
  async (followUp) => {
    const id = await addCamille();
    expect(await service.updateContact(id, { ...fiche, followUp })).toEqual({
      ok: true,
    });
    expect(await camille(id)).toMatchObject({ followUp });
  },
);

test.each([
  ["2026-12-22", "La date de relance est déjà passée."],
  ["2026-02-30", "Cette date n'existe pas."],
  ["demain", "Cette date n'existe pas."],
])("la relance %s est refusée et rien ne change", async (followUp, message) => {
  const id = await addCamille();
  await service.updateContact(id, { ...fiche, followUp: "2026-12-28" });
  expect(
    await service.updateContact(id, { ...fiche, name: "Autre", followUp }),
  ).toEqual({ ok: false, errors: { followUp: message } });
  expect(await camille(id)).toMatchObject({
    name: "Camille",
    followUp: "2026-12-28",
  });
});

test("une date vide efface la relance, une date absente la garde", async () => {
  const id = await addCamille();
  await service.updateContact(id, { ...fiche, followUp: "2026-12-28" });
  await service.updateContact(id, fiche);
  expect(await camille(id)).toMatchObject({ followUp: "2026-12-28" });
  await service.updateContact(id, { ...fiche, followUp: "" });
  expect(await camille(id)).toMatchObject({ followUp: null });
});

test("une relance en retard n'empêche pas de modifier le reste de la fiche", async () => {
  const id = await addCamille();
  await service.updateContact(id, { ...fiche, followUp: "2026-12-28" });
  vi.setSystemTime(new Date("2026-12-30T11:00:00Z"));
  expect(
    await service.updateContact(id, {
      ...fiche,
      name: "Alix",
      followUp: "2026-12-28",
    }),
  ).toEqual({ ok: true });
  expect(await camille(id)).toMatchObject({
    name: "Alix",
    followUp: "2026-12-28",
  });
});

test("avancer garde la relance, sauf en arrivant à « Signé »", async () => {
  const id = await addCamille();
  await service.updateContact(id, {
    ...fiche,
    stage: "meeting",
    followUp: "2026-12-28",
  });
  await service.advanceContact(id, "meeting");
  expect(await camille(id)).toMatchObject({
    stage: "proposal",
    followUp: "2026-12-28",
  });
  await service.advanceContact(id, "proposal");
  expect(await camille(id)).toMatchObject({ stage: "signed", followUp: null });
});

test("choisir « Signé » dans la fiche efface la relance", async () => {
  const id = await addCamille();
  await service.updateContact(id, { ...fiche, followUp: "2026-12-28" });
  expect(
    await service.updateContact(id, {
      ...fiche,
      stage: "signed",
      followUp: "2026-12-28",
    }),
  ).toEqual({ ok: true });
  expect(await camille(id)).toMatchObject({ stage: "signed", followUp: null });
});

test("perdre un contact efface sa relance, le rouvrir ne la rétablit pas", async () => {
  const id = await addCamille();
  await service.updateContact(id, { ...fiche, followUp: "2026-12-28" });
  await service.loseContact(id);
  expect(await camille(id)).toMatchObject({ lost: true, followUp: null });
  await service.reopenContact(id);
  expect(await camille(id)).toMatchObject({ lost: false, followUp: null });
});

test("un contact « Signé » ou « Perdu » refuse une relance", async () => {
  const refused = {
    ok: false,
    errors: { followUp: "Un contact signé ou perdu n'a pas de relance." },
  };
  const id = await addCamille();
  await service.loseContact(id);
  const input = { ...fiche, followUp: "2026-12-28" };
  expect(await service.updateContact(id, input)).toEqual(refused);

  await service.reopenContact(id);
  await service.updateContact(id, { ...fiche, stage: "signed" });
  expect(await service.updateContact(id, input)).toEqual(refused);
  expect(await camille(id)).toMatchObject({ followUp: null });
});

/** Ajoute un contact dont la relance peut être en retard. */
async function addWithFollowUp(name: string, followUp: string) {
  const now = new Date();
  vi.setSystemTime(new Date(`${followUp}T11:00:00Z`));
  await service.addContact({ name, company: "" });
  const [{ id }] = await service.getContacts();
  await service.updateContact(id, { ...fiche, name, followUp });
  vi.setSystemTime(now);
  return id;
}

const toFollowUp = async () =>
  (await service.getContactsToFollowUp()).map(({ name }) => name);

test("les retards et les relances du jour sont listés, la plus ancienne en premier", async () => {
  await addWithFollowUp("Du jour", "2026-12-23");
  await addWithFollowUp("À venir", "2026-12-24");
  await addWithFollowUp("Gros retard", "2026-11-30");
  await addWithFollowUp("Petit retard", "2026-12-22");
  await service.addContact({ name: "Sans relance", company: "" });
  expect(await toFollowUp()).toEqual(["Gros retard", "Petit retard", "Du jour"]);
});

test("à 0 h 30 à Paris, la relance du nouveau jour est listée", async () => {
  await addWithFollowUp("Camille", "2026-12-24");
  vi.setSystemTime(new Date("2026-12-23T22:59:00Z"));
  expect(await toFollowUp()).toEqual([]);
  vi.setSystemTime(new Date("2026-12-23T23:30:00Z"));
  expect(await toFollowUp()).toEqual(["Camille"]);
});

test("une relance en retard d'un contact perdu ou signé n'est plus listée", async () => {
  const lost = await addWithFollowUp("Perdu", "2026-12-20");
  const signed = await addWithFollowUp("Signé", "2026-12-20");
  await service.loseContact(lost);
  await service.updateContact(signed, { ...fiche, stage: "signed" });
  expect(await toFollowUp()).toEqual([]);
});

test("une relance faite sans nouvelle date quitte la liste, le contact reste", async () => {
  const id = await addWithFollowUp("Camille", "2026-12-20");
  expect(await service.completeFollowUp(id, "2026-12-20", "")).toEqual({
    ok: true,
  });
  expect(await toFollowUp()).toEqual([]);
  expect(await service.getContacts()).toMatchObject([
    { ...fiche, name: "Camille", stage: "to_contact", followUp: null },
  ]);
});

test("une relance faite avec une nouvelle date est reprogrammée", async () => {
  const id = await addWithFollowUp("Camille", "2026-12-23");
  await addWithFollowUp("Sacha", "2026-12-23");
  expect(
    await service.completeFollowUp(id, "2026-12-23", "2026-12-24"),
  ).toEqual({ ok: true });
  expect(await toFollowUp()).toEqual(["Sacha"]);
  expect(await camille(id)).toMatchObject({ followUp: "2026-12-24" });
});

test.each([
  ["2026-12-22", "Choisis une date après aujourd'hui."],
  ["2026-12-23", "Choisis une date après aujourd'hui."],
  ["2026-02-30", "Cette date n'existe pas."],
])("la prochaine relance %s est refusée", async (next, message) => {
  const id = await addWithFollowUp("Camille", "2026-12-20");
  expect(await service.completeFollowUp(id, "2026-12-20", next)).toEqual({
    ok: false,
    errors: { next: message },
  });
  expect(await camille(id)).toMatchObject({ followUp: "2026-12-20" });
});

test("un double clic n'efface pas la relance reprogrammée", async () => {
  const id = await addWithFollowUp("Camille", "2026-12-20");
  await service.completeFollowUp(id, "2026-12-20", "2026-12-28");
  await service.completeFollowUp(id, "2026-12-20", "");
  expect(await camille(id)).toMatchObject({ followUp: "2026-12-28" });
});
