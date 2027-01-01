import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { hasAccess, SESSION_COOKIE, SIGN_IN_PATH } from "@/services/session";

/**
 * À appeler au début de chaque action : une action est une porte d'entrée à
 * part, que le proxy ne suffit pas à protéger.
 */
export async function requireSession(): Promise<void> {
  const session = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!hasAccess(session)) redirect(SIGN_IN_PATH);
}
