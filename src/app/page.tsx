import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { cn } from "cn";
import { ContactCard } from "@/components/contact-card";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  type Contact,
  getContacts,
  getContactsToFollowUp,
} from "@/services/contacts";
import { describeFollowUp } from "@/services/follow-ups";
import { describeStage, isOpen } from "@/services/stages";
import {
  advanceContactAction,
  loseContactAction,
  reopenContactAction,
} from "./actions";
import { CompleteFollowUpForm } from "./complete-follow-up-form";
import { ContactForm } from "./contact-form";
import { RemoveContactButton } from "./remove-contact-button";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-8 px-6 py-8">
      <h1 className="text-3xl font-semibold">simple_pipeline</h1>
      <section aria-labelledby="due-title" className="flex flex-col gap-4">
        <h2 id="due-title" className="text-xl font-semibold">
          À relancer aujourd&apos;hui
        </h2>
        <Suspense fallback={<p>Chargement…</p>}>
          <FollowUpList />
        </Suspense>
      </section>
      <section aria-labelledby="add-title" className="flex flex-col gap-4">
        <h2 id="add-title" className="text-xl font-semibold">
          Ajouter un contact
        </h2>
        <ContactForm />
      </section>
      <section aria-labelledby="list-title" className="flex flex-col gap-4">
        <h2 id="list-title" className="text-xl font-semibold">
          Contacts
        </h2>
        <Suspense fallback={<p>Chargement…</p>}>
          <ContactList />
        </Suspense>
      </section>
    </main>
  );
}

async function FollowUpList() {
  // « Aujourd'hui » et la liste se lisent à chaque requête, pas au build.
  await connection();
  const contacts = await getContactsToFollowUp();

  if (contacts.length === 0) {
    return (
      <p className="text-muted-foreground">
        Tu es à jour : aucune relance pour aujourd&apos;hui.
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
            {contact.followUp && (
              <CompleteFollowUpForm
                id={contact.id}
                name={contact.name}
                followUp={contact.followUp}
              />
            )}
          </ContactCard>
        </li>
      ))}
    </ul>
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
            <StageButtons contact={contact} />
            <Link
              href={`/contacts/${contact.id}`}
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              Ouvrir la fiche
            </Link>
            <RemoveContactButton id={contact.id} name={contact.name} />
          </ContactCard>
        </li>
      ))}
    </ul>
  );
}

function StageButtons({ contact }: { contact: Contact }) {
  const { id, stage, lost } = contact;

  if (lost) {
    return (
      <form action={reopenContactAction.bind(null, id)}>
        <Button type="submit">Rouvrir</Button>
      </form>
    );
  }
  if (!isOpen(contact)) return null;

  return (
    <>
      {stage && (
        <form action={advanceContactAction.bind(null, id, stage)}>
          <Button type="submit">Étape suivante</Button>
        </form>
      )}
      <form action={loseContactAction.bind(null, id)}>
        <Button type="submit" variant="outline">
          Marquer perdu
        </Button>
      </form>
    </>
  );
}
