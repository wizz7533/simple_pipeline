import { expect, test } from "vitest";
import type { Contact } from "@/services/contacts";
import { arrangeToday } from "@/services/today";

const TODAY = "2026-12-23";
const contact = (id: number, values: Partial<Contact> = {}): Contact => ({
  id,
  name: `Contact ${id}`,
  company: null,
  email: null,
  phone: null,
  stage: "meeting",
  lost: false,
  followUp: null,
  version: 1,
  ...values,
});
const ids = (contacts: Contact[]) => contacts.map(({ id }) => id);

test("les retards et les relances du jour sont séparés, la plus ancienne en premier", () => {
  const { late, due } = arrangeToday(
    [
      contact(5, { followUp: TODAY }),
      contact(4, { followUp: "2026-12-22" }),
      contact(3, { followUp: "2026-12-24" }),
      contact(2, { followUp: "2026-11-30" }),
      contact(1, { followUp: TODAY }),
    ],
    TODAY,
  );
  expect(ids(late)).toEqual([2, 4]);
  expect(ids(due)).toEqual([1, 5]);
});

test("seules les 5 prochaines relances sont à venir, dans l'ordre", () => {
  const contacts = [6, 5, 4, 3, 2, 1].map((day) =>
    contact(day, { followUp: `2027-01-0${day}` }),
  );
  expect(ids(arrangeToday(contacts, TODAY).upcoming)).toEqual([1, 2, 3, 4, 5]);
});

test("un contact signé ou perdu n'est pas « sans relance prévue »", () => {
  const { unplanned } = arrangeToday(
    [
      contact(4),
      contact(3, { stage: "signed" }),
      contact(2, { lost: true }),
      contact(1, { followUp: TODAY }),
    ],
    TODAY,
  );
  expect(ids(unplanned)).toEqual([4]);
});
