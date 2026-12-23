import {
  type ContactRow,
  deleteContact,
  findContact,
  insertContact,
  listContacts,
  moveContact,
  saveContact,
  setContactLost,
} from "@/data/contacts";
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
  form?: string;
};

const NAME_REQUIRED = "Le nom est obligatoire.";
const CONTACT_GONE = "Ce contact n'existe plus.";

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
  },
): Promise<UpdateContactResult> {
  const name = input.name.trim();
  const email = optional(input.email);

  const errors: UpdateContactErrors = {};
  if (!name) errors.name = NAME_REQUIRED;
  if (email && !EMAIL.test(email)) errors.email = "L'email n'est pas valide.";
  if (input.stage !== undefined && !isStageKey(input.stage)) {
    errors.stage = "Cette étape n'existe pas.";
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const contact = await getContact(String(id));
  if (!contact) return { ok: false, errors: { form: CONTACT_GONE } };

  const stage = input.stage ?? contact.stage;
  if (contact.lost && stage !== contact.stage) {
    return {
      ok: false,
      errors: { stage: "Rouvre ce contact avant de changer son étape." },
    };
  }

  const saved = await saveContact({
    id,
    name,
    company: optional(input.company),
    email,
    phone: optional(input.phone),
    stage,
  });
  return saved ? { ok: true } : { ok: false, errors: { form: CONTACT_GONE } };
}

export async function removeContact(id: number): Promise<void> {
  await deleteContact(id);
}

/** `from` est l'étape affichée : un double clic n'avance donc qu'une fois. */
export async function advanceContact(id: number, from: string): Promise<void> {
  const to = isStageKey(from) ? nextStage(from) : null;
  if (to) await moveContact(id, from, to);
}

export async function loseContact(id: number): Promise<void> {
  const contact = await getContact(String(id));
  if (contact && isOpen(contact)) await setContactLost(id, true);
}

/** Le contact revient à l'étape où il était avant d'être perdu. */
export async function reopenContact(id: number): Promise<void> {
  await setContactLost(id, false);
}
