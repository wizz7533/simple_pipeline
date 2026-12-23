import type { Client } from "@libsql/client";
import { getDatabase } from "./client";

export type ContactRow = { id: number; name: string; company: string | null };

const tables = new WeakMap<Client, Promise<unknown>>();

// Table créée à la première requête de chaque client, jamais au build.
async function ensureTable(database: Client): Promise<void> {
  let ready = tables.get(database);
  if (!ready) {
    ready = database.execute(`
      create table if not exists contacts (
        id integer primary key autoincrement,
        name text not null,
        company text,
        created_at text not null default current_timestamp
      )
    `);
    tables.set(database, ready);
    // Après un échec, la requête suivante réessaie.
    ready.catch(() => tables.delete(database));
  }
  await ready;
}

export async function insertContact(
  contact: Omit<ContactRow, "id">,
  database: Client = getDatabase(),
): Promise<void> {
  await ensureTable(database);
  await database.execute({
    sql: "insert into contacts (name, company) values (?, ?)",
    args: [contact.name, contact.company],
  });
}

/** Du plus récent au plus ancien. */
export async function listContacts(
  database: Client = getDatabase(),
): Promise<ContactRow[]> {
  await ensureTable(database);
  const { rows } = await database.execute(
    "select id, name, company from contacts order by id desc",
  );
  return rows.map(({ id, name, company }) => ({
    id: Number(id),
    name: String(name),
    company: company === null ? null : String(company),
  }));
}

export async function deleteContact(
  id: number,
  database: Client = getDatabase(),
): Promise<void> {
  await ensureTable(database);
  await database.execute({
    sql: "delete from contacts where id = ?",
    args: [id],
  });
}
