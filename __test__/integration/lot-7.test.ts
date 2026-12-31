import type { Locator, Page } from "playwright-core";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  test,
  vi,
} from "vitest";
import {
  addContact,
  advanceContact,
  getContact,
  getContacts,
  loseContact,
  removeContact,
  updateContact,
} from "@/services/contacts";
import { STAGES } from "@/services/stages";
import { startApp } from "./browser";

// Critères du lot 7, dans un vrai navigateur (voir plan/plan-lot-7.md).
vi.setConfig({ testTimeout: 20_000 });

let app: Awaited<ReturnType<typeof startApp>> | undefined;
let page: Page;

beforeAll(async () => {
  app = await startApp();
});

afterAll(async () => {
  await app?.stop();
});

beforeEach(async () => {
  for (const { id } of await getContacts()) await removeContact(id);
  page = await app!.newPage({ viewport: { width: 1360, height: 860 } });
});

afterEach(async () => {
  await page.close();
});

/** Ajoute un contact, l'avance de `steps` étapes et prévoit sa relance. */
async function add(name: string, steps = 0, followUp = ""): Promise<number> {
  await addContact({ name, company: "" });
  const [{ id }] = await getContacts();
  for (const { key } of STAGES.slice(0, steps)) await advanceContact(id, key);
  if (followUp) {
    const { version } = (await getContact(String(id)))!;
    const values = { name, company: "", email: "", phone: "", followUp };
    await updateContact(id, version, values);
  }
  return id;
}

const region = (name: string) =>
  page.getByRole("region", { name, exact: true });
const card = (column: string, name: string) =>
  region(column).getByRole("article").filter({ hasText: name });
const button = (name: string) =>
  page.getByRole("button", { name, exact: true });
const open = async () => {
  await page.goto(`${app!.url}/pipeline`);
  await page.getByRole("article").first().waitFor();
};

async function center(target: Locator) {
  const box = (await target.boundingBox())!;
  return [box.x + box.width / 2, box.y + Math.min(box.height / 2, 90)] as const;
}

async function pickUp(source: Locator) {
  const [x, y] = await center(source);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 15, y + 8, { steps: 3 });
}

async function dropOn(target: Locator) {
  const [x, y] = await center(target);
  await page.mouse.move(x, y, { steps: 6 });
  // Le temps d'une image : la cible se lit à chaque rafraîchissement d'écran.
  await page.waitForTimeout(60);
  await page.mouse.up();
}

test("une carte glissée en arrière change de colonne et y reste après rechargement", async () => {
  await add("Camille Exemple", 3);
  await open();
  await pickUp(card("Proposition", "Camille Exemple"));
  await dropOn(region("Contacté"));
  await card("Contacté", "Camille Exemple").waitFor();
  await page.getByText("Camille Exemple : Contacté").waitFor();
  // Le glisser ne doit pas ouvrir la fiche.
  expect(page.url()).toBe(`${app!.url}/pipeline`);

  await page.reload();
  await card("Contacté", "Camille Exemple").waitFor();
});

