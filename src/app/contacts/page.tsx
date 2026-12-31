import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { AppNav } from "@/app/app-nav";
import { NewContactButton } from "@/app/new-contact-button";
import { getContacts } from "@/services/contacts";
import { todayInParis } from "@/services/follow-ups";
import { ContactList } from "./contact-list";

export const metadata: Metadata = {
  title: "Contacts · simple_pipeline",
};

export default function ContactsPage() {
  return (
    <>
      <AppNav current="/contacts" />
      <main className="mx-auto flex w-full min-w-0 max-w-5xl flex-1 flex-col gap-5 px-4 py-8 md:px-7">
        <h1 className="text-3xl font-bold tracking-tight">Contacts</h1>
        <Suspense fallback={<p>Chargement…</p>}>
          <Contacts />
        </Suspense>
      </main>
    </>
  );
}

async function Contacts() {
  // Sans cela, la liste serait figée au moment du build.
  await connection();
  const contacts = await getContacts();

  if (contacts.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-muted-foreground">
          Aucun contact pour l&apos;instant.
        </p>
        <NewContactButton>Ajoute ton premier contact</NewContactButton>
      </div>
    );
  }
  return <ContactList contacts={contacts} today={todayInParis()} />;
}
