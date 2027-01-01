import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "session";
export const SESSION_SECONDS = 30 * 24 * 60 * 60;
export const SIGN_IN_PATH = "/connexion";

const MIN_PASSWORD = 20;
const MIN_SECRET = 32;

/** `null` si une variable manque ou est trop courte. */
function readKeys(): { password: string; secret: string } | null {
  const password = process.env.APP_PASSWORD ?? "";
  const secret = process.env.SESSION_SECRET ?? "";
  const valid = password.length >= MIN_PASSWORD && secret.length >= MIN_SECRET;
  return valid ? { password, secret } : null;
}

/** Un oubli de configuration ferme l'app en production, au lieu de l'ouvrir. */
export function isClosed(): boolean {
  return !readKeys() && process.env.NODE_ENV === "production";
}

/** Le mot de passe est signé aussi : le changer ferme les sessions ouvertes. */
function sign(end: string, { password, secret }: { password: string; secret: string }) {
  return createHmac("sha256", secret)
    .update(`${end}.${password}`)
    .digest("base64url");
}

/** Compare en un temps constant, quelle que soit la longueur des textes. */
function isSame(a: string, b: string): boolean {
  const digest = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(digest(a), digest(b));
}

/** Ouvre une session. Renvoie sa valeur signée, ou `null` si le mot de passe est faux. */
export function openSession(password: string, now = Date.now()): string | null {
  const keys = readKeys();
  if (!keys || !isSame(password, keys.password)) return null;
  const end = String(now + SESSION_SECONDS * 1000);
  return `${end}.${sign(end, keys)}`;
}

/** Sans mot de passe configuré, l'accès est libre, mais seulement hors production. */
export function hasAccess(session: string | undefined, now = Date.now()): boolean {
  const keys = readKeys();
  if (!keys) return !isClosed();
  const [end, signature, ...rest] = (session ?? "").split(".");
  if (!end || !signature || rest.length > 0) return false;
  return isSame(signature, sign(end, keys)) && now < Number(end);
}

/** Où revenir après la connexion. Une adresse hors de l'app est remplacée par l'accueil. */
export function returnPath(value: string): string {
  const base = "http://app.invalid";
  if (!value.startsWith("/") || !URL.canParse(value, base)) return "/";
  const { origin, pathname, search } = new URL(value, base);
  const inside =
    origin === base && !pathname.startsWith("//") && pathname !== SIGN_IN_PATH;
  return inside ? pathname + search : "/";
}
