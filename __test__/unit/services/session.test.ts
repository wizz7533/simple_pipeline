import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  hasAccess,
  isClosed,
  openSession,
  returnPath,
  SESSION_SECONDS,
} from "@/services/session";

const PASSWORD = "un mot de passe très long";
const SECRET = "s".repeat(32);
const NOW = Date.UTC(2027, 0, 1);

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("APP_PASSWORD", PASSWORD);
  vi.stubEnv("SESSION_SECRET", SECRET);
});

afterEach(() => vi.unstubAllEnvs());

test("le bon mot de passe ouvre une session, valable 30 jours", () => {
  const token = openSession(PASSWORD, NOW)!;
  expect(SESSION_SECONDS).toBe(30 * 24 * 60 * 60);
  const end = NOW + SESSION_SECONDS * 1000;
  expect(hasAccess(token, NOW)).toBe(true);
  expect(hasAccess(token, end - 1)).toBe(true);
  expect(hasAccess(token, end)).toBe(false);
});

test.each(["", "faux", `${PASSWORD} `, PASSWORD.toUpperCase()])(
  "un mauvais mot de passe est refusé : %j",
  (password) => expect(openSession(password, NOW)).toBeNull(),
);

test("une session absente, mal formée ou modifiée est refusée", () => {
  const [end, signature] = openSession(PASSWORD, NOW)!.split(".");
  for (const token of [
    undefined,
    "",
    ".",
    "libre",
    end,
    `${end}.`,
    `.${signature}`,
    `${Number(end) + 1}.${signature}`,
    `${end}.${signature.slice(0, -1)}`,
    `${end}.${signature}.${signature}`,
    `${end}.${"é".repeat(signature.length)}`,
  ]) {
    expect(hasAccess(token, NOW), String(token)).toBe(false);
  }
});

test.each([
  ["SESSION_SECRET", "t".repeat(32)],
  ["APP_PASSWORD", "un autre mot de passe long"],
])("changer %s ferme les sessions ouvertes", (name, value) => {
  const token = openSession(PASSWORD, NOW)!;
  vi.stubEnv(name, value);
  expect(hasAccess(token, NOW)).toBe(false);
});

test.each([
  ["APP_PASSWORD", ""],
  ["APP_PASSWORD", "p".repeat(19)],
  ["SESSION_SECRET", ""],
  ["SESSION_SECRET", "s".repeat(31)],
])(
  "%s absent ou trop court (%j) : tout est fermé en production, libre en développement",
  (name, value) => {
    const token = openSession(PASSWORD, NOW)!;
    vi.stubEnv(name, value);
    expect(isClosed()).toBe(true);
    expect(hasAccess(token, NOW)).toBe(false);
    expect(openSession(process.env.APP_PASSWORD!, NOW)).toBeNull();

    vi.stubEnv("NODE_ENV", "development");
    expect(isClosed()).toBe(false);
    expect(hasAccess(undefined, NOW)).toBe(true);
  },
);

test("bien configurée, l'app demande une session aussi en développement", () => {
  vi.stubEnv("NODE_ENV", "development");
  expect(isClosed()).toBe(false);
  expect(hasAccess(undefined, NOW)).toBe(false);
});

test.each([
  ["/contacts/3", "/contacts/3"],
  ["/contacts?etape=meeting", "/contacts?etape=meeting"],
  ["", "/"],
  ["contacts", "/"],
  ["https://evil.example/", "/"],
  ["//evil.example", "/"],
  ["/\\evil.example", "/"],
  ["/.//evil.example", "/"],
  ["/\t/evil.example", "/"],
  ["javascript:alert(1)", "/"],
  ["/connexion?retour=/", "/"],
])("l'adresse de retour reste dans l'app : %j donne %s", (value, path) => {
  expect(returnPath(value)).toBe(path);
});
