import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { arrangePipeline } from "@/services/pipeline";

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
  ).toMatchObject({ ok: true });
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
      version: 1,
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
    expect(await service.addContact({ name: "Camille", company })).toMatchObject({ ok: true });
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

/** Déplace le contact tel qu'il est maintenant en base. */
async function move(id: number, to: string) {
  const { version } = (await service.getContact(String(id)))!;
  return service.moveContactTo(id, version, to);
}

/** Rouvre un contact perdu à l'étape qu'il avait. */
const reopen = async (id: number) =>
  move(id, (await service.getContact(String(id)))!.stage!);

/** Enregistre la fiche telle qu'elle est maintenant en base, après un éventuel déplacement. */
async function update(
  id: number,
  {
    stage,
    ...input
  }: Parameters<typeof service.updateContact>[2] & { stage?: string },
) {
  if (stage && (await service.getContact(String(id)))?.stage !== stage) {
    await move(id, stage);
  }
  const contact = await service.getContact(String(id));
  return service.updateContact(id, contact?.version ?? 1, input);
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
    await update(id, {
      name: " Camille Exemple ",
      company: " Studio ",
      email: " camille@example.com ",
      phone: " 01 99 00 12 34 ",
    }),
  ).toMatchObject({ ok: true });
  expect(await service.getContact(String(id))).toEqual({
    id,
    name: "Camille Exemple",
    company: "Studio",
    email: "camille@example.com",
    phone: "01 99 00 12 34",
    stage: "to_contact",
    lost: false,
    followUp: null,
    version: 2,
  });
});

test("un champ facultatif vidé est enregistré comme absent", async () => {
  const id = await addCamille();
  await update(id, fiche);
  expect(
    await update(id, {
      name: "Camille",
      company: "",
      email: " ",
      phone: "",
    }),
  ).toMatchObject({ ok: true });
  expect(await service.getContact(String(id))).toMatchObject({
    company: null,
    email: null,
    phone: null,
  });
});

test.each([
  "camille",
  "camille@",
  "@example.com",
  "camille@example",
  "a b@example.com",
  "a@b@example.com",
  "camille@example..com",
  "camille@.example.com",
  "camille@example.com.",
  "camille@example.com,",
  "camille@example.com;",
  "<camille@example.com",
  "camille@example.com>",
  "camille..a@example.com",
  ".camille@example.com",
])(
  "l'email %j est refusé et l'ancienne fiche est conservée",
  async (email) => {
    const id = await addCamille();
    await update(id, fiche);
    expect(
      await update(id, { ...fiche, name: "Autre", email }),
    ).toEqual({ ok: false, errors: { email: "L'email n'est pas valide." } });
    expect(await service.getContact(String(id))).toMatchObject({ id, ...fiche });
  },
);

test.each(["camille+pro@example.co.uk", "camille@sous.example.com"])(
  "l'email %j est accepté",
  async (email) => {
    const id = await addCamille();
    expect(await update(id, { ...fiche, email })).toMatchObject({ ok: true });
    expect(await service.getContact(String(id))).toMatchObject({ email });
  },
);

