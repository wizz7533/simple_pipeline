import { openSession, SESSION_COOKIE } from "@/services/session";

// Valeurs factices, partagées par les tests et le serveur qu'ils lancent.
export const PASSWORD = "mot-de-passe-de-test-factice";
process.env.APP_PASSWORD = PASSWORD;
process.env.SESSION_SECRET = "secret-factice-pour-les-tests-seulement";

const value = () => openSession(PASSWORD)!;

/** Pour `fetch`. */
export const signedIn = () => ({
  headers: { cookie: `${SESSION_COOKIE}=${value()}` },
});

/** Pour Chrome. Un cookie vaut pour tous les ports de localhost. */
export const sessionCookie = () => ({
  name: SESSION_COOKIE,
  value: value(),
  url: "http://localhost",
});
