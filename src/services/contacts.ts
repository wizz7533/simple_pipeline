import {
  type ContactRow,
  deleteContact,
  findContact,
  insertContact,
  listContacts,
  listContactsToFollowUp,
  type RemovedContact,
  restoreContact as insertRemovedContact,
  saveContact,
} from "@/data/contacts";
import { isCalendarDate, todayInParis } from "@/services/follow-ups";
import { canMove, isPlace, moved } from "@/services/pipeline";
import { isOpen, isStageKey, type Progress, STAGES } from "@/services/stages";

export type { RemovedContact };

export type Contact = Progress & {
  id: number;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  /** AAAA-MM-JJ, toujours vide pour un contact signé ou perdu. */
  followUp: string | null;
  /** À rendre à `updateContact`, pour ne pas écraser un autre changement. */
  version: number;
};

/** Saisie d'un contact. Une relance est une date AAAA-MM-JJ, vide s'il n'y en a pas. */
export type ContactInput = {
  name: string;
  company: string;
  email: string;
  phone: string;
  followUp: string;
};

/** Un message par champ refusé. */
export type ContactErrors = Partial<
  Record<"name" | "company" | "email" | "phone" | "followUp", string>
>;

export type AddContactResult =
  | { ok: true }
  | { ok: false; errors: ContactErrors };

/** De quoi annuler un changement : le contact d'avant, avec la version d'après. */
export type ChangeUndo = ContactRow;

export type UpdateContactResult =
  | { ok: true; undo: ChangeUndo }
  /** `form` : erreur qui ne vient pas d'un champ. */
  | { ok: false; errors: ContactErrors & { form?: string } };

/** `error` est un message à afficher. */
export type ChangeResult =
  | { ok: true; undo: ChangeUndo }
  | { ok: false; error: string };

export type UndoResult = { ok: true } | { ok: false; error: string };

const NAME_REQUIRED = "Le nom est obligatoire.";
const CONTACT_GONE = "Ce contact n'existe plus.";
const CONTACT_CHANGED =
  "Ce contact a été modifié entre-temps : rien n'a été changé. Vérifie sa fiche, puis recommence.";
const NOT_RESTORABLE = "Ce contact ne peut pas être remis.";
const STAGE_UNKNOWN = "Cette étape n'existe pas.";
const EMAIL_INVALID = "L'email n'est pas valide.";
const DATE_UNKNOWN = "Cette date n'existe pas.";
const DATE_PAST = "La date de relance est déjà passée.";
const FOLLOW_UP_CLOSED = "Un contact signé ou perdu n'a pas de relance.";

// Très au-dessus de l'usage réel, et loin de 2^53 : au-delà, la base ne se lit plus.
const MAX_COUNT = 1_000_000_000;

// Contrôle de forme seulement : un seul @, un point dans le domaine, aucun
// point en trop au début, à la fin ou doublé, et ni espace, ni , ; < ou >.
const EMAIL =
  /^[^\s@.,;<>]+(\.[^\s@.,;<>]+)*@[^\s@.,;<>]+(\.[^\s@.,;<>]+)+$/;

/** Longueurs maximales. 254 est celle d'une adresse email. */
const LIMITS = [
  { field: "name", max: 200, tooLong: "Le nom est trop long" },
  { field: "company", max: 200, tooLong: "L'entreprise est trop longue" },
  { field: "email", max: 254, tooLong: "L'email est trop long" },
  { field: "phone", max: 30, tooLong: "Le téléphone est trop long" },
] as const;

type Details = Pick<ContactRow, (typeof LIMITS)[number]["field"]>;

/** Une valeur refusée mais déjà en base (`current`) ne bloque pas le reste. */
function detailErrors(details: Details, current?: Details): ContactErrors {
  const errors: ContactErrors = {};
  for (const { field, max, tooLong } of LIMITS) {
    const value = details[field];
    if (value && value !== current?.[field] && value.length > max) {
      errors[field] = `${tooLong} : ${max} caractères au plus.`;
    }
  }
  const { name, email } = details;
  if (!name.trim()) errors.name = NAME_REQUIRED;
  if (email && email !== current?.email && !EMAIL.test(email)) {
    errors.email ??= EMAIL_INVALID;
  }
  return errors;
}

