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
  contact: Omit<ContactRow, "lost">,
  database: Client = getDatabase(),
): Promise<boolean> {
  await ensureSchema(database);
  const { rowsAffected } = await database.execute({
    sql: `update contacts
      set name = ?, company = ?, email = ?, phone = ?, stage = ?, follow_up = ?,
        version = version + 1
      where id = ? and version = ?`,
    args: [
      contact.name,
      contact.company,
      contact.email,
      contact.phone,
      contact.stage,
      contact.followUp,
      contact.id,
      contact.version,
    ],
  });
  return rowsAffected > 0;
}

/** Renvoie `false` si le contact n'existe plus ou n'est plus à cette version. */
export async function placeContact(
  place: Pick<ContactRow, "id" | "version" | "stage" | "lost" | "followUp">,
  database: Client = getDatabase(),
): Promise<boolean> {
  await ensureSchema(database);
  const { rowsAffected } = await database.execute({
    sql: `update contacts
      set stage = ?, lost = ?, follow_up = ?, version = version + 1
      where id = ? and version = ?`,
    args: [
      place.stage,
      place.lost ? 1 : 0,
      place.followUp,
      place.id,
      place.version,
    ],
  });
  return rowsAffected > 0;
}

/** Sans effet si le contact n'est plus à l'étape `from`, ou s'il est perdu. */
export async function moveContact(
  id: number,
  from: string,
  to: string,
  { keepFollowUp }: { keepFollowUp: boolean },
  database: Client = getDatabase(),
): Promise<void> {
  await ensureSchema(database);
  await database.execute({
    sql: `update contacts
      set stage = ?, follow_up = case when ? then follow_up end,
        version = version + 1
      where id = ? and stage = ? and lost = 0`,
    args: [to, keepFollowUp ? 1 : 0, id, from],
  });
}

/** Sans effet si la relance du contact n'est plus `from`. */
export async function replaceFollowUp(
  id: number,
  from: string,
  to: string | null,
  database: Client = getDatabase(),
): Promise<void> {
  await ensureSchema(database);
  await database.execute({
    sql: `update contacts set follow_up = ?, version = version + 1
      where id = ? and follow_up = ?`,
    args: [to, id, from],
  });
}

/** Efface aussi la relance. Sans effet si le contact est déjà dans cet état. */
export async function setContactLost(
  id: number,
  lost: boolean,
  database: Client = getDatabase(),
): Promise<void> {
  await ensureSchema(database);
  await database.execute({
    sql: `update contacts
      set lost = ?, follow_up = null, version = version + 1
      where id = ? and lost <> ?`,
    args: [lost ? 1 : 0, id, lost ? 1 : 0],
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
