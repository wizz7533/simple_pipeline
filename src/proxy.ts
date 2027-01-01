import { type NextRequest, NextResponse } from "next/server";
import { SESSION_EXPIRED } from "@/app/session-expired";
import {
  hasAccess,
  isClosed,
  SESSION_COOKIE,
  SIGN_IN_PATH,
} from "@/services/session";

/**
 * Tout est fermé sans session, sauf la page de connexion. Les actions vérifient
 * aussi la session elles-mêmes (`requireSession`).
 */
export function proxy(request: NextRequest): NextResponse {
  if (isClosed()) {
    return new NextResponse(
      "Accès fermé : APP_PASSWORD ou SESSION_SECRET manque, ou est trop court.",
      { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } },
    );
  }

  const { pathname, searchParams } = request.nextUrl;
  if (pathname === SIGN_IN_PATH) return NextResponse.next();
  if (hasAccess(request.cookies.get(SESSION_COOKIE)?.value)) {
    return NextResponse.next();
  }

  // Une redirection ferait quitter l'écran, et perdre la saisie en cours.
  if (request.method === "POST") {
    return new NextResponse(SESSION_EXPIRED, {
      status: 401,
      headers: { "content-type": "text/plain" },
    });
  }

  // Paramètre interne de Next.js, pour les changements d'écran.
  searchParams.delete("_rsc");
  const query = searchParams.size > 0 ? `?${searchParams}` : "";
  const target = new URL(SIGN_IN_PATH, request.url);
  if (pathname + query !== "/") {
    target.searchParams.set("retour", pathname + query);
  }
  return NextResponse.redirect(target);
}

// Les fichiers du build (styles, scripts, polices) servent à la page de connexion.
export const config = { matcher: "/((?!_next/static/|favicon\\.ico$).*)" };
