import type { Page, Request } from "playwright-core";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  test,
  vi,
} from "vitest";
import { getContact, getContacts, removeContact } from "@/services/contacts";
import { todayInParis } from "@/services/follow-ups";
import { startApp } from "./browser";
import { startServer } from "./server";
import { PASSWORD, sessionCookie } from "./session";
import { add, save } from "./steps";

vi.setConfig({ testTimeout: 20_000 });

let app: Awaited<ReturnType<typeof startApp>> | undefined;
let page: Page;
let id: number;

beforeAll(async () => {
  app = await startApp();
});

afterAll(async () => {
  await app?.stop();
});

beforeEach(async () => {
  for (const contact of await getContacts()) await removeContact(contact.id);
  id = await add("Camille Exemple");
  page = await app!.newPage({
    signedOut: true,
    viewport: { width: 1360, height: 860 },
  });
});

afterEach(async () => {
  await page.close();
});

const url = (path: string) => `${app!.url}${path}`;
const button = (name: string) =>
  page.getByRole("button", { name, exact: true });
const password = () => page.getByLabel("Mot de passe", { exact: true });
const atSignIn = () => page.waitForURL(/\/connexion(\?|$)/);

async function signIn(value = PASSWORD) {
  await password().fill(value);
  await button("Se connecter").click();
}

test.each(["/", "/contacts", "/contacts/1", "/pipeline", "/design-system", "/exemple", "/inconnue"])(
  "sans session, %s ne montre rien et renvoie vers la connexion",
  async (path) => {
    for (const headers of [{}, { rsc: "1" }] as Record<string, string>[]) {
      const response = await fetch(url(path), { headers, redirect: "manual" });
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toContain("/connexion");
      expect(await response.text()).not.toContain("Camille");
    }
  },
);

test("un mauvais mot de passe affiche une erreur, le bon ouvre la page demandée", async () => {
  await page.goto(url(`/contacts/${id}`));
  await atSignIn();
  expect(await page.getByRole("navigation").count()).toBe(0);

  await signIn("faux");
  await page.getByText("Ce mot de passe n'est pas le bon.").waitFor();
  expect(await page.context().cookies()).toEqual([]);

  await signIn();
  await page.waitForURL(url(`/contacts/${id}`));
  await page.getByRole("heading", { name: "Camille Exemple" }).waitFor();

  const [cookie] = await page.context().cookies();
  expect(cookie).toMatchObject({
    httpOnly: true,
    secure: true,
    sameSite: "Lax",
    path: "/",
  });
  const days = (cookie.expires - Date.now() / 1000) / 86_400;
  expect(days).toBeGreaterThan(29.9);
  expect(days).toBeLessThan(30.1);
});

test("une adresse de retour extérieure mène à l'accueil", async () => {
  await page.goto(url("/connexion?retour=//evil.example"));
  await signIn();
  await page.waitForURL(url("/"));
});

test.each([
  ["grand écran", { width: 1360, height: 860 }],
  ["mobile", { width: 375, height: 700 }],
])("se déconnecter ferme tous les écrans : %s", async (_, viewport) => {
  await page.setViewportSize(viewport);
  await page.goto(url("/contacts"));
  await signIn();
  await page.getByRole("heading", { name: "Camille Exemple" }).waitFor();
  await page.getByRole("link", { name: "Aujourd'hui" }).click();
  // Next.js garde l'écran quitté, caché, avec son propre bouton.
  await page.getByRole("heading", { name: "Tu es à jour" }).waitFor();
  await button("Se déconnecter").click();
  await atSignIn();
  await password().waitFor();
  expect(await page.context().cookies()).toEqual([]);

  await page.goBack();
  await atSignIn();
  await page.goto(url("/contacts"));
  await atSignIn();
});

const expired = () =>
  page.getByText("Ta session a expiré : rien n'a été enregistré.").first();

/** Ouvre un écran avec une session, qui expire ensuite. */
async function openThenExpire(path: string, ready: () => Promise<unknown>) {
  await page.context().addCookies([sessionCookie()]);
  await page.goto(url(path));
  await ready();
  await page.context().clearCookies();
}

/** Se reconnecte dans le nouvel onglet, puis le ferme. */
async function reconnect() {
  const opened = page.context().waitForEvent("page");
  await page.getByRole("link", { name: "Se reconnecter" }).click();
  const tab = await opened;
  await tab.getByLabel("Mot de passe", { exact: true }).fill(PASSWORD);
  await tab.getByRole("button", { name: "Se connecter" }).click();
  await tab.waitForURL(url("/"));
  await tab.close();
}

test("session expirée : « Nouveau contact » garde la saisie, puis l'enregistre après reconnexion", async () => {
  await openThenExpire("/contacts", () => button("Nouveau contact").waitFor());
  await button("Nouveau contact").click();
  const fields = {
    Nom: "Sacha Exemple",
    "Entreprise (facultatif)": "Atelier",
    "Email (facultatif)": "sacha@example.com",
    "Téléphone (facultatif)": "01 99 00 12 34",
    "Première relance (facultatif)": "2099-12-28",
  };
  const field = (label: string) => page.getByLabel(label, { exact: true });
  for (const [label, value] of Object.entries(fields)) {
    await field(label).fill(value);
  }
  await button("Ajouter").click();
  await expired().waitFor();
  for (const [label, value] of Object.entries(fields)) {
    expect(await field(label).inputValue()).toBe(value);
  }
  expect(await getContacts()).toHaveLength(1);

  await reconnect();
  await button("Ajouter").click();
  await page.getByText("Sacha Exemple : contact ajouté").waitFor();
  expect((await getContacts())[0]).toMatchObject({
    name: "Sacha Exemple",
    company: "Atelier",
    email: "sacha@example.com",
    phone: "01 99 00 12 34",
    followUp: "2099-12-28",
  });
});

