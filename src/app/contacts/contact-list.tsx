"use client";

import { useState } from "react";
import Link from "next/link";
import { ContactRow } from "@/components/contact-row";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  countByPlace,
  filterByPlace,
  type PlaceFilter,
  searchContacts,
} from "@/services/contact-search";
import type { Contact } from "@/services/contacts";
import { describeFollowUp } from "@/services/follow-ups";
import { describeStage } from "@/services/stages";

type ContactListProps = {
  contacts: Contact[];
  /** Date de Paris, lue sur le serveur. */
  today: string;
};

export function ContactList({ contacts, today }: ContactListProps) {
  const [query, setQuery] = useState("");
  const [place, setPlace] = useState<PlaceFilter>("all");
  const found = searchContacts(contacts, query);
  const shown = filterByPlace(found, place);

  return (
    <>
      <Input
        type="search"
        aria-label="Rechercher un contact"
        placeholder="Nom, entreprise, email ou téléphone"
        autoComplete="off"
        className="max-w-md"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div
        role="group"
        aria-label="Filtrer par étape"
        className="flex flex-wrap gap-2"
      >
        {countByPlace(found).map(({ place: value, label, count }) => (
          <Button
            key={value}
            variant={value === place ? "default" : "outline"}
            aria-pressed={value === place}
            onClick={() => setPlace(value)}
          >
            {label} <span className="font-normal tabular-nums">{count}</span>
          </Button>
        ))}
      </div>
      <section aria-label="Tous les contacts">
        <p role="status" className="text-muted-foreground">
          {shown.length === 0 && "Aucun contact trouvé."}
        </p>
        <ul className="flex flex-col gap-2">
          {shown.map((contact) => (
            <li key={contact.id}>
              <ContactRow
                name={
                  <Link href={`/contacts/${contact.id}`}>{contact.name}</Link>
                }
                company={contact.company ?? undefined}
                email={contact.email ?? undefined}
                phone={contact.phone ?? undefined}
                stage={describeStage(contact)}
                followUp={
                  contact.followUp
                    ? describeFollowUp(contact.followUp, today)
                    : undefined
                }
              />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
