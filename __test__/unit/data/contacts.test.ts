import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Client } from "@libsql/client";
import { afterEach, beforeEach, expect, test } from "vitest";
import { openDatabase } from "@/data/client";
import {
  deleteContact,
  findContact,
  insertContact,
  listContacts,
  listContactsToFollowUp,
  moveContact,
  placeContact,
  replaceFollowUp,
  saveContact,
  setContactLost,
} from "@/data/contacts";

let dir: string;
let url: string;
let database: Client;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "simple-pipeline-"));
  url = `file:${join(dir, "test.db")}`;
  database = openDatabase(url);
});

afterEach(() => {
  database.close();
  rmSync(dir, { recursive: true, force: true });
});

test("les contacts sont conservés après réouverture de la base", async () => {
  await insertContact(
    { name: "Camille", company: null, stage: "to_contact" },
    database,
  );
  database.close();
  database = openDatabase(url);
  expect(await listContacts(database)).toEqual([
    {
      id: 1,
      name: "Camille",
      company: null,
      email: null,
      phone: null,
      stage: "to_contact",
      lost: false,
      followUp: null,
      version: 1,
    },
  ]);
});

test("les valeurs sont liées, pas interprétées comme du SQL", async () => {
  const name = "Robert'); drop table contacts;--";
  await insertContact(
    { name, company: "L'Atelier", stage: "to_contact" },
    database,
  );
  expect(await listContacts(database)).toMatchObject([
    { name, company: "L'Atelier" },
  ]);
});

test("la liste va du plus récent au plus ancien", async () => {
  for (const name of ["Zoé", "Alix", "Morgan"]) {
    await insertContact({ name, company: null, stage: "to_contact" }, database);
  }
  const names = (await listContacts(database)).map(({ name }) => name);
  expect(names).toEqual(["Morgan", "Alix", "Zoé"]);
});

test("supprimer un contact ne touche pas aux autres", async () => {
  for (const name of ["Zoé", "Alix", "Morgan"]) {
    await insertContact({ name, company: null, stage: "to_contact" }, database);
  }
  await deleteContact(2, database);
  const names = (await listContacts(database)).map(({ name }) => name);
  expect(names).toEqual(["Morgan", "Zoé"]);
});

test("un identifiant supprimé n'est pas réattribué", async () => {
  await insertContact(
    { name: "Camille", company: null, stage: "to_contact" },
    database,
  );
  await deleteContact(1, database);
  await insertContact(
    { name: "Sacha", company: null, stage: "to_contact" },
    database,
  );
  expect(await listContacts(database)).toMatchObject([{ id: 2 }]);
});

test("une base du lot 1 est migrée : ses contacts sont à la première étape", async () => {
  await database.execute(`
    create table contacts (
      id integer primary key autoincrement,
      name text not null,
      company text,
      created_at text not null default current_timestamp
    )
  `);
  await database.execute("insert into contacts (name) values ('Camille')");
  const camille = {
    id: 1,
    name: "Camille",
    company: null,
    stage: "to_contact",
  };
  expect(await listContacts(database)).toEqual([
    {
      ...camille,
      email: null,
      phone: null,
      lost: false,
      followUp: null,
      version: 1,
    },
  ]);

  // À la réouverture, les migrations déjà faites ne sont pas rejouées.
  const phone = "01 99 00 12 34";
  await saveContact(
    { ...camille, email: null, phone, followUp: null, version: 1 },
    database,
  );
  database.close();
  database = openDatabase(url);
  expect(await listContacts(database)).toMatchObject([{ phone }]);
});

test("des premières requêtes simultanées ne migrent qu'une fois", async () => {
  expect(
    await Promise.all([listContacts(database), listContacts(database)]),
  ).toEqual([[], []]);
});

test("une version dépassée n'écrase pas le contact", async () => {
  await insertContact(
    { name: "Camille", company: null, stage: "to_contact" },
    database,
  );
  const [opened] = await listContacts(database);
  expect(await saveContact({ ...opened, name: "Alix" }, database)).toBe(true);
  expect(await saveContact({ ...opened, name: "Périmé" }, database)).toBe(false);
  expect(await listContacts(database)).toMatchObject([
    { name: "Alix", version: opened.version + 1 },
  ]);
});

test("l'email et le téléphone enregistrés sont relus, sans toucher aux autres contacts", async () => {
  for (const name of ["Camille", "Sacha"]) {
    await insertContact({ name, company: null, stage: "to_contact" }, database);
  }
  const coordinates = { email: "camille@example.com", phone: "01 99 00 12 34" };
  const camille = (await findContact(1, database))!;
  await saveContact({ ...camille, ...coordinates }, database);

  expect(await findContact(1, database)).toMatchObject(coordinates);
  expect(await findContact(2, database)).toMatchObject({
    name: "Sacha",
    email: null,
    phone: null,
  });
});