test("un nom vide et un email mal formé sont signalés ensemble", async () => {
  const id = await addCamille();
  expect(
    await update(id, { ...fiche, name: " ", email: "camille@" }),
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
  await update(camille, { ...fiche, name: "Alix" });
  const names = (await service.getContacts()).map(({ name }) => name);
  expect(names).toEqual(["Sacha", "Alix"]);
});

test("modifier un contact supprimé entre-temps est signalé", async () => {
  const id = await addCamille();
  await service.removeContact(id);
  expect(await update(id, fiche)).toEqual({
    ok: false,
    errors: { form: "Ce contact n'existe plus." },
  });
  expect(await service.getContacts()).toEqual([]);
});

const camille = async (id: number) => service.getContact(String(id));

test("un contact avance d'étape en étape, jusqu'à « Signé »", async () => {
  const id = await addCamille();
  for (const stage of ["contacted", "meeting", "proposal", "signed"]) {
    expect(await move(id, stage)).toMatchObject({ ok: true });
    expect(await camille(id)).toMatchObject({ stage, lost: false });
  }
});

test("un double clic sur « Étape suivante » n'avance qu'une fois", async () => {
  const id = await addCamille();
  await service.moveContactTo(id, 1, "contacted");
  expect(await service.moveContactTo(id, 1, "contacted")).toMatchObject({
    ok: false,
  });
  expect(await camille(id)).toMatchObject({ stage: "contacted", version: 2 });
});

test("avancer un contact ne change pas les autres", async () => {
  const id = await addCamille();
  await service.addContact({ name: "Sacha", company: "" });
  await move(id, "contacted");
  expect(await service.getContacts()).toMatchObject([
    { name: "Sacha", stage: "to_contact" },
    { name: "Camille", stage: "contacted" },
  ]);
});

test.each(["to_contact", "contacted", "meeting", "proposal"])(
  "à l'étape %s, un contact peut être perdu, puis est rouvert à la même étape",
  async (stage) => {
    const id = await addCamille();
    await update(id, { ...fiche, stage });

    await move(id, "lost");
    expect(await camille(id)).toMatchObject({ stage, lost: true });

    await reopen(id);
    expect(await camille(id)).toMatchObject({ stage, lost: false });
  },
);

test("l'étape se corrige dans la fiche, même en arrière depuis « Signé »", async () => {
  const id = await addCamille();
  await update(id, { ...fiche, stage: "signed" });
  expect(
    await update(id, { ...fiche, stage: "contacted" }),
  ).toMatchObject({ ok: true });
  expect(await camille(id)).toMatchObject({ stage: "contacted" });
});

test("une fiche enregistrée sans étape garde l'étape actuelle", async () => {
  const id = await addCamille();
  await move(id, "contacted");
  await update(id, fiche);
  expect(await camille(id)).toMatchObject({ stage: "contacted" });
});

test("un contact « Perdu » garde son étape, mais sa fiche reste modifiable", async () => {
  const id = await addCamille();
  await move(id, "lost");
  expect(await update(id, fiche)).toMatchObject({ ok: true });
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
    expect(await update(id, { ...fiche, followUp })).toMatchObject({ ok: true });
    expect(await camille(id)).toMatchObject({ followUp });
  },
);

test.each([
  ["2026-12-22", "La date de relance est déjà passée."],
  ["2026-02-30", "Cette date n'existe pas."],
  ["demain", "Cette date n'existe pas."],
])("la relance %s est refusée et rien ne change", async (followUp, message) => {
  const id = await addCamille();
  await update(id, { ...fiche, followUp: "2026-12-28" });
  expect(
    await update(id, { ...fiche, name: "Autre", followUp }),
  ).toEqual({ ok: false, errors: { followUp: message } });
  expect(await camille(id)).toMatchObject({
    name: "Camille",
    followUp: "2026-12-28",
  });
});

test("une date vide efface la relance, une date absente la garde", async () => {
  const id = await addCamille();
  await update(id, { ...fiche, followUp: "2026-12-28" });
  await update(id, fiche);
  expect(await camille(id)).toMatchObject({ followUp: "2026-12-28" });
  await update(id, { ...fiche, followUp: "" });
  expect(await camille(id)).toMatchObject({ followUp: null });
});

test("une relance en retard n'empêche pas de modifier le reste de la fiche", async () => {
  const id = await addCamille();
  await update(id, { ...fiche, followUp: "2026-12-28" });
  vi.setSystemTime(new Date("2026-12-30T11:00:00Z"));
  expect(
    await update(id, {
      ...fiche,
      name: "Alix",
      followUp: "2026-12-28",
    }),
  ).toMatchObject({ ok: true });
  expect(await camille(id)).toMatchObject({
    name: "Alix",
    followUp: "2026-12-28",
  });
});

test("avancer garde la relance, sauf en arrivant à « Signé »", async () => {
  const id = await addCamille();
  await update(id, {
    ...fiche,
    stage: "meeting",
    followUp: "2026-12-28",
  });
  await move(id, "proposal");
  expect(await camille(id)).toMatchObject({
    stage: "proposal",
    followUp: "2026-12-28",
  });
  await move(id, "signed");
  expect(await camille(id)).toMatchObject({ stage: "signed", followUp: null });
});

test("perdre un contact efface sa relance, le rouvrir ne la rétablit pas", async () => {
  const id = await addCamille();
  await update(id, { ...fiche, followUp: "2026-12-28" });
  await move(id, "lost");
  expect(await camille(id)).toMatchObject({ lost: true, followUp: null });
  await reopen(id);
  expect(await camille(id)).toMatchObject({ lost: false, followUp: null });
});

test("rouvrir un contact déjà ouvert ne change rien", async () => {
  const id = await addCamille();
  await move(id, "lost");
  await reopen(id);
  await update(id, { ...fiche, followUp: "2026-12-28" });
  const before = await camille(id);
  await reopen(id);
  expect(await camille(id)).toEqual(before);
});

test("le pipeline range chaque contact dans la colonne de son étape", async () => {
  const id = await addCamille();
  await update(id, { ...fiche, stage: "meeting" });
  await service.addContact({ name: "Sacha", company: "" });
  await service.addContact({ name: "Alix", company: "" });

  const { columns, lost, unknown } = arrangePipeline(await service.getContacts());
  expect(
    columns.map(({ key, label, contacts }) => [
      key,
      label,
      contacts.map(({ name }) => name),
    ]),
  ).toEqual([
    ["to_contact", "À contacter", ["Alix", "Sacha"]],
    ["contacted", "Contacté", []],
    ["meeting", "Rendez-vous", ["Camille"]],
    ["proposal", "Proposition", []],
    ["signed", "Signé", []],
  ]);
  expect(lost).toEqual([]);
  expect(unknown).toEqual([]);
});

test("dans le pipeline, un contact perdu est à part, puis revient à son étape", async () => {
  const id = await addCamille();
  await update(id, { ...fiche, stage: "proposal" });
  await move(id, "lost");
  let pipeline = arrangePipeline(await service.getContacts());
  expect(pipeline.lost).toMatchObject([{ id, stage: "proposal" }]);
  expect(pipeline.columns.flatMap(({ contacts }) => contacts)).toEqual([]);

  await reopen(id);
  pipeline = arrangePipeline(await service.getContacts());
  expect(pipeline.lost).toEqual([]);
  expect(pipeline.columns[3].contacts).toMatchObject([{ id }]);
});

test("un contact « Signé » ou « Perdu » refuse une relance", async () => {
  const refused = {
    ok: false,
    errors: { followUp: "Un contact signé ou perdu n'a pas de relance." },
  };
  const id = await addCamille();
  await move(id, "lost");
  const input = { ...fiche, followUp: "2026-12-28" };
  expect(await update(id, input)).toEqual(refused);

  await reopen(id);
  await update(id, { ...fiche, stage: "signed" });
  expect(await update(id, input)).toEqual(refused);
  expect(await camille(id)).toMatchObject({ followUp: null });
});

/** Ajoute un contact dont la relance peut être en retard. */
async function addWithFollowUp(name: string, followUp: string) {
  const now = new Date();
  vi.setSystemTime(new Date(`${followUp}T11:00:00Z`));
  await service.addContact({ name, company: "" });
  const [{ id }] = await service.getContacts();
  await update(id, { ...fiche, name, followUp });
  vi.setSystemTime(now);
  return id;
}

const toFollowUp = async () =>
  (await service.getContactsToFollowUp()).map(({ name }) => name);

/** Marque la relance affichée comme faite. */
async function complete(id: number, next: string) {
  const { version } = (await service.getContact(String(id)))!;
  return service.completeFollowUp(id, version, next);
}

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
  await move(lost, "lost");
  await update(signed, { ...fiche, stage: "signed" });
  expect(await toFollowUp()).toEqual([]);
});