test("une carte relâchée hors d'une colonne, ou annulée par Échap, ne bouge pas", async () => {
  const id = await add("Camille Exemple", 1);
  const before = await getContact(String(id));
  await open();
  await pickUp(card("Contacté", "Camille Exemple"));
  await dropOn(page.getByRole("heading", { level: 1 }));
  await pickUp(card("Contacté", "Camille Exemple"));
  await page.mouse.move(...(await center(region("Signé"))), { steps: 5 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await card("Contacté", "Camille Exemple").waitFor();
  expect(await getContact(String(id))).toEqual(before);
});

test("déposée sur « Perdu », la carte rejoint les perdus sans relance", async () => {
  const id = await add("Camille Exemple", 2, "2099-12-28");
  await open();
  await pickUp(card("Rendez-vous", "Camille Exemple"));
  await dropOn(page.getByText("Déposer ici : perdu"));
  await card("Perdu", "Camille Exemple").waitFor();
  expect(await card("Perdu", "Camille Exemple").innerText()).not.toContain(
    "2099",
  );
  await vi.waitFor(async () =>
    expect(await getContact(String(id))).toMatchObject({
      lost: true,
      followUp: null,
    }),
  );
});

test("un contact perdu glissé vers une étape y est rouvert", async () => {
  await loseContact(await add("Camille Exemple", 1));
  await open();
  await pickUp(card("Perdu", "Camille Exemple"));
  await dropOn(region("Proposition"));
  await card("Proposition", "Camille Exemple").waitFor();
  expect(await region("Perdu").count()).toBe(0);
});

test("« Annuler » rend l'étape et la relance d'avant", async () => {
  await add("Camille Exemple", 3, "2099-12-28");
  await open();
  await pickUp(card("Proposition", "Camille Exemple"));
  await dropOn(region("Signé"));
  await card("Signé", "Camille Exemple").waitFor();
  await button("Annuler").click();
  await card("Proposition", "Camille Exemple").getByText("28/12/2099").waitFor();
});

test("au clavier, Alt et les flèches déplacent la carte, qui garde le focus", async () => {
  await add("Camille Exemple", 1);
  await open();
  await page.getByRole("link", { name: "Camille Exemple" }).focus();
  for (const [key, column] of [
    ["ArrowRight", "Rendez-vous"],
    ["ArrowLeft", "Contacté"],
    ["ArrowDown", "Perdu"],
    ["ArrowUp", "Contacté"],
  ]) {
    await page.keyboard.press(`Alt+${key}`);
    await card(column, "Camille Exemple").waitFor();
    await vi.waitFor(async () =>
      expect(
        await page.evaluate(() => document.activeElement?.textContent),
      ).toBe("Camille Exemple"),
    );
  }
});

test("au doigt, un appui long puis un glisser déplacent la carte", async () => {
  await add("Camille Exemple");
  await page.close();
  page = await app!.newPage({
    viewport: { width: 390, height: 800 },
    hasTouch: true,
    isMobile: true,
  });
  await open();
  // Seul le tableau défile sur le côté, pas la page.
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  const client = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) =>
    client.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y }],
    });

  const [x, y] = await center(card("À contacter", "Camille Exemple"));
  await touch("touchStart", x, y);
  await page.waitForTimeout(400);
  // Au bord droit, le tableau défile jusqu'à la colonne suivante.
  for (const step of [0.25, 0.5, 0.75, 1]) {
    await touch("touchMove", x + step * (380 - x), y);
  }
  await vi.waitFor(async () => {
    const box = await region("Contacté").boundingBox();
    expect(box!.x).toBeLessThan(150);
  });
  await touch("touchMove", 200, y);
  await page.waitForTimeout(60);
  await touch("touchEnd");
  await page.getByText("Camille Exemple : ").waitFor();
  expect(await card("À contacter", "Camille Exemple").count()).toBe(0);
});

test("un contact modifié ailleurs n'est pas écrasé, et un message le dit", async () => {
  const id = await add("Camille Exemple", 1);
  await open();
  await advanceContact(id, "contacted");
  await pickUp(card("Contacté", "Camille Exemple"));
  await dropOn(region("Signé"));
  await page.getByText("modifié entre-temps").waitFor();
  await card("Rendez-vous", "Camille Exemple").waitFor();
  expect(await getContact(String(id))).toMatchObject({ stage: "meeting" });
});

test("une colonne montre les relances les plus urgentes en haut", async () => {
  await add("Lointaine", 0, "2099-12-28");
  await add("Sans relance");
  await add("Proche", 0, "2099-01-04");
  await open();
  expect(
    await region("À contacter")
      .getByRole("article")
      .getByRole("heading")
      .allTextContents(),
  ).toEqual(["Proche", "Lointaine", "Sans relance"]);
});

test("le thème choisi s'applique à toute l'app et reste après rechargement", async () => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(app!.url);
  const background = () =>
    page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const light = await background();

  await page.getByRole("button", { name: "Thème : système" }).click();
  await page.getByRole("button", { name: "Thème : clair" }).click();
  await page.getByRole("button", { name: "Thème : sombre" }).waitFor();
  const dark = await background();
  expect(dark).not.toBe(light);

  await page.goto(`${app!.url}/pipeline`);
  expect(await background()).toBe(dark);
  await page.getByRole("button", { name: "Thème : sombre" }).click();
  await page.getByRole("button", { name: "Thème : système" }).waitFor();
  expect(await background()).toBe(light);
});
