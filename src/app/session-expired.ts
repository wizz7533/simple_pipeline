/** Réponse du proxy à une action envoyée sans session. Next.js en fait une erreur. */
export const SESSION_EXPIRED = "session-expiree";

export const EXPIRED_TEXT =
  "Ta session a expiré : rien n'a été enregistré. Reconnecte-toi, puis recommence.";

/** L'action n'a pas été exécutée : l'écran et la saisie restent en place. */
export function isSessionExpired(error: unknown): boolean {
  return error instanceof Error && error.message === SESSION_EXPIRED;
}

/** À passer au `catch` d'une action. Une autre erreur va à la page d'erreur. */
export function refuseIfExpired(error: unknown): { ok: false; error: string } {
  if (!isSessionExpired(error)) throw error;
  return { ok: false, error: EXPIRED_TEXT };
}