test("une relance faite sans nouvelle date quitte la liste, le contact reste", async () => {
  const id = await addWithFollowUp("Camille", "2026-12-20");
  expect(await complete(id, "")).toMatchObject({ ok: true });
  expect(await toFollowUp()).toEqual([]);
  expect(await service.getContacts()).toMatchObject([
    { ...fiche, name: "Camille", stage: "to_contact", followUp: null },
  ]);
});

test("une relance faite avec une nouvelle date est reprogrammée", async () => {
  const id = await addWithFollowUp("Camille", "2026-12-23");
  await addWithFollowUp("Sacha", "2026-12-23");
  expect(
    await complete(id, "2026-12-24"),
  ).toMatchObject({ ok: true });
  expect(await toFollowUp()).toEqual(["Sacha"]);
  expect(await camille(id)).toMatchObject({ followUp: "2026-12-24" });
});

test.each([
  ["2026-12-22", "Choisis une date après aujourd'hui."],
  ["2026-12-23", "Choisis une date après aujourd'hui."],
  ["2026-02-30", "Cette date n'existe pas."],
])("la prochaine relance %s est refusée", async (next, message) => {
  const id = await addWithFollowUp("Camille", "2026-12-20");
  expect(await complete(id, next)).toEqual({
    ok: false,
    error: message,
  });
  expect(await camille(id)).toMatchObject({ followUp: "2026-12-20" });
});