function toContact(row: ContactRow): Contact {
  // Une étape inconnue ne doit pas empêcher d'afficher les autres contacts.
  return { ...row, stage: isStageKey(row.stage) ? row.stage : null };
}

function optional(value: string): string | null {
  return value.trim() || null;
}

/** Une relance nouvelle : aujourd'hui au plus tôt. */
function followUpError(date: string): string | undefined {
  if (!isCalendarDate(date)) return DATE_UNKNOWN;
  return date < todayInParis() ? DATE_PAST : undefined;
}

export async function addContact(
  input: Pick<ContactInput, "name" | "company"> & Partial<ContactInput>,
): Promise<AddContactResult> {
  const details = {
    name: input.name.trim(),
    company: optional(input.company),
    email: optional(input.email ?? ""),
    phone: optional(input.phone ?? ""),
  };
  const followUp = optional(input.followUp ?? "");

  const errors = detailErrors(details);
  const dateError = followUp && followUpError(followUp);
  if (dateError) errors.followUp = dateError;
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  await insertContact({
    ...details,
    stage: STAGES[0].key,
    followUp,
  });
  return { ok: true };
}

export async function getContacts(): Promise<Contact[]> {
  return (await listContacts()).map(toContact);
}

/** `id` vient de l'adresse de la page : il peut être n'importe quel texte. */
export async function getContact(id: string): Promise<Contact | null> {
  const number = Number(id);
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(number)) return null;
  const row = await findContact(number);
  return row && toContact(row);
}

/**
 * Un champ absent de `input` ne change pas. `version` est celle du contact
 * affiché : s'il a changé depuis, rien n'est écrit.
 */