test.each(["pleine page", "panneau"])(
  "session expirée : un champ de la fiche garde la saisie, puis l'enregistre (%s)",
  async (mode) => {
    const phone = page.getByLabel("Téléphone", { exact: true });
    if (mode === "panneau") {
      await openThenExpire("/contacts", async () => {
        await page.getByRole("link", { name: "Camille Exemple" }).click();
        await phone.waitFor();
      });
    } else {
      await openThenExpire(`/contacts/${id}`, () => phone.waitFor());
    }
    await phone.fill("01 99 00 12 34");
    await phone.press("Enter");
    await expired().waitFor();
    expect(await phone.inputValue()).toBe("01 99 00 12 34");
    expect(await getContact(String(id))).toMatchObject({ phone: null });

    await reconnect();
    await phone.press("Enter");
    await page.getByText("modification enregistrée").waitFor();
    expect(await getContact(String(id))).toMatchObject({
      phone: "01 99 00 12 34",
    });
  },
);

test("session expirée : reporter une relance ou déplacer une carte ne change rien et l'explique", async () => {
  await save(id, { followUp: todayInParis() });
  const before = await getContact(String(id));
  await openThenExpire("/", () => button("Reporter à demain").waitFor());
  await button("Reporter à demain").click();
  await expired().waitFor();
  await button("Reporter à demain").waitFor();

  const card = page.getByRole("link", { name: "Camille Exemple" });
  await openThenExpire("/pipeline", () => card.waitFor());
  await card.focus();
  await page.keyboard.press("Alt+ArrowRight");
  await expired().waitFor();
  expect(await getContact(String(id))).toEqual(before);
});

test("session expirée : « Se déconnecter » mène à la connexion, sans message d'expiration", async () => {
  await openThenExpire("/contacts", () => button("Se déconnecter").waitFor());
  await button("Se déconnecter").click();
  await atSignIn();
  await password().waitFor();
  expect(await expired().count()).toBe(0);
});

test("une session perdue renvoie vers la connexion au changement d'écran, puis y revient", async () => {
  await page.context().addCookies([sessionCookie()]);
  await page.goto(url("/contacts"));
  await page.getByRole("heading", { name: "Camille Exemple" }).waitFor();

  await page.context().clearCookies();
  await page.getByRole("link", { name: "Camille Exemple" }).click();
  await atSignIn();
  await signIn();
  await page.waitForURL(url(`/contacts/${id}`));
  await page.getByText("Camille Exemple").first().waitFor();
});

// `requireSession` est la seconde protection : voir `actions.test.ts`.
test("une action rejouée sans session est arrêtée par le proxy, même envoyée à /connexion", async () => {
  await page.context().addCookies([sessionCookie()]);
  await page.goto(url(`/contacts/${id}`));
  const sent: Request[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST") sent.push(request);
  });
  const phone = page.getByLabel("Téléphone", { exact: true });
  await phone.fill("01 99 00 12 34");
  await phone.press("Enter");
  await page.getByText("modification enregistrée").waitFor();

  const { version } = (await getContact(String(id)))!;
  const { cookie, ...headers } = await sent[0].allHeaders();
  expect(cookie).toContain("session=");
  for (const name of Object.keys(headers)) {
    if (name.startsWith(":") || name === "content-length") delete headers[name];
  }
  // La même action, avec la bonne version et un autre numéro.
  const body = sent[0]
    .postData()!
    .replace("01 99 00 12 34", "01 99 00 99 99")
    .replace(/^\[(\d+),\d+,/, `[$1,${version},`);
  expect(body).toContain(`[${id},${version},`);
  const replay = (path: string, extra = {}) =>
    fetch(url(path), {
      method: "POST",
      headers: { ...headers, ...extra },
      body,
      redirect: "manual",
    });
  // Next.js transfère l'action de /connexion vers un écran qui la contient : le
  // proxy arrête ce transfert, et la réponse est vide.
  const forwarded = await replay("/connexion");
  expect(await forwarded.text()).toBe("{}");
  const direct = await replay(`/contacts/${id}`);
  expect(direct.status).toBe(401);
  expect(await direct.text()).toBe("session-expiree");
  expect(await getContact(String(id))).toMatchObject({
    phone: "01 99 00 12 34",
    version,
  });

  // Témoin : avec la session, le même envoi à /connexion est exécuté.
  await replay("/connexion", { cookie });
  expect(await getContact(String(id))).toMatchObject({
    phone: "01 99 00 99 99",
    version: version + 1,
  });
});

test("sans mot de passe configuré, le serveur de production refuse tout", async () => {
  const server = await startServer({ APP_PASSWORD: "" });
  try {
    for (const path of ["/", "/connexion", "/contacts"]) {
      expect((await fetch(`${server.url}${path}`)).status).toBe(503);
    }
  } finally {
    await server.stop();
  }
});
