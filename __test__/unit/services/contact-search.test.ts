import { expect, test } from "vitest";
import type { Contact } from "@/services/contacts";
import {
  countByPlace,
  filterByPlace,
  searchContacts,
} from "@/services/contact-search";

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

const people = [
  contact(1, { name: "Zoé Témoin", company: "Studio Fictif" }),
  contact(2, { name: "Camille", email: "camille@example.com" }),
  contact(3, { name: "Alix", phone: "01 99 00 12 34" }),
];

test.each([
  ["zoe", [1]],
  ["TÉMOIN", [1]],
  ["fictif zoé", [1]],
  ["example.com", [2]],
  ["99 00 12", [3]],
  ["01990012", [3]],
  ["  ", [1, 2, 3]],
  ["inconnu", []],
  ["zoé camille", []],
])("la recherche %j trouve %j", (query, expected) => {
  expect(ids(searchContacts(people, query))).toEqual(expected);
});

const placed = [
  contact(1),
  contact(2, { lost: true }),
  contact(3, { stage: "signed" }),
  contact(4, { stage: null }),
];

test("un contact perdu n'est que dans « Perdu », pas à son étape", () => {
  expect(ids(filterByPlace(placed, "meeting"))).toEqual([1]);
  expect(ids(filterByPlace(placed, "lost"))).toEqual([2]);
  expect(ids(filterByPlace(placed, "all"))).toEqual([1, 2, 3, 4]);
});

test("chaque filtre a son nombre, même zéro", () => {
  expect(countByPlace(placed)).toEqual([
    { place: "all", label: "Tous", count: 4 },
    { place: "to_contact", label: "À contacter", count: 0 },
    { place: "contacted", label: "Contacté", count: 0 },
    { place: "meeting", label: "Rendez-vous", count: 1 },
    { place: "proposal", label: "Proposition", count: 0 },
    { place: "signed", label: "Signé", count: 1 },
    { place: "lost", label: "Perdu", count: 1 },
  ]);
});