test("un double clic n'efface pas la relance reprogrammée", async () => {
  const id = await addWithFollowUp("Camille", "2026-12-20");
  const { version } = (await service.getContact(String(id)))!;
  await service.completeFollowUp(id, version, "2026-12-28");
  expect(await service.completeFollowUp(id, version, "")).toEqual({
    ok: false,
    error: expect.stringContaining("modifié entre-temps"),
  });
  expect(await camille(id)).toMatchObject({ followUp: "2026-12-28" });
});

test.each<[string, (id: number) => Promise<unknown>]>([
  ["la fiche", (id) => update(id, { ...fiche, name: "Alix" })],
  ["l'étape", (id) => move(id, "contacted")],
  ["« Perdu »", (id) => move(id, "lost")],
  ["la relance", (id) => complete(id, "")],
])(
  "une fiche ouverte avant un changement ailleurs (%s) est refusée et n'écrase rien",
  async (_, change) => {
    const id = await addCamille();
    await update(id, { ...fiche, followUp: "2026-12-28" });
    const opened = (await camille(id))!;

    await change(id);
    const changed = await camille(id);
    expect(
      await service.updateContact(id, opened.version, {
        ...fiche,
        name: "Périmé",
      }),
    ).toEqual({
      ok: false,
      errors: {
        form: "Ce contact a été modifié entre-temps : rien n'a été changé. Vérifie sa fiche, puis recommence.",
      },
    });
    expect(await camille(id)).toEqual(changed);

    expect(
      await service.updateContact(id, changed!.version, fiche),
    ).toMatchObject({ ok: true });
  },
);

/** Comme si la base avait été modifiée à la main, ou l'étape retirée du code. */
async function addWithUnknownStage(): Promise<number> {
  const id = await addCamille();
  const { getDatabase } = await import("@/data/client");
  await getDatabase().execute({
    sql: "update contacts set stage = 'ancienne' where id = ?",
    args: [id],
  });
  return id;
}

test("une étape inconnue en base n'empêche pas d'afficher la liste", async () => {
  await addWithUnknownStage();
  await service.addContact({ name: "Sacha", company: "" });
  expect(await service.getContacts()).toMatchObject([
    { name: "Sacha", stage: "to_contact" },
    { name: "Camille", stage: null },
  ]);
});

test("dans le pipeline, une étape inconnue est signalée à part, sauf si le contact est perdu", async () => {
  const id = await addWithUnknownStage();
  let pipeline = arrangePipeline(await service.getContacts());
  expect(pipeline.unknown).toMatchObject([{ id }]);
  expect(pipeline.columns.flatMap(({ contacts }) => contacts)).toEqual([]);

  await move(id, "lost");
  pipeline = arrangePipeline(await service.getContacts());
  expect(pipeline.unknown).toEqual([]);
  expect(pipeline.lost).toMatchObject([{ id }]);
});

test("une étape inconnue en base se corrige dans la fiche", async () => {
  const id = await addWithUnknownStage();
  expect(await update(id, { ...fiche, stage: "meeting" })).toMatchObject({ ok: true });
  expect(await camille(id)).toMatchObject({ stage: "meeting" });
});

test("un contact à l'étape inconnue peut être perdu, et sa fiche reste modifiable", async () => {
  const id = await addWithUnknownStage();
  await move(id, "lost");
  expect(await update(id, fiche)).toMatchObject({ ok: true });
  expect(await camille(id)).toMatchObject({
    email: fiche.email,
    stage: null,
    lost: true,
  });
});

async function addPlanned(followUp: string, stage = "meeting") {
  const id = await addCamille();
  await update(id, { ...fiche, stage, followUp });
  return (await service.getContact(String(id)))!;
}

test("un contact se déplace vers toute étape, même en arrière, et garde sa relance", async () => {
  const contact = await addPlanned("2026-12-28");
  for (const stage of ["to_contact", "proposal"]) {
    const { version } = (await service.getContact(String(contact.id)))!;
    expect(
      await service.moveContactTo(contact.id, version, stage),
    ).toMatchObject({ ok: true });
    expect(await service.getContact(String(contact.id))).toMatchObject({
      stage,
      lost: false,
      followUp: "2026-12-28",
    });
  }
});

