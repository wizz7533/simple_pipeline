import {
  type ContactRow,
  deleteContact,
  findContact,
  insertContact,
  listContacts,
  listContactsToFollowUp,
  moveContact,
  placeContact,
  saveContact,
  setContactLost,
} from "@/data/contacts";
import { isCalendarDate, todayInParis } from "@/services/follow-ups";
import { canMove, isPlace, moved } from "@/services/pipeline";
import {
  isOpen,
  isStageKey,
  nextStage,
  type Progress,
  STAGES,
} from "@/services/stages";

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

export type AddContactResult =
  | { ok: true }
  | { ok: false; errors: { name: string } };

export type UpdateContactResult =
  | { ok: true }
  | { ok: false; errors: UpdateContactErrors };

export type UpdateContactErrors = {
  name?: string;
  email?: string;
  stage?: string;
  followUp?: string;
  form?: string;
};

const NAME_REQUIRED = "Le nom est obligatoire.";
const CONTACT_GONE = "Ce contact n'existe plus.";
const CONTACT_CHANGED =
  "Ce contact a été modifié entre-temps. Recharge la page pour voir sa fiche à jour.";
const STAGE_UNKNOWN = "Cette étape n'existe pas.";
const DATE_UNKNOWN = "Cette date n'existe pas.";
const FOLLOW_UP_CLOSED = "Un contact signé ou perdu n'a pas de relance.";

// Contrôle de forme seulement : un seul @, un point dans le domaine, et aucun
// point en trop au début, à la fin ou doublé.
const EMAIL =
  /^[^\s@.,;<>]+(\.[^\s@.,;<>]+)*@[^\s@.,;<>]+(\.[^\s@.,;<>]+)+$/;

function toContact(row: ContactRow): Contact {
  // Une étape inconnue ne doit pas empêcher d'afficher les autres contacts.
  return { ...row, stage: isStageKey(row.stage) ? row.stage : null };
}

function optional(value: string): string | null {
  return value.trim() || null;
}

export async function addContact(input: {
  name: string;
  company: string;
}): Promise<AddContactResult> {
  const name = input.name.trim();
  if (!name) return { ok: false, errors: { name: NAME_REQUIRED } };
  await insertContact({
    name,
    company: optional(input.company),
    stage: STAGES[0].key,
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

/** `version` est celle de la fiche affichée : si le contact a changé depuis, rien n'est écrit. */
export async function updateContact(
  id: number,
  version: number,
  input: {
    name: string;
    company: string;
    email: string;
    phone: string;
    /** Absente : l'étape ne change pas. */
    stage?: string;
    /** Date AAAA-MM-JJ, vide pour effacer. Absente : la relance ne change pas. */
    followUp?: string;
  },
): Promise<UpdateContactResult> {
  const row = await findContact(id);
  if (!row) return { ok: false, errors: { form: CONTACT_GONE } };
  if (row.version !== version) {
    return { ok: false, errors: { form: CONTACT_CHANGED } };
  }
  const contact = toContact(row);

  const name = input.name.trim();
  const email = optional(input.email);
  const errors: UpdateContactErrors = {};
  if (!name) errors.name = NAME_REQUIRED;
  if (email && !EMAIL.test(email)) errors.email = "L'email n'est pas valide.";

  let { stage } = contact;
  if (input.stage !== undefined && input.stage !== stage) {
    if (!input.stage) {
      errors.stage = "Choisis une étape.";
    } else if (!isStageKey(input.stage)) {
      errors.stage = STAGE_UNKNOWN;
    } else if (contact.lost) {
      errors.stage = "Rouvre ce contact avant de changer son étape.";
    } else {
      stage = input.stage;
    }
  }

  let followUp =
    input.followUp === undefined ? contact.followUp : optional(input.followUp);
  if (!isOpen({ stage, lost: contact.lost })) {
    // Passer à « Signé » efface la relance ; en ajouter une ensuite est refusé.
    if (followUp && !isOpen(contact)) errors.followUp = FOLLOW_UP_CLOSED;
    followUp = null;
  } else if (followUp && followUp !== contact.followUp) {
    // Une relance en retard mais inchangée ne bloque pas le reste de la fiche.
    if (!isCalendarDate(followUp)) {
      errors.followUp = DATE_UNKNOWN;
    } else if (followUp < todayInParis()) {
      errors.followUp = "La date de relance est déjà passée.";
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const saved = await saveContact({
    id,
    name,
    company: optional(input.company),
    email,
    phone: optional(input.phone),
    stage: stage ?? row.stage,
    followUp,
    version,
  });
  // Modifié ou supprimé entre la lecture et l'écriture.
  return saved
    ? { ok: true }
    : { ok: false, errors: { form: CONTACT_CHANGED } };
}

/** `from` est l'étape affichée : un double clic n'avance donc qu'une fois. */
export async function advanceContact(id: number, from: string): Promise<void> {
  const to = isStageKey(from) ? nextStage(from) : null;
  if (!to) return;
  const keepFollowUp = isOpen({ stage: to, lost: false });
  await moveContact(id, from, to, { keepFollowUp });
}

/** Sa relance est effacée. */
export async function loseContact(id: number): Promise<void> {
  const contact = await getContact(String(id));
  if (contact && isOpen(contact)) await setContactLost(id, true);
}

/** Le contact revient à l'étape où il était avant d'être perdu. */
export async function reopenContact(id: number): Promise<void> {
  await setContactLost(id, false);
}

export async function removeContact(id: number): Promise<void> {
  await deleteContact(id);
}

/** De quoi annuler un déplacement ou une relance : l'état d'avant, et la version d'après. */
export type ChangeUndo = {
  version: number;
  stage: string;
  lost: boolean;
  followUp: string | null;
};

/** `error` est un message à afficher. */
export type ChangeResult =
  | { ok: true; undo: ChangeUndo }
  | { ok: false; error: string };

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
  const saved = await placeContact({
    id,
    version,
    stage: stage ?? row.stage,
    lost,
    followUp,
  });
  if (!saved) return { ok: false, error: CONTACT_CHANGED };
  return { ok: true, undo: undoTo(row) };
}

/** L'état lu avant une écriture, qui augmente la version de 1. */
function undoTo({ version, stage, lost, followUp }: ContactRow): ChangeUndo {
  return { version: version + 1, stage, lost, followUp };
}

/** Une relance en retard est rendue telle quelle. */
export async function undoChange(
  id: number,
  { version, stage, lost, followUp }: ChangeUndo,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isStageKey(stage)) return { ok: false, error: STAGE_UNKNOWN };
  if (followUp && !isOpen({ stage, lost })) {
    return { ok: false, error: FOLLOW_UP_CLOSED };
  }
  if (followUp && !isCalendarDate(followUp)) {
    return { ok: false, error: DATE_UNKNOWN };
  }
  return (await placeContact({ id, version, stage, lost, followUp }))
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
  const { stage, lost } = row;
  return (await placeContact({ id, version, stage, lost, followUp }))
    ? { ok: true, undo: undoTo(row) }
    : { ok: false, error: CONTACT_CHANGED };
}
