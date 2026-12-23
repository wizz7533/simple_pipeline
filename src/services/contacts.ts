import {
  type ContactRow,
  deleteContact,
  findContact,
  insertContact,
  listContacts,
  listContactsToFollowUp,
  moveContact,
  replaceFollowUp,
  saveContact,
  setContactLost,
} from "@/data/contacts";
import { isCalendarDate, todayInParis } from "@/services/follow-ups";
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
const DATE_UNKNOWN = "Cette date n'existe pas.";
const FOLLOW_UP_CLOSED = "Un contact signé ou perdu n'a pas de relance.";

// Contrôle de forme seulement : un seul @, et un point dans le domaine.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function toContact(row: ContactRow): Contact {
  const { stage } = row;
  if (!isStageKey(stage)) throw new Error(`Étape inconnue en base : ${stage}`);
  return { ...row, stage };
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

export async function updateContact(
  id: number,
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
  const contact = await getContact(String(id));
  if (!contact) return { ok: false, errors: { form: CONTACT_GONE } };

  const name = input.name.trim();
  const email = optional(input.email);
  const errors: UpdateContactErrors = {};
  if (!name) errors.name = NAME_REQUIRED;
  if (email && !EMAIL.test(email)) errors.email = "L'email n'est pas valide.";

  let { stage } = contact;
  if (input.stage !== undefined && input.stage !== stage) {
    if (!isStageKey(input.stage)) {
      errors.stage = "Cette étape n'existe pas.";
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
    stage,
    followUp,
  });
  return saved ? { ok: true } : { ok: false, errors: { form: CONTACT_GONE } };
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

export type CompleteFollowUpResult =
  | { ok: true }
  | { ok: false; errors: { next: string } };

/** Retards compris, la relance la plus ancienne en premier. */
export async function getContactsToFollowUp(): Promise<Contact[]> {
  return (await listContactsToFollowUp(todayInParis())).map(toContact);
}

/**
 * `from` est la relance affichée : un double clic n'efface donc pas la suivante.
 * `next` est la prochaine date, vide s'il n'y en a pas.
 */
export async function completeFollowUp(
  id: number,
  from: string,
  next: string,
): Promise<CompleteFollowUpResult> {
  const to = optional(next);
  if (to && !isCalendarDate(to)) {
    return { ok: false, errors: { next: DATE_UNKNOWN } };
  }
  // À aujourd'hui, le contact resterait dans la liste comme si rien n'était fait.
  if (to && to <= todayInParis()) {
    return {
      ok: false,
      errors: { next: "Choisis une date après aujourd'hui." },
    };
  }
  await replaceFollowUp(id, from, to);
  return { ok: true };
}