test.each([
  ["signed", { stage: "signed", lost: false }],
  ["lost", { stage: "meeting", lost: true }],
])("déplacer vers %s efface la relance", async (target, expected) => {
  const { id, version } = await addPlanned("2026-12-28");
  await service.moveContactTo(id, version, target);
  expect(await service.getContact(String(id))).toMatchObject({
    ...expected,
    followUp: null,
  });
});

test("un contact perdu déplacé vers une étape est rouvert à cette étape", async () => {
  const { id } = await addPlanned("2026-12-28");
  await move(id, "lost");
  const { version } = (await service.getContact(String(id)))!;
  await service.moveContactTo(id, version, "contacted");
  expect(await service.getContact(String(id))).toMatchObject({
    stage: "contacted",
    lost: false,
    followUp: null,
  });
});

test.each([
  ["inconnue", "Cette étape n'existe pas."],
  ["", "Cette étape n'existe pas."],
])("une cible %j est refusée", async (target, error) => {
  const contact = await addPlanned("2026-12-28");
  expect(
    await service.moveContactTo(contact.id, contact.version, target),
  ).toEqual({ ok: false, error });
  expect(await service.getContact(String(contact.id))).toEqual(contact);
});

test("un contact signé ne peut pas être perdu", async () => {
  const contact = await addPlanned("", "signed");
  expect(
    await service.moveContactTo(contact.id, contact.version, "lost"),
  ).toEqual({ ok: false, error: "Ce déplacement n'est pas possible." });
  expect(await service.getContact(String(contact.id))).toEqual(contact);
});

test("déplacer un contact modifié ou supprimé entre-temps n'écrit rien", async () => {
  const contact = await addPlanned("2026-12-28");
  await move(contact.id, "proposal");
  const changed = await service.getContact(String(contact.id));
  expect(
    await service.moveContactTo(contact.id, contact.version, "contacted"),
  ).toEqual({
    ok: false,
    error: expect.stringContaining("modifié entre-temps"),
  });
  expect(await service.getContact(String(contact.id))).toEqual(changed);

  await service.removeContact(contact.id);
  expect(
    await service.moveContactTo(contact.id, contact.version, "contacted"),
  ).toEqual({ ok: false, error: "Ce contact n'existe plus." });
});

test("annuler un déplacement rend l'étape et la relance, même en retard", async () => {
  const contact = await addPlanned("2026-12-28");
  // Cinq jours après la date prévue.
  vi.setSystemTime(new Date("2027-01-02T11:00:00Z"));
  const moved = await service.moveContactTo(
    contact.id,
    contact.version,
    "lost",
  );
  if (!moved.ok) throw new Error(moved.error);
  expect(await service.undoChange(contact.id, moved.undo)).toMatchObject({ ok: true });
  expect(await service.getContact(String(contact.id))).toMatchObject({
    stage: "meeting",
    lost: false,
    followUp: "2026-12-28",
  });
});

test("annuler n'écrase pas un changement fait après le déplacement", async () => {
  const contact = await addPlanned("2026-12-28");
  const moved = await service.moveContactTo(
    contact.id,
    contact.version,
    "contacted",
  );
  if (!moved.ok) throw new Error(moved.error);
  await move(contact.id, "meeting");
  expect(await service.undoChange(contact.id, moved.undo)).toMatchObject({
    ok: false,
  });
  expect(await service.getContact(String(contact.id))).toMatchObject({
    stage: "meeting",
  });
});

test.each([
  { stage: "inconnue", lost: false, followUp: null },
  { stage: "signed", lost: false, followUp: "2026-12-28" },
  { stage: "meeting", lost: true, followUp: "2026-12-28" },
  { stage: "meeting", lost: false, followUp: "2026-02-30" },
])("annuler vers un état impossible est refusé : %o", async (before) => {
  const contact = await addPlanned("2026-12-28");
  expect(
    await service.undoChange(contact.id, { ...contact, ...before }),
  ).toMatchObject({ ok: false });
  expect(await service.getContact(String(contact.id))).toEqual(contact);
});

test("annuler vers un email mal formé est refusé", async () => {
  const contact = await addPlanned("2026-12-28");
  expect(
    await service.undoChange(contact.id, {
      ...contact,
      stage: "meeting",
      email: "pas un email",
    }),
  ).toEqual({ ok: false, error: "L'email n'est pas valide." });
  expect(await service.getContact(String(contact.id))).toEqual(contact);
});