test("un téléphone effacé est relu comme absent", async () => {
  await insertContact(
    { name: "Camille", company: null, stage: "to_contact" },
    database,
  );
  const phone = "01 99 00 12 34";
  await saveContact({ ...(await findContact(1, database))!, phone }, database);
  const filled = (await findContact(1, database))!;
  expect(filled.phone).toBe(phone);

  await saveContact({ ...filled, phone: null }, database);
  expect(await findContact(1, database)).toMatchObject({ phone: null });
});

test("un contact absent est renvoyé comme `null`", async () => {
  expect(await findContact(999, database)).toBeNull();
});

test("un contact n'avance que depuis l'étape attendue", async () => {
  await insertContact(
    { name: "Camille", company: null, stage: "meeting" },
    database,
  );
  const keep = { keepFollowUp: true };
  await moveContact(1, "contacted", "meeting", keep, database);
  expect(await findContact(1, database)).toMatchObject({ version: 1 });
  await moveContact(1, "meeting", "proposal", keep, database);
  expect(await findContact(1, database)).toMatchObject({ stage: "proposal" });
});

test("un contact perdu et son étape sont conservés après réouverture de la base", async () => {
  await insertContact(
    { name: "Camille", company: null, stage: "meeting" },
    database,
  );
  await setContactLost(1, true, database);
  database.close();
  database = openDatabase(url);
  expect(await findContact(1, database)).toMatchObject({
    stage: "meeting",
    lost: true,
  });
});

test("rouvrir un contact déjà ouvert ne change rien", async () => {
  await insertContact(
    { name: "Camille", company: null, stage: "meeting" },
    database,
  );
  const contact = (await findContact(1, database))!;
  await saveContact({ ...contact, followUp: "2026-12-28" }, database);
  const before = await findContact(1, database);
  await setContactLost(1, false, database);
  expect(await findContact(1, database)).toEqual(before);
});

/** Ajoute un contact, seul en base, avec une relance. */
async function insertWithFollowUp(followUp: string) {
  await insertContact(
    { name: "Camille", company: null, stage: "proposal" },
    database,
  );
  const contact = (await findContact(1, database))!;
  await saveContact({ ...contact, followUp }, database);
}

test("une relance enregistrée est relue, puis effacée", async () => {
  await insertWithFollowUp("2026-12-28");
  const planned = (await findContact(1, database))!;
  expect(planned.followUp).toBe("2026-12-28");
  await saveContact({ ...planned, followUp: null }, database);
  expect(await findContact(1, database)).toMatchObject({ followUp: null });
});

test.each<[string, () => Promise<void>]>([
  ["perdre un contact", () => setContactLost(1, true, database)],
  [
    "l'avancer sans garder sa relance",
    () =>
      moveContact(1, "proposal", "signed", { keepFollowUp: false }, database),
  ],
])("%s efface sa relance en base", async (_, change) => {
  await insertWithFollowUp("2026-12-28");
  await change();
  expect(await findContact(1, database)).toMatchObject({ followUp: null });
});

test("seules les relances prévues au plus tard à la date donnée sont lues, dans l'ordre", async () => {
  const planned: [string, string | null][] = [
    ["Du jour", "2026-12-23"],
    ["À venir", "2026-12-24"],
    ["Sans relance", null],
    ["En retard", "2026-11-30"],
    ["Du jour aussi", "2026-12-23"],
  ];
  for (const [index, [name, followUp]] of planned.entries()) {
    await insertContact({ name, company: null, stage: "to_contact" }, database);
    const contact = (await findContact(index + 1, database))!;
    await saveContact({ ...contact, followUp }, database);
  }
  const due = await listContactsToFollowUp("2026-12-23", database);
  expect(due.map(({ name }) => name)).toEqual([
    "En retard",
    "Du jour",
    "Du jour aussi",
  ]);
});

test("une relance n'est remplacée que si elle n'a pas changé", async () => {
  await insertWithFollowUp("2026-12-28");
  await replaceFollowUp(1, "2026-12-20", null, database);
  expect(await findContact(1, database)).toMatchObject({
    followUp: "2026-12-28",
  });
  await replaceFollowUp(1, "2026-12-28", "2027-01-04", database);
  expect(await findContact(1, database)).toMatchObject({
    followUp: "2027-01-04",
  });
});

test("un contact placé change d'étape, d'état et de relance, sauf si sa version a changé", async () => {
  await insertContact(
    { name: "Camille", company: null, stage: "to_contact" },
    database,
  );
  const place = {
    id: 1,
    version: 1,
    stage: "proposal",
    lost: true,
    followUp: "2026-12-28",
  };
  expect(await placeContact(place, database)).toBe(true);
  expect(await findContact(1, database)).toMatchObject({
    ...place,
    name: "Camille",
    version: 2,
  });

  expect(await placeContact({ ...place, stage: "signed" }, database)).toBe(
    false,
  );
  expect(await findContact(1, database)).toMatchObject({ stage: "proposal" });
});
