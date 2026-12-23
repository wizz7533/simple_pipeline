import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Client } from "@libsql/client";
import { afterEach, beforeEach, expect, test } from "vitest";
import { openDatabase } from "@/data/client";
import { deleteContact, insertContact, listContacts } from "@/data/contacts";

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
  await insertContact({ name: "Camille", company: null }, database);
  database.close();
  database = openDatabase(url);
  expect(await listContacts(database)).toEqual([
    { id: 1, name: "Camille", company: null },
  ]);
});

test("les valeurs sont liées, pas interprétées comme du SQL", async () => {
  const name = "Robert'); drop table contacts;--";
  await insertContact({ name, company: "L'Atelier" }, database);
  expect(await listContacts(database)).toMatchObject([
    { name, company: "L'Atelier" },
  ]);
});

test("un identifiant supprimé n'est pas réattribué", async () => {
  await insertContact({ name: "Camille", company: null }, database);
  await deleteContact(1, database);
  await insertContact({ name: "Sacha", company: null }, database);
  expect(await listContacts(database)).toMatchObject([{ id: 2 }]);
});
