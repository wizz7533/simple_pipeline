// Sans accès à la base : la liste se filtre dans le navigateur.
import type { Contact } from "@/services/contacts";
import { isPlace, type Place } from "@/services/pipeline";
import { STAGES } from "@/services/stages";

export type PlaceFilter = Place | "all";

/** Sans accents ni majuscules. */
function plain(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Chaque mot de `query` doit se trouver dans le nom, l'entreprise, l'email ou le téléphone. */
export function searchContacts(contacts: Contact[], query: string): Contact[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  return contacts.filter(({ name, company, email, phone }) => {
    // Le téléphone se trouve avec ou sans espaces.
    const text = plain(
      [name, company, email, phone, phone?.replace(/\D/g, "")].join("\n"),
    );
    return words.every((word) => text.includes(word));
  });
}

export function filterByPlace(
  contacts: Contact[],
  place: PlaceFilter,
): Contact[] {
  if (!isPlace(place)) return contacts;
  return contacts.filter(({ lost, stage }) =>
    place === "lost" ? lost : !lost && stage === place,
  );
}

/** Les filtres dans l'ordre d'affichage, avec leur nombre de contacts. */
export function countByPlace(contacts: Contact[]) {
  const filters: { place: PlaceFilter; label: string }[] = [
    { place: "all", label: "Tous" },
    ...STAGES.map(({ key, label }) => ({ place: key, label })),
    { place: "lost", label: "Perdu" },
  ];
  return filters.map((filter) => ({
    ...filter,
    count: filterByPlace(contacts, filter.place).length,
  }));
}