export async function updateContact(
  id: number,
  version: number,
  input: Partial<ContactInput>,
): Promise<UpdateContactResult> {
  const row = await findContact(id);
  if (!row) return { ok: false, errors: { form: CONTACT_GONE } };
  if (row.version !== version) {
    return { ok: false, errors: { form: CONTACT_CHANGED } };
  }

  const next = { ...row };
  if (input.name !== undefined) next.name = input.name.trim();
  if (input.company !== undefined) next.company = optional(input.company);
  if (input.phone !== undefined) next.phone = optional(input.phone);
  if (input.email !== undefined) next.email = optional(input.email);
  const errors = detailErrors(next, row);
  if (input.followUp !== undefined) {
    next.followUp = optional(input.followUp);
    // Une relance en retard mais inchangée ne bloque pas le reste de la fiche.
    if (next.followUp && next.followUp !== row.followUp) {
      const error = isOpen(toContact(row))
        ? followUpError(next.followUp)
        : FOLLOW_UP_CLOSED;
      if (error) errors.followUp = error;
    }
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  // Modifié ou supprimé entre la lecture et l'écriture.
  return (await saveContact(next))
    ? { ok: true, undo: undoTo(row) }
    : { ok: false, errors: { form: CONTACT_CHANGED } };
}

/** Renvoie de quoi annuler, ou `null` si le contact n'existait plus. */
export async function removeContact(
  id: number,
): Promise<RemovedContact | null> {
  return deleteContact(id);
}

/** Remet un contact supprimé. Une relance en retard est rendue telle quelle. */
export async function restoreContact(
  contact: RemovedContact,
): Promise<UndoResult> {
  if (
    !isCount(contact.id) ||
    !isCount(contact.version) ||
    !isTimestamp(contact.createdAt)
  ) {
    return { ok: false, error: NOT_RESTORABLE };
  }
  // Même déjà inconnue en base : une fois le contact supprimé, rien ne le prouve.
  if (!isStageKey(contact.stage)) return { ok: false, error: STAGE_UNKNOWN };
  const error = stateError(contact);
  if (error) return { ok: false, error };
  // Une fiche restée ouverte ailleurs sera refusée.
  const version = contact.version + 1;
  return (await insertRemovedContact({ ...contact, version }))
    ? { ok: true }
    : { ok: false, error: NOT_RESTORABLE };
}

function isCount(value: number): boolean {
  return Number.isInteger(value) && value > 0 && value <= MAX_COUNT;
}

/** AAAA-MM-JJ HH:MM:SS, le format de la base. */
function isTimestamp(value: string): boolean {
  const [, date] =
    /^(.{10}) ([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.exec(value) ?? [];
  return date !== undefined && isCalendarDate(date);
}

/**
 * Un état rendu par le navigateur se vérifie avant d'être écrit. `current` est
 * le contact en base, s'il existe encore.
 */
function stateError(row: ContactRow, current?: ContactRow): string | null {
  const [error] = Object.values(detailErrors(row, current));
  if (error) return error;
  if (!row.followUp) return null;
  if (!isOpen(toContact(row))) return FOLLOW_UP_CLOSED;
  return isCalendarDate(row.followUp) ? null : DATE_UNKNOWN;
}

/** `to` est une étape, ou "lost". `version` est celle du contact affiché. */
export async function moveContactTo(
  id: number,
  version: number,
  to: string,
): Promise<ChangeResult> {
  if (!isPlace(to)) return { ok: false, error: STAGE_UNKNOWN };
  const row = await findContact(id);
  if (!row) return { ok: false, error: CONTACT_GONE };
  if (row.version !== version) return { ok: false, error: CONTACT_CHANGED };
  const contact = toContact(row);
  if (!canMove(contact, to)) {
    return { ok: false, error: "Ce déplacement n'est pas possible." };
  }

  const { stage, lost, followUp } = moved(contact, to);
  return change(row, { stage: stage ?? row.stage, lost, followUp });
}

async function change(
  row: ContactRow,
  changes: Partial<ContactRow>,
): Promise<ChangeResult> {
  return (await saveContact({ ...row, ...changes }))
    ? { ok: true, undo: undoTo(row) }
    : { ok: false, error: CONTACT_CHANGED };
}

/** Le contact lu avant une écriture, qui augmente la version de 1. */
function undoTo(row: ContactRow): ChangeUndo {
  return { ...row, version: row.version + 1 };
}

/** Une relance en retard est rendue telle quelle. */
export async function undoChange(
  id: number,
  undo: ChangeUndo,
): Promise<UndoResult> {
  const row = await findContact(id);
  if (!row) return { ok: false, error: CONTACT_GONE };
  // Une étape déjà inconnue en base n'empêche pas d'annuler le reste.
  if (undo.stage !== row.stage && !isStageKey(undo.stage)) {
    return { ok: false, error: STAGE_UNKNOWN };
  }
  const error = stateError(undo, row);
  if (error) return { ok: false, error };
  return (await saveContact({ ...undo, id }))
    ? { ok: true }
    : { ok: false, error: CONTACT_CHANGED };
}

/** Retards compris, la relance la plus ancienne en premier. */
export async function getContactsToFollowUp(): Promise<Contact[]> {
  return (await listContactsToFollowUp(todayInParis())).map(toContact);
}

/**
 * Marque la relance comme faite. `next` est la prochaine date, vide s'il n'y en a pas.
 * `version` est celle du contact affiché : un double clic n'efface pas la suivante.
 */
export async function completeFollowUp(
  id: number,
  version: number,
  next: string,
): Promise<ChangeResult> {
  const followUp = optional(next);
  if (followUp && !isCalendarDate(followUp)) {
    return { ok: false, error: DATE_UNKNOWN };
  }
  // À aujourd'hui, le contact resterait dans la liste comme si rien n'était fait.
  if (followUp && followUp <= todayInParis()) {
    return { ok: false, error: "Choisis une date après aujourd'hui." };
  }

  const row = await findContact(id);
  if (!row) return { ok: false, error: CONTACT_GONE };
  if (!row.followUp || row.version !== version) {
    return { ok: false, error: CONTACT_CHANGED };
  }
  return change(row, { followUp });
}
