// Règles de l'écran Aujourd'hui, sans accès à la base.
import type { Contact } from "@/services/contacts";
import { isOpen } from "@/services/stages";

const UPCOMING_COUNT = 5;

export type Today = {
  /** Relances en retard, la plus ancienne en premier. */
  late: Contact[];
  /** Relances du jour. */
  due: Contact[];
  /** Les prochaines, de la plus proche à la plus lointaine. */
  upcoming: Contact[];
  /** Contacts ouverts, sans relance. */
  unplanned: Contact[];
};

export function arrangeToday(contacts: Contact[], today: string): Today {
  const planned = contacts
    .flatMap((contact) =>
      contact.followUp ? [{ contact, date: contact.followUp }] : [],
    )
    .sort((a, b) =>
      a.date === b.date
        ? a.contact.id - b.contact.id
        : a.date < b.date
          ? -1
          : 1,
    );
  const pick = (keep: (date: string) => boolean) =>
    planned.filter(({ date }) => keep(date)).map(({ contact }) => contact);

  return {
    late: pick((date) => date < today),
    due: pick((date) => date === today),
    upcoming: pick((date) => date > today).slice(0, UPCOMING_COUNT),
    unplanned: contacts.filter(
      (contact) => isOpen(contact) && !contact.followUp,
    ),
  };
}
