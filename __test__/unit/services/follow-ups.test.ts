import { expect, test } from "vitest";
import {
  addDays,
  addMonth,
  describeFollowUp,
  isCalendarDate,
  quickDates,
  todayInParis,
} from "@/services/follow-ups";

test.each([
  ["en hiver, 0 h 30 à Paris", "2026-12-23T23:30:00Z", "2026-12-24"],
  ["en hiver, 23 h 59 à Paris", "2026-12-23T22:59:00Z", "2026-12-23"],
  ["en été, 0 h 30 à Paris", "2026-07-13T22:30:00Z", "2026-07-14"],
])("aujourd'hui est la date de Paris : %s", (_, now, today) => {
  expect(todayInParis(new Date(now))).toBe(today);
});

test.each([
  ["2026-12-28", true],
  ["2028-02-29", true],
  ["2026-02-29", false],
  ["2026-13-01", false],
  ["2026-12-00", false],
  ["28/12/2026", false],
  ["demain", false],
])("%s est une date du calendrier : %s", (value, valid) => {
  expect(isCalendarDate(value)).toBe(valid);
});

test.each([
  ["2026-12-22", "22/12/2026", true],
  ["2026-12-23", "Aujourd'hui", true],
  ["2026-12-24", "24/12/2026", false],
])("le 23/12/2026, la relance du %s affiche %s", (date, label, due) => {
  expect(describeFollowUp(date, "2026-12-23")).toEqual({ label, due });
});

test.each([
  ["2026-12-31", 1, "2027-01-01"],
  ["2028-02-28", 1, "2028-02-29"],
  // Passage à l'heure d'été : un jour de 23 heures.
  ["2026-03-28", 3, "2026-03-31"],
])("%s plus %i jours donne %s", (date, days, expected) => {
  expect(addDays(date, days)).toBe(expected);
});

test.each([
  ["2026-12-23", "2027-01-23"],
  ["2027-01-31", "2027-02-28"],
  ["2028-01-31", "2028-02-29"],
  ["2026-08-31", "2026-09-30"],
])("un mois après le %s, c'est le %s", (date, expected) => {
  expect(addMonth(date)).toBe(expected);
});

test("les dates rapides partent d'aujourd'hui", () => {
  expect(quickDates("2026-12-31")).toEqual([
    { label: "Demain", date: "2027-01-01" },
    { label: "Dans 3 jours", date: "2027-01-03" },
    { label: "Dans 1 semaine", date: "2027-01-07" },
    { label: "Dans 1 mois", date: "2027-01-31" },
  ]);
});
