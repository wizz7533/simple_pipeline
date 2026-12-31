import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import {
  AdvanceButton,
  LoseButton,
  OpenContactLink,
  ReopenButton,
} from "@/app/contact-actions";
import { ContactForm } from "@/app/contact-form";
import { RemoveContactButton } from "@/app/remove-contact-button";
import { ContactCard } from "@/components/contact-card";
import { MainNav } from "@/components/main-nav";
import { getContacts } from "@/services/contacts";
import { describeFollowUp } from "@/services/follow-ups";
import { describeStage, isOpen } from "@/services/stages";

export const metadata: Metadata = {
  title: "Contacts · simple_pipeline",
};

export default function ContactsPage() {
  return (
    <>
      <MainNav current="/contacts" />
      <main className="mx-auto flex w-full min-w-0 max-w-2xl flex-1 flex-col gap-8 px-6 py-8">
        <h1 className="text-3xl font-bold tracking-tight">Contacts</h1>
        <section aria-labelledby="add-title" className="flex flex-col gap-4">
          <h2 id="add-title" className="text-xl font-semibold">
            Ajouter un contact
          </h2>
          <ContactForm />
        </section>
        <section aria-labelledby="list-title" className="flex flex-col gap-4">
          <h2 id="list-title" className="text-xl font-semibold">
            Tous les contacts
          </h2>
          <Suspense fallback={<p>Chargement…</p>}>
            <ContactList />
          </Suspense>
        </section>
      </main>
    </>
  );
}

async function ContactList() {
  // Sans cela, la liste serait figée au moment du build.
  await connection();
  const contacts = await getContacts();

  if (contacts.length === 0) {
    return (
      <p className="text-muted-foreground">
        Aucun contact pour l&apos;instant. Ajoute ton premier contact avec le
        formulaire ci-dessus.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-2.5">
      {contacts.map((contact) => (
        <li key={contact.id}>
          <ContactCard
            name={contact.name}
            company={contact.company ?? undefined}
            email={contact.email ?? undefined}
            phone={contact.phone ?? undefined}
            stage={describeStage(contact)}
            followUp={
              contact.followUp ? describeFollowUp(contact.followUp) : undefined
            }
          >
            {contact.lost && <ReopenButton id={contact.id} />}
            {isOpen(contact) && (
              <>
                {contact.stage && (
                  <AdvanceButton id={contact.id} stage={contact.stage} />
                )}
                <LoseButton id={contact.id} />
              </>
            )}
            <OpenContactLink id={contact.id} />
            <RemoveContactButton id={contact.id} name={contact.name} />
          </ContactCard>
        </li>
      ))}
    </ul>
  );
}
