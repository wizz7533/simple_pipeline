import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Client } from "@libsql/client";
import { afterEach, beforeEach, expect, test } from "vitest";
import { openDatabase } from "@/data/client";
import {
  deleteContact,
  insertContact,
  listContacts,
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
    },
  ]);

  // À la réouverture, les migrations déjà faites ne sont pas rejouées.
  const phone = "01 99 00 12 34";
  await saveContact(
    { ...camille, email: null, phone, followUp: null },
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
