"use server";

import { refresh } from "next/cache";
import { requireSession } from "@/app/require-session";
import {
  addContact,
  type ChangeResult,
  type ChangeUndo,
  completeFollowUp,
  type ContactErrors,
  type ContactInput,
  moveContactTo,
  type RemovedContact,
  removeContact,
  restoreContact,
  undoChange,
  type UndoResult,
  updateContact,
  type UpdateContactResult,
} from "@/services/contacts";

export type ContactFormState = {
  /** Nombre d'envois, pour repartir d'un formulaire neuf à chaque réponse. */
  attempt: number;
  values: ContactInput;
  errors?: ContactErrors;
};

function readText(formData: FormData, field: string): string {
  const value = formData.get(field);
  return typeof value === "string" ? value : "";
}

export async function addContactAction(
  previous: ContactFormState,
  formData: FormData,
): Promise<ContactFormState> {
  await requireSession();
  const values = {
    name: readText(formData, "name"),
    company: readText(formData, "company"),
    email: readText(formData, "email"),
    phone: readText(formData, "phone"),
    followUp: readText(formData, "followUp"),
  };
  const attempt = previous.attempt + 1;

  const result = await addContact(values);
  if (!result.ok) return { attempt, values, errors: result.errors };

  refresh();
  return {
    attempt,
    values: { name: "", company: "", email: "", phone: "", followUp: "" },
  };
}

// Les actions suivantes rafraîchissent aussi après un refus : la page montre
// alors l'état réel.

export async function updateContactAction(
  id: number,
  version: number,
  changes: Partial<ContactInput>,
): Promise<UpdateContactResult> {
  await requireSession();
  const result = await updateContact(id, version, changes);
  refresh();
  return result;
}

/** Renvoie de quoi annuler, ou `null` si le contact n'existait plus. */
export async function removeContactAction(
  id: number,
): Promise<RemovedContact | null> {
  await requireSession();
  const removed = await removeContact(id);
  refresh();
  return removed;
}

export async function restoreContactAction(
  contact: RemovedContact,
): Promise<UndoResult> {
  await requireSession();
  const result = await restoreContact(contact);
  refresh();
  return result;
}

export async function moveContactAction(
  id: number,
  version: number,
  to: string,
): Promise<ChangeResult> {
  await requireSession();
  const result = await moveContactTo(id, version, to);
  refresh();
  return result;
}

export async function undoChangeAction(
  id: number,
  undo: ChangeUndo,
): Promise<UndoResult> {
  await requireSession();
  const result = await undoChange(id, undo);
  refresh();
  return result;
}

export async function completeFollowUpAction(
  id: number,
  version: number,
  next: string,
): Promise<ChangeResult> {
  await requireSession();
  const result = await completeFollowUp(id, version, next);
  refresh();
  return result;
}
