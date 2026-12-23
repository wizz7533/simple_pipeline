"use server";

import { refresh } from "next/cache";
import { addContact, removeContact } from "@/services/contacts";

export type ContactFormState = {
  /** Nombre d'envois, pour repartir d'un formulaire neuf à chaque réponse. */
  attempt: number;
  values: { name: string; company: string };
  errors?: { name: string };
};

function readText(formData: FormData, field: string): string {
  const value = formData.get(field);
  return typeof value === "string" ? value : "";
}

export async function addContactAction(
  previous: ContactFormState,
  formData: FormData,
): Promise<ContactFormState> {
  const values = {
    name: readText(formData, "name"),
    company: readText(formData, "company"),
  };
  const attempt = previous.attempt + 1;

  const result = await addContact(values);
  if (!result.ok) return { attempt, values, errors: result.errors };

  refresh();
  return { attempt, values: { name: "", company: "" } };
}

export async function removeContactAction(id: number): Promise<void> {
  await removeContact(id);
  refresh();
}
