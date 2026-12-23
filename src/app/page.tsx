import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { cn } from "cn";
import { ContactCard } from "@/components/contact-card";
import { buttonVariants } from "@/components/ui/button";
import { getContacts } from "@/services/contacts";
import { ContactForm } from "./contact-form";
import { RemoveContactButton } from "./remove-contact-button";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-8 px-6 py-8">
      <h1 className="text-3xl font-semibold">simple_pipeline</h1>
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
      {contacts.map(({ id, name, company, email, phone }) => (
        <li key={id}>
          <ContactCard
            name={name}
            company={company ?? undefined}
            email={email ?? undefined}
            phone={phone ?? undefined}
          >
            <Link
              href={`/contacts/${id}`}
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              Ouvrir la fiche
            </Link>
            <RemoveContactButton id={id} name={name} />
          </ContactCard>
        </li>
      ))}
    </ul>
  );
}
