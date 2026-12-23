import { expect, test } from "vitest";
import {
  describeFollowUp,
  isCalendarDate,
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
