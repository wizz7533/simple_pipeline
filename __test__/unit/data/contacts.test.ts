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
  restoreContact,
  saveContact,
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
    {
      ...camille,
      email: null,
      phone,
      lost: false,
      followUp: null,
      version: 1,
    },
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

test("un contact perdu et son étape sont conservés après réouverture de la base", async () => {
  await insertContact(
    { name: "Camille", company: null, stage: "meeting" },
    database,
  );
  const contact = (await findContact(1, database))!;
  await saveContact({ ...contact, lost: true }, database);
  database.close();
  database = openDatabase(url);
  expect(await findContact(1, database)).toMatchObject({
    stage: "meeting",
    lost: true,
  });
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

test("l'étape, l'état et la relance s'enregistrent ensemble, sauf si la version a changé", async () => {
  await insertContact(
    { name: "Camille", company: null, stage: "to_contact" },
    database,
  );
  const opened = (await findContact(1, database))!;
  const placed = {
    ...opened,
    stage: "proposal",
    lost: true,
    followUp: "2026-12-28",
  };
  expect(await saveContact(placed, database)).toBe(true);
  expect(await findContact(1, database)).toEqual({ ...placed, version: 2 });
  expect(await saveContact({ ...placed, stage: "signed" }, database)).toBe(
    false,
  );
  expect(await findContact(1, database)).toMatchObject({ stage: "proposal" });
});

test("un contact complet s'ajoute en une fois", async () => {
  const contact = {
    name: "Camille",
    company: "Atelier",
    email: "camille@example.com",
    phone: "01 99 00 12 34",
    stage: "to_contact",
    followUp: "2026-12-28",
  };
  await insertContact(contact, database);
  expect(await findContact(1, database)).toMatchObject(contact);
});

test("un contact supprimé est rendu tel quel, avec sa date de création", async () => {
  await insertContact(
    { name: "Camille", company: "Atelier", stage: "meeting" },
    database,
  );
  await database.execute(
    "update contacts set created_at = '2026-01-02 03:04:05'",
  );
  const before = (await findContact(1, database))!;
  const removed = (await deleteContact(1, database))!;
  expect(removed).toEqual({ ...before, createdAt: "2026-01-02 03:04:05" });
  expect(await deleteContact(1, database)).toBeNull();

  expect(await restoreContact(removed, database)).toBe(true);
  expect(await findContact(1, database)).toEqual(before);
  const { rows } = await database.execute("select created_at from contacts");
  expect(rows[0].created_at).toBe("2026-01-02 03:04:05");
});

test("remettre un contact n'écrase pas celui qui a son identifiant", async () => {
  await insertContact(
    { name: "Camille", company: null, stage: "to_contact" },
    database,
  );
  const contact = (await findContact(1, database))!;
  expect(
    await restoreContact(
      { ...contact, name: "Périmé", createdAt: "2026-01-02 03:04:05" },
      database,
    ),
  ).toBe(false);
  expect(await findContact(1, database)).toEqual(contact);
});

test("remettre un contact sous un identifiant jamais attribué n'écrit rien", async () => {
  await insertContact(
    { name: "Camille", company: null, stage: "to_contact" },
    database,
  );
  const removed = (await deleteContact(1, database))!;
  expect(await restoreContact({ ...removed, id: 2 }, database)).toBe(false);
  expect(await listContacts(database)).toEqual([]);
  expect(await restoreContact(removed, database)).toBe(true);
});
