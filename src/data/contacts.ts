import type { Client, Row } from "@libsql/client";
import { getDatabase } from "./client";
import { ensureSchema } from "./schema";

export type ContactRow = {
  id: number;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  stage: string;
  lost: boolean;
};

const COLUMNS = "id, name, company, email, phone, stage, lost";

function toContact({
  id,
  name,
  company,
  email,
  phone,
  stage,
  lost,
}: Row): ContactRow {
  return {
    id: Number(id),
    name: String(name),
    company: company === null ? null : String(company),
    email: email === null ? null : String(email),
    phone: phone === null ? null : String(phone),
    stage: String(stage),
    lost: Number(lost) === 1,
  };
}

export async function insertContact(
  contact: Pick<ContactRow, "name" | "company" | "stage">,
  database: Client = getDatabase(),
): Promise<void> {
  await ensureSchema(database);
  await database.execute({
    sql: "insert into contacts (name, company, stage) values (?, ?, ?)",
    args: [contact.name, contact.company, contact.stage],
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
  contact: Omit<ContactRow, "lost">,
  database: Client = getDatabase(),
): Promise<boolean> {
  await ensureSchema(database);
  const { rowsAffected } = await database.execute({
    sql: "update contacts set name = ?, company = ?, email = ?, phone = ?, stage = ? where id = ?",
    args: [
      contact.name,
      contact.company,
      contact.email,
      contact.phone,
      contact.stage,
      contact.id,
    ],
  });
  return rowsAffected > 0;
}

/** Sans effet si le contact n'est plus à l'étape `from`, ou s'il est perdu. */
export async function moveContact(
  id: number,
  from: string,
  to: string,
  database: Client = getDatabase(),
): Promise<void> {
  await ensureSchema(database);
  await database.execute({
    sql: "update contacts set stage = ? where id = ? and stage = ? and lost = 0",
    args: [to, id, from],
  });
}

export async function setContactLost(
  id: number,
  lost: boolean,
  database: Client = getDatabase(),
): Promise<void> {
  await ensureSchema(database);
  await database.execute({
    sql: "update contacts set lost = ? where id = ?",
    args: [lost ? 1 : 0, id],
  });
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
