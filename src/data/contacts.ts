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
  /** AAAA-MM-JJ */
  followUp: string | null;
  /** Augmente à chaque modification. */
  version: number;
};

const COLUMNS = "id, name, company, email, phone, stage, lost, follow_up, version";

function toContact({
  id,
  name,
  company,
  email,
  phone,
  stage,
  lost,
  follow_up: followUp,
  version,
}: Row): ContactRow {
  return {
    id: Number(id),
    name: String(name),
    company: company === null ? null : String(company),
    email: email === null ? null : String(email),
    phone: phone === null ? null : String(phone),
    stage: String(stage),
    lost: Number(lost) === 1,
    followUp: followUp === null ? null : String(followUp),
    version: Number(version),
  };
}

type NewContact = Pick<ContactRow, "name" | "company" | "stage"> &
  Partial<Pick<ContactRow, "email" | "phone" | "followUp">>;

export async function insertContact(
  { name, company, stage, email, phone, followUp }: NewContact,
  database: Client = getDatabase(),
): Promise<void> {
  await ensureSchema(database);
  await database.execute({
    sql: `insert into contacts (name, company, email, phone, stage, follow_up)
      values (?, ?, ?, ?, ?, ?)`,
    args: [name, company, email ?? null, phone ?? null, stage, followUp ?? null],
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

/** Relances prévues au plus tard à `date`, la plus ancienne en premier. */
export async function listContactsToFollowUp(
  date: string,
  database: Client = getDatabase(),
): Promise<ContactRow[]> {
  await ensureSchema(database);
  const { rows } = await database.execute({
    sql: `select ${COLUMNS} from contacts
      where follow_up <= ? order by follow_up, id`,
    args: [date],
  });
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

/** Renvoie `false` si le contact n'existe plus ou n'est plus à cette version. */
export async function saveContact(
  contact: ContactRow,
  database: Client = getDatabase(),
): Promise<boolean> {
  await ensureSchema(database);
  const { rowsAffected } = await database.execute({
    sql: `update contacts
      set name = ?, company = ?, email = ?, phone = ?, stage = ?, lost = ?,
        follow_up = ?, version = version + 1
      where id = ? and version = ?`,
    args: [
      contact.name,
      contact.company,
      contact.email,
      contact.phone,
      contact.stage,
      contact.lost ? 1 : 0,
      contact.followUp,
      contact.id,
      contact.version,
    ],
  });
  return rowsAffected > 0;
}

/** Un contact supprimé, avec tout ce qu'il faut pour le remettre. */
export type RemovedContact = ContactRow & { createdAt: string };

/** Renvoie le contact supprimé, ou `null` s'il n'existait plus. */
export async function deleteContact(
  id: number,
  database: Client = getDatabase(),
): Promise<RemovedContact | null> {
  await ensureSchema(database);
  const { rows } = await database.execute({
    sql: `delete from contacts where id = ? returning ${COLUMNS}, created_at`,
    args: [id],
  });
  if (rows.length === 0) return null;
  return { ...toContact(rows[0]), createdAt: String(rows[0].created_at) };
}

/**
 * Remet le contact avec son identifiant. Renvoie `false` si cet identifiant est
 * déjà pris, ou n'a jamais été attribué : un identifiant trop grand décalerait
 * tous les suivants.
 */
export async function restoreContact(
  contact: RemovedContact,
  database: Client = getDatabase(),
): Promise<boolean> {
  await ensureSchema(database);
  const { rowsAffected } = await database.execute({
    sql: `insert into contacts (${COLUMNS}, created_at)
      select ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
      where exists (
        select 1 from sqlite_sequence where name = 'contacts' and seq >= ?
      )
      on conflict (id) do nothing`,
    args: [
      contact.id,
      contact.name,
      contact.company,
      contact.email,
      contact.phone,
      contact.stage,
      contact.lost ? 1 : 0,
      contact.followUp,
      contact.version,
      contact.createdAt,
      contact.id,
    ],
  });
  return rowsAffected > 0;
}
