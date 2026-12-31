import { expect, test } from "vitest";
import type { Contact } from "@/services/contacts";
import { arrangePipeline, canMove, moved } from "@/services/pipeline";

const contact = (values: Partial<Contact>): Contact => ({
  id: 1,
  name: "Camille",
  company: null,
  email: null,
  phone: null,
  stage: "meeting",
  lost: false,
  followUp: null,
  version: 1,
  ...values,
});

test("une colonne est triée par relance, puis du plus récent au plus ancien", () => {
  const { columns } = arrangePipeline([
    contact({ id: 1 }),
    contact({ id: 2, followUp: "2027-01-04" }),
    contact({ id: 3, followUp: "2026-12-20" }),
    contact({ id: 4 }),
    contact({ id: 5, followUp: "2027-01-04" }),
  ]);
  expect(columns[2].contacts.map(({ id }) => id)).toEqual([3, 5, 2, 4, 1]);
});

test("un contact ne se déplace pas là où il est déjà", () => {
  expect(canMove(contact({}), "meeting")).toBe(false);
  expect(canMove(contact({}), "to_contact")).toBe(true);
  expect(canMove(contact({ lost: true }), "lost")).toBe(false);
  // Un contact perdu peut revenir à son étape.
  expect(canMove(contact({ lost: true }), "meeting")).toBe(true);
});

test("seul un contact ouvert peut être perdu", () => {
  expect(canMove(contact({}), "lost")).toBe(true);
  expect(canMove(contact({ stage: "signed" }), "lost")).toBe(false);
});

test("un déplacement garde la relance d'un contact ouvert et change la version", () => {
  const planned = contact({ followUp: "2027-01-04" });
  expect(moved(planned, "proposal")).toEqual({
    ...planned,
    stage: "proposal",
    version: 2,
  });
  expect(moved(planned, "signed").followUp).toBeNull();
  expect(moved(planned, "lost")).toMatchObject({
    stage: "meeting",
    lost: true,
    followUp: null,
  });
});
