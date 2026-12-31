"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  addContact,
  advanceContact,
  completeFollowUp,
  loseContact,
  moveContactTo,
  type MoveContactResult,
  type MoveUndo,
  removeContact,
  reopenContact,
  undoMove,
  updateContact,
  type UpdateContactErrors,
} from "@/services/contacts";

export type ContactFormState = {
  /** Nombre d'envois, pour repartir d'un formulaire neuf à chaque réponse. */
  attempt: number;
  values: { name: string; company: string };
  errors?: { name: string };
};

export type EditContactState = {
  attempt: number;
  /** Celle du contact à l'ouverture de la fiche. */
  version: number;
  values: {
    name: string;
    company: string;
    email: string;
    phone: string;
    /** Absente pour un contact perdu, dont l'étape ne change pas. */
    stage?: string;
    /** Absente pour un contact signé ou perdu, qui ne se relance pas. */
    followUp?: string;
  };
  errors?: UpdateContactErrors;
};

export type CompleteFollowUpState = {
  attempt: number;
  next: string;
  errors?: { next: string };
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
    stage: formData.has("stage") ? readText(formData, "stage") : undefined,
    followUp: formData.has("followUp")
      ? readText(formData, "followUp")
      : undefined,
  };

  const { version } = previous;
  const result = await updateContact(id, version, values);
  if (!result.ok) {
    return {
      attempt: previous.attempt + 1,
      version,
      values,
      errors: result.errors,
    };
  }

  // Efface les pages gardées par le navigateur, dont les valeurs sont périmées.
  refresh();
  redirect("/contacts");
}

export async function removeContactAction(id: number): Promise<void> {
  await removeContact(id);
  refresh();
}

export async function advanceContactAction(
  id: number,
  from: string,
): Promise<void> {
  await advanceContact(id, from);
  refresh();
}

export async function loseContactAction(id: number): Promise<void> {
  await loseContact(id);
  refresh();
}

export async function reopenContactAction(id: number): Promise<void> {
  await reopenContact(id);
  refresh();
}

/** Rafraîchit aussi après un refus : la page montre alors l'état réel. */
export async function moveContactAction(
  id: number,
  version: number,
  to: string,
): Promise<MoveContactResult> {
  const result = await moveContactTo(id, version, to);
  refresh();
  return result;
}

export async function undoMoveAction(
  id: number,
  undo: MoveUndo,
): Promise<Awaited<ReturnType<typeof undoMove>>> {
  const result = await undoMove(id, undo);
  refresh();
  return result;
}

export async function completeFollowUpAction(
  id: number,
  from: string,
  previous: CompleteFollowUpState,
  formData: FormData,
): Promise<CompleteFollowUpState> {
  const next = readText(formData, "next");
  const attempt = previous.attempt + 1;

  const result = await completeFollowUp(id, from, next);
  if (!result.ok) return { attempt, next, errors: result.errors };

  refresh();
  return { attempt, next: "" };
}
