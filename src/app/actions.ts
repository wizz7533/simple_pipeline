"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { addContact, removeContact, updateContact } from "@/services/contacts";

export type ContactFormState = {
  /** Nombre d'envois, pour repartir d'un formulaire neuf à chaque réponse. */
  attempt: number;
  values: { name: string; company: string };
  errors?: { name: string };
};

export type EditContactState = {
  attempt: number;
  values: { name: string; company: string; email: string; phone: string };
  errors?: { name?: string; email?: string; form?: string };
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

export async function updateContactAction(
  id: number,
  previous: EditContactState,
  formData: FormData,
): Promise<EditContactState> {
  const values = {
    name: readText(formData, "name"),
    company: readText(formData, "company"),
    email: readText(formData, "email"),
    phone: readText(formData, "phone"),
  };

  const result = await updateContact(id, values);
  if (!result.ok) {
    return { attempt: previous.attempt + 1, values, errors: result.errors };
  }

  // Efface les pages gardées par le navigateur, dont les valeurs sont périmées.
  refresh();
  redirect("/");
}

export async function removeContactAction(id: number): Promise<void> {
  await removeContact(id);
  refresh();
}