test("un ancien email mal formé, inchangé, n'empêche pas d'annuler le reste", async () => {
  const id = await addCamille();
  const { getDatabase } = await import("@/data/client");
  await getDatabase().execute({
    sql: "update contacts set email = 'pas un email' where id = ?",
    args: [id],
  });
  const before = await camille(id);
  const changed = await update(id, { name: "Alix" });
  if (!changed.ok) throw new Error("refusé");
  expect(await service.undoChange(id, changed.undo)).toEqual({ ok: true });
  expect(await camille(id)).toEqual({ ...before, version: 3 });
});

test("annuler une relance faite la rend à sa date, même en retard", async () => {
  const id = await addWithFollowUp("Camille", "2026-12-20");
  const done = await complete(id, "2026-12-30");
  if (!done.ok) throw new Error(done.error);
  expect(await service.undoChange(id, done.undo)).toMatchObject({ ok: true });
  expect(await camille(id)).toMatchObject({ followUp: "2026-12-20" });
});

test("un contact sans relance n'a rien à marquer comme fait", async () => {
  const id = await addCamille();
  expect(await complete(id, "2026-12-30")).toMatchObject({ ok: false });
  expect(await camille(id)).toMatchObject({ followUp: null });
});

test("un seul champ se modifie sans toucher aux autres", async () => {
  const { id, version } = await addPlanned("2026-12-28");
  expect(
    await service.updateContact(id, version, { phone: " 01 99 00 56 78 " }),
  ).toMatchObject({ ok: true });
  expect(await camille(id)).toMatchObject({
    ...fiche,
    phone: "01 99 00 56 78",
    stage: "meeting",
    followUp: "2026-12-28",
  });
});

test("annuler un champ modifié rend la valeur d'avant, même à une étape inconnue", async () => {
  const id = await addWithUnknownStage();
  const before = await camille(id);
  const changed = await update(id, { name: "Alix", company: "" });
  if (!changed.ok) throw new Error("refusé");
  expect(await camille(id)).toMatchObject({ name: "Alix", company: null });
  expect(await service.undoChange(id, changed.undo)).toEqual({ ok: true });
  expect(await camille(id)).toEqual({ ...before, version: 3 });
});

test("un contact s'ajoute avec ses coordonnées et sa première relance", async () => {
  expect(
    await service.addContact({
      ...fiche,
      email: " camille@example.com ",
      followUp: "2026-12-28",
    }),
  ).toEqual({ ok: true });
  expect(await service.getContacts()).toMatchObject([
    { ...fiche, stage: "to_contact", followUp: "2026-12-28", version: 1 },
  ]);
});

test("un ajout signale toutes ses erreurs et n'enregistre rien", async () => {
  expect(
    await service.addContact({
      name: " ",
      company: "",
      email: "camille@",
      followUp: "2026-12-22",
    }),
  ).toEqual({
    ok: false,
    errors: {
      name: "Le nom est obligatoire.",
      email: "L'email n'est pas valide.",
      followUp: "La date de relance est déjà passée.",
    },
  });
  expect(await service.getContacts()).toEqual([]);
});

test("un contact supprimé revient avec toutes ses données, une seule fois", async () => {
  const contact = await addPlanned("2026-12-28", "proposal");
  await service.addContact({ name: "Sacha", company: "" });
  // Sa relance est passée entre-temps : elle revient quand même.
  vi.setSystemTime(new Date("2027-01-02T11:00:00Z"));
  const removed = (await service.removeContact(contact.id))!;
  expect(await camille(contact.id)).toBeNull();

  expect(await service.restoreContact(removed)).toEqual({ ok: true });
  expect(await camille(contact.id)).toEqual({
    ...contact,
    version: contact.version + 1,
  });
  expect(await service.restoreContact(removed)).toMatchObject({ ok: false });
  expect(await service.getContacts()).toHaveLength(2);
});

test("supprimer un contact absent ne donne rien à annuler", async () => {
  expect(await service.removeContact(999)).toBeNull();
});

