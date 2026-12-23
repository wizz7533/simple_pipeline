import {
  deleteContact,
  findContact,
  insertContact,
  listContacts,
  saveContact,
} from "@/data/contacts";

export type Contact = {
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
  | { ok: false; errors: { name?: string; email?: string; form?: string } };

const NAME_REQUIRED = "Le nom est obligatoire.";

// Contrôle de forme seulement : un seul @, et un point dans le domaine.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function optional(value: string): string | null {
  return value.trim() || null;
}

export async function addContact(input: {
  name: string;
  company: string;
}): Promise<AddContactResult> {
  const name = input.name.trim();
  if (!name) return { ok: false, errors: { name: NAME_REQUIRED } };
  await insertContact({ name, company: optional(input.company) });
  return { ok: true };
}

export async function getContacts(): Promise<Contact[]> {
  return listContacts();
}

/** `id` vient de l'adresse de la page : il peut être n'importe quel texte. */
export async function getContact(id: string): Promise<Contact | null> {
  const number = Number(id);
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(number)) return null;
  return findContact(number);
}

export async function updateContact(
  id: number,
  input: { name: string; company: string; email: string; phone: string },
): Promise<UpdateContactResult> {
  const name = input.name.trim();
  const email = optional(input.email);

  const errors: { name?: string; email?: string } = {};
  if (!name) errors.name = NAME_REQUIRED;
  if (email && !EMAIL.test(email)) errors.email = "L'email n'est pas valide.";
  if (errors.name || errors.email) return { ok: false, errors };

  const saved = await saveContact({
    id,
    name,
    company: optional(input.company),
    email,
    phone: optional(input.phone),
  });
  return saved
    ? { ok: true }
    : { ok: false, errors: { form: "Ce contact n'existe plus." } };
}

export async function removeContact(id: number): Promise<void> {
  await deleteContact(id);
}
