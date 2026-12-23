import type { Client, Row } from "@libsql/client";
import { getDatabase } from "./client";
import { ensureSchema } from "./schema";

export type ContactRow = {
  id: number;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
};

const COLUMNS = "id, name, company, email, phone";

function toContact({ id, name, company, email, phone }: Row): ContactRow {
  return {
    id: Number(id),
    name: String(name),
    company: company === null ? null : String(company),
    email: email === null ? null : String(email),
    phone: phone === null ? null : String(phone),
  };
}

export async function insertContact(
  contact: Pick<ContactRow, "name" | "company">,
  database: Client = getDatabase(),
): Promise<void> {
  await ensureSchema(database);
  await database.execute({
    sql: "insert into contacts (name, company) values (?, ?)",
    args: [contact.name, contact.company],
  });
}

/** Du plus récent au plus ancien. */
export async function listContacts(
  database: Client = getDatabase(),
): Promise<ContactRow[]> {
  await ensureSchema(database);
  const { rows } = await database.execute(
    `select ${COLUMNS} from contacts order by id desc`,
  );
  return rows.map(toContact);
}

export async function findContact(
  id: number,
  database: Client = getDatabase(),
): Promise<ContactRow | null> {
  await ensureSchema(database);
  const { rows } = await database.execute({
    sql: `select ${COLUMNS} from contacts where id = ?`,
    args: [id],
  });
  return rows.length > 0 ? toContact(rows[0]) : null;
}

/** Renvoie `false` si le contact n'existe pas. */
export async function saveContact(
  contact: ContactRow,
  database: Client = getDatabase(),
): Promise<boolean> {
  await ensureSchema(database);
  const { rowsAffected } = await database.execute({
    sql: "update contacts set name = ?, company = ?, email = ?, phone = ? where id = ?",
    args: [
      contact.name,
      contact.company,
      contact.email,
      contact.phone,
      contact.id,
    ],
  });
  return rowsAffected > 0;
}

export async function deleteContact(
  id: number,
  database: Client = getDatabase(),
): Promise<void> {
  await ensureSchema(database);
  await database.execute({
    sql: "delete from contacts where id = ?",
    args: [id],
  });
}