test.each([
  { name: " " },
  { lost: true, followUp: "2026-12-28" },
  { followUp: "2026-02-30" },
  { email: "pas un email" },
  { stage: "nimporte" },
  { createdAt: "" },
  { createdAt: "hier" },
  { createdAt: "2026-02-30 10:00:00" },
  { createdAt: "2026-12-23 25:00:00" },
  { createdAt: `2026-12-23 10:00:00${" ".repeat(1000)}` },
  ...[0, -1, 1.5, NaN, 2 ** 53 - 1, 2 ** 53].flatMap((number) => [
    { id: number },
    { version: number },
  ]),
])("remettre un contact impossible est refusé : %o", async (changes) => {
  const { id } = await addPlanned("2026-12-28");
  const removed = (await service.removeContact(id))!;
  expect(
    await service.restoreContact({ ...removed, ...changes }),
  ).toMatchObject({ ok: false });
  expect(await service.getContacts()).toEqual([]);
});

test("remettre un contact sous un identifiant jamais attribué est refusé", async () => {
  const { id } = await addPlanned("2026-12-28");
  const removed = (await service.removeContact(id))!;
  expect(
    await service.restoreContact({ ...removed, id: id + 1 }),
  ).toMatchObject({ ok: false });
  expect(await service.getContacts()).toEqual([]);
});

// Une fois le contact supprimé, rien ne prouve que cette étape venait de la base.
test("un contact supprimé à une étape déjà inconnue en base n'est pas remis", async () => {
  const removed = (await service.removeContact(await addWithUnknownStage()))!;
  expect(await service.restoreContact(removed)).toEqual({
    ok: false,
    error: "Cette étape n'existe pas.",
  });
  expect(await service.getContacts()).toEqual([]);
});

/** Un email valide de `length` caractères. */
const emailOf = (length: number) =>
  `${"a".repeat(length - "@example.com".length)}@example.com`;

const longest = {
  name: "n".repeat(200),
  company: "e".repeat(200),
  email: emailOf(254),
  phone: "0".repeat(30),
};

const tooLong = [
  {
    field: "name",
    value: "n".repeat(201),
    error: "Le nom est trop long : 200 caractères au plus.",
  },
  {
    field: "company",
    value: "e".repeat(201),
    error: "L'entreprise est trop longue : 200 caractères au plus.",
  },
  {
    field: "email",
    value: emailOf(255),
    error: "L'email est trop long : 254 caractères au plus.",
  },
  {
    field: "phone",
    value: "0".repeat(31),
    error: "Le téléphone est trop long : 30 caractères au plus.",
  },
];

test("des champs à la longueur maximale sont acceptés partout", async () => {
  expect(await service.addContact(longest)).toEqual({ ok: true });
  const [{ id }] = await service.getContacts();
  expect(await camille(id)).toMatchObject(longest);

  const changed = await update(id, fiche);
  if (!changed.ok) throw new Error("refusé");
  expect(await service.undoChange(id, changed.undo)).toEqual({ ok: true });
  expect(await update(id, longest)).toMatchObject({ ok: true });
  const removed = (await service.removeContact(id))!;
  expect(await service.restoreContact(removed)).toEqual({ ok: true });
  expect(await camille(id)).toMatchObject(longest);
});

test.each(tooLong)(
  "un champ trop long est refusé partout : $field",
  async ({ field, value, error }) => {
    const input = { ...fiche, [field]: value };
    expect(await service.addContact(input)).toEqual({
      ok: false,
      errors: { [field]: error },
    });
    expect(await service.getContacts()).toEqual([]);

    const contact = await addPlanned("2026-12-28");
    const { id } = contact;
    expect(await update(id, { [field]: value })).toEqual({
      ok: false,
      errors: { [field]: error },
    });
    expect(
      await service.undoChange(id, {
        ...contact,
        stage: "meeting",
        [field]: value,
      }),
    ).toEqual({ ok: false, error });
    expect(await camille(id)).toEqual(contact);

    const removed = (await service.removeContact(id))!;
    expect(
      await service.restoreContact({ ...removed, [field]: value }),
    ).toEqual({ ok: false, error });
    expect(await service.getContacts()).toEqual([]);
  },
);

test("un ancien champ trop long, inchangé, n'empêche pas de modifier ni d'annuler le reste", async () => {
  const id = await addCamille();
  const { getDatabase } = await import("@/data/client");
  await getDatabase().execute({
    sql: "update contacts set company = ? where id = ?",
    args: ["e".repeat(201), id],
  });
  const before = await camille(id);
  const changed = await update(id, { name: "Alix" });
  if (!changed.ok) throw new Error("refusé");
  expect(await service.undoChange(id, changed.undo)).toEqual({ ok: true });
  expect(await camille(id)).toEqual({ ...before, version: 3 });
});
