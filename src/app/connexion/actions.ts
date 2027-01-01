"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  hasAccess,
  openSession,
  returnPath,
  SESSION_COOKIE,
  SESSION_SECONDS,
} from "@/services/session";

export type SignInState = {
  /** Nombre d'envois, pour vider le champ à chaque refus. */
  attempt: number;
  error?: string;
};

// Ces deux actions sont les seules à fonctionner sans session.

export async function signInAction(
  previous: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const session = openSession(String(formData.get("password") ?? ""));
  if (session) {
    (await cookies()).set(SESSION_COOKIE, session, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_SECONDS,
    });
  } else if (!hasAccess(undefined)) {
    return {
      attempt: previous.attempt + 1,
      error: "Ce mot de passe n'est pas le bon.",
    };
  }
  redirect(returnPath(String(formData.get("retour") ?? "")));
}

export async function signOutAction(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}
