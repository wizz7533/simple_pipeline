import type { Locator } from "playwright-core";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { todayInParis } from "@/services/follow-ups";
import { startApp } from "./browser";
import { add, save } from "./steps";

vi.setConfig({ testTimeout: 20_000 });

let app: Awaited<ReturnType<typeof startApp>> | undefined;

beforeAll(async () => {
  app = await startApp();
  await save(await add("Camille Exemple"), {
    company: "Atelier Modèle",
    followUp: todayInParis(),
  });
  await add("Sacha Exemple");
});

afterAll(async () => {
  await app?.stop();
});

type Options = NonNullable<Parameters<NonNullable<typeof app>["newPage"]>[0]>;

/** L'accueil en cours de chargement : sans JavaScript, rien ne remplace le squelette. */
async function openLoading(options: Options = {}) {
  const page = await app!.newPage({ ...options, javaScriptEnabled: false });
  await page.goto(app!.url);
  const shapes = page.locator('main [role="status"] + [aria-hidden="true"]');
  return { page, shapes };
}

const box = async (locator: Locator) => (await locator.boundingBox())!;

function expectClose(a: number, b: number, what: string, margin = 4) {
  expect(Math.abs(a - b), `${what} : ${a} et ${b}`).toBeLessThanOrEqual(margin);
}

test.each([
  ["mobile", { width: 375, height: 800 }],
  ["grand écran", { width: 1360, height: 860 }],
])("les contacts remplacent le squelette sans décalage : %s", async (_, viewport) => {
  const { page: loading, shapes } = await openLoading({ viewport });
  await shapes.waitFor();
  const page = await app!.newPage({ viewport });
  await page.goto(app!.url);
  const main = page.getByRole("region", { name: "À relancer aujourd'hui" });
  await main.getByRole("article").waitFor();

  const title = await box(page.getByRole("heading", { level: 1 }));
  const titleShape = await box(shapes.locator('[data-slot="skeleton"]').first());
  expectClose(titleShape.x, title.x, "titre, gauche");
  expectClose(titleShape.y, title.y, "titre, haut");
  expectClose(titleShape.height, title.height, "titre, hauteur");

  const card = await box(main.getByRole("article"));
  const cardShape = await box(shapes.locator("li").first());
  expectClose(cardShape.y, card.y, "carte, haut");
  expectClose(cardShape.width, card.width, "carte, largeur");
  expectClose(cardShape.height, card.height, "carte, hauteur", 8);

  const side = await box(
    page.getByRole("region", { name: "Sans relance prévue" }),
  );
  const sideShape = await box(shapes.locator("> div").last().locator("> *").first());
  expectClose(sideShape.x, side.x, "colonne, gauche");
  expectClose(sideShape.width, side.width, "colonne, largeur");
  if (viewport.width > 1000) expectClose(sideShape.y, side.y, "colonne, haut");

  await loading.close();
  await page.close();
});

test("un lecteur d'écran entend « Chargement… », pas les formes", async () => {
  const { page, shapes } = await openLoading();
  const status = page.getByRole("status").filter({ hasText: "Chargement…" });
  expect(await status.count()).toBe(1);
  const count = await page.locator('main [data-slot="skeleton"]').count();
  expect(count).toBeGreaterThan(5);
  expect(await shapes.locator('[data-slot="skeleton"]').count()).toBe(count);
  expect(await shapes.innerText()).toBe("");
  await page.close();
});

test("le squelette suit le thème et le réglage « réduire les animations »", async () => {
  const styles = [];
  for (const options of [
    { colorScheme: "light", reducedMotion: "no-preference" },
    { colorScheme: "dark", reducedMotion: "reduce" },
  ] as const) {
    const { page, shapes } = await openLoading(options);
    styles.push(
      await shapes
        .locator('[data-slot="skeleton"]')
        .first()
        .evaluate((shape) => {
          const { backgroundColor, animationName } = getComputedStyle(shape);
          return { backgroundColor, animationName };
        }),
    );
    await page.close();
  }
  const [light, dark] = styles;
  expect(light.backgroundColor).not.toBe(dark.backgroundColor);
  expect(light.animationName).toBe("pulse");
  expect(dark.animationName).toBe("none");
});
