import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ContactCard } from "@/components/contact-card";
import { MainNav } from "@/components/main-nav";
import { buttonVariants } from "@/components/ui/button";
import { getContacts, getContactsToFollowUp } from "@/services/contacts";
import { describeFollowUp } from "@/services/follow-ups";
import { describeStage } from "@/services/stages";
import { CompleteFollowUpForm } from "./complete-follow-up-form";
import { OpenContactLink } from "./contact-actions";

export const metadata: Metadata = {
  title: "Aujourd'hui · simple_pipeline",
};

export default function TodayPage() {
  return (
    <>
      <MainNav current="/" />
      <main className="mx-auto flex w-full min-w-0 max-w-2xl flex-1 flex-col px-6 py-8">
        <section aria-labelledby="due-title" className="flex flex-col gap-6">
          <h1 id="due-title" className="text-3xl font-bold tracking-tight">
            À relancer aujourd&apos;hui
          </h1>
          <Suspense fallback={<p>Chargement…</p>}>
            <FollowUpList />
          </Suspense>
        </section>
      </main>
    </>
  );
}

async function FollowUpList() {
  // « Aujourd'hui » et la liste se lisent à chaque requête, pas au build.
  await connection();
  const contacts = await getContactsToFollowUp();

  if (contacts.length === 0) {
    const isEmpty = (await getContacts()).length === 0;
    return (
      <>
        <p className="text-muted-foreground">
          Tu es à jour : aucune relance pour aujourd&apos;hui.
        </p>
        {isEmpty && (
          <Link
            href="/contacts#new-name"
            className={`${buttonVariants()} self-start`}
          >
            Ajoute ton premier contact
          </Link>
        )}
      </>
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
            <OpenContactLink id={contact.id} />
          </ContactCard>
        </li>
      ))}
    </ul>
  );
}
