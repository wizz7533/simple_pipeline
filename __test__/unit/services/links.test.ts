import { expect, test } from "vitest";
import { mailtoLink } from "@/services/links";

test("un email courant garde son adresse lisible", () => {
  expect(mailtoLink("camille@example.com")).toBe("mailto:camille@example.com");
});

test.each([
  [
    "camille%40example.com?bcc=x@evil.example",
    "mailto:camille%2540example.com%3Fbcc%3Dx@evil.example",
  ],
  [
    "camille@example.com?cc=a&bcc=b",
    "mailto:camille@example.com%3Fcc%3Da%26bcc%3Db",
  ],
  ["camille+pro@example.com", "mailto:camille%2Bpro@example.com"],
])("le contenu d'un email n'ajoute aucun champ au message : %s", (email, link) => {
  expect(mailtoLink(email)).toBe(link);
  expect(new URL(link).search).toBe("");
});
