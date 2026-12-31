import {
  addContact,
  type ContactInput,
  getContact,
  getContacts,
  moveContactTo,
  updateContact,
} from "@/services/contacts";
import { STAGES } from "@/services/stages";

// Préparent un contact par le service, sans passer par l'écran.

/** Ajoute un contact, à l'étape demandée. Renvoie son identifiant. */
export async function add(name: string, steps = 0): Promise<number> {
  await addContact({ name, company: "" });
  const [{ id }] = await getContacts();
  if (steps > 0) await moveTo(id, STAGES[steps].key);
  return id;
}

/** `to` est une étape, ou "lost". */
export async function moveTo(id: number, to: string): Promise<void> {
  const { version } = (await getContact(String(id)))!;
  const result = await moveContactTo(id, version, to);
  if (!result.ok) throw new Error(result.error);
}

export async function save(
  id: number,
  input: Partial<ContactInput>,
): Promise<void> {
  const { version } = (await getContact(String(id)))!;
  const result = await updateContact(id, version, input);
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
}
