import { expect, test } from "vitest";
import { STAGES, describeStage, isOpen } from "@/services/stages";

test("les étapes vont de « À contacter » à « Signé »", () => {
  expect(STAGES.map(({ label }) => label)).toEqual([
    "À contacter",
    "Contacté",
    "Rendez-vous",
    "Proposition",
    "Signé",
  ]);
});

test.each([
  ["to_contact", false, true],
  ["proposal", false, true],
  ["signed", false, false],
  ["to_contact", true, false],
] as const)("étape %s, perdu %s : ouverte %s", (stage, lost, open) => {
  expect(isOpen({ stage, lost })).toBe(open);
});

test("une étape s'affiche avec son nom et sa position", () => {
  expect(describeStage({ stage: "meeting", lost: false })).toEqual({
    label: "Rendez-vous",
    position: 3,
    total: 5,
    lost: false,
  });
});

test("un contact perdu s'affiche « Perdu », à la position qu'il avait", () => {
  expect(describeStage({ stage: "meeting", lost: true })).toEqual({
    label: "Perdu",
    position: 3,
    total: 5,
    lost: true,
  });
});

test("une étape inconnue s'affiche comme telle, sans position", () => {
  expect(describeStage({ stage: null, lost: false })).toEqual({
    label: "Étape inconnue",
    position: 0,
    total: 5,
    lost: false,
  });
});
