import { deleteContact, insertContact, listContacts } from "@/data/contacts";

export type Contact = { id: number; name: string; company: string | null };

export type AddContactResult =
  | { ok: true }
  | { ok: false; errors: { name: string } };

export async function addContact(input: {
  name: string;
  company: string;
}): Promise<AddContactResult> {
  const name = input.name.trim();
  if (!name) {
    return { ok: false, errors: { name: "Le nom est obligatoire." } };
  }
  await insertContact({ name, company: input.company.trim() || null });
  return { ok: true };
}

export async function getContacts(): Promise<Contact[]> {
  return listContacts();
}

export async function removeContact(id: number): Promise<void> {
  await deleteContact(id);
}
