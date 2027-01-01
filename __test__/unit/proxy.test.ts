import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { SESSION_EXPIRED } from "@/app/session-expired";
import { proxy } from "@/proxy";
import { openSession, SESSION_COOKIE } from "@/services/session";

const PASSWORD = "un mot de passe très long";

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("APP_PASSWORD", PASSWORD);
  vi.stubEnv("SESSION_SECRET", "s".repeat(32));
});

afterEach(() => vi.unstubAllEnvs());

function visit(path: string, session?: string, method = "GET") {
  return proxy(
    new NextRequest(`https://app.example${path}`, {
      method,
      headers: session ? { cookie: `${SESSION_COOKIE}=${session}` } : {},
    }),
  );
}

const passes = (response: Response) =>
  response.headers.get("x-middleware-next") === "1";

test.each([
  ["/", "/connexion"],
  ["/contacts/3", "/connexion?retour=%2Fcontacts%2F3"],
  ["/contacts?a=1", "/connexion?retour=%2Fcontacts%3Fa%3D1"],
  ["/inconnue", "/connexion?retour=%2Finconnue"],
  ["/connexion/autre", "/connexion?retour=%2Fconnexion%2Fautre"],
  ["/connexionx", "/connexion?retour=%2Fconnexionx"],
  ["/design-system", "/connexion?retour=%2Fdesign-system"],
])("sans session, %s renvoie vers la connexion", (path, target) => {
  const response = visit(path);
  expect(passes(response)).toBe(false);
  expect(response.headers.get("location")).toBe(`https://app.example${target}`);
});

test("sans session, un envoi est refusé sans quitter la page", async () => {
  const response = visit("/contacts/3", undefined, "POST");
  expect(passes(response)).toBe(false);
  expect(response.status).toBe(401);
  // Next.js ne transmet le texte que pour ce type exact.
  expect(response.headers.get("content-type")).toBe("text/plain");
  expect(await response.text()).toBe(SESSION_EXPIRED);
});

test("la page de connexion reste ouverte", () => {
  expect(passes(visit("/connexion"))).toBe(true);
});

test("avec une session, les pages s'ouvrent ; une fausse est refusée", () => {
  expect(passes(visit("/contacts", openSession(PASSWORD)!))).toBe(true);
  expect(passes(visit("/contacts", "1.faux"))).toBe(false);
});

test("mal configurée, l'app est entièrement fermée en production", () => {
  const session = openSession(PASSWORD)!;
  vi.stubEnv("SESSION_SECRET", "");
  for (const path of ["/", "/connexion"]) {
    expect(visit(path, session).status).toBe(503);
  }
});
