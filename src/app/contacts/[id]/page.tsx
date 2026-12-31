import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { cn } from "cn";
import { MainNav } from "@/components/main-nav";
import { buttonVariants } from "@/components/ui/button";
import { getContact } from "@/services/contacts";
import { isOpen } from "@/services/stages";
import { EditContactForm } from "./edit-contact-form";

export const metadata: Metadata = {
  title: "Fiche du contact · simple_pipeline",
};

export default function ContactPage({ params }: PageProps<"/contacts/[id]">) {
  return (
    <>
      <MainNav current="/contacts" />
      <main className="mx-auto flex w-full min-w-0 max-w-2xl flex-1 flex-col gap-8 px-6 py-8">
        <Suspense fallback={<p>Chargement…</p>}>
          <ContactDetails params={params} />
        </Suspense>
      </main>
    </>
  );
}

async function ContactDetails({
  params,
}: Pick<PageProps<"/contacts/[id]">, "params">) {
  await connection();
  const contact = await getContact((await params).id);
  // Pas de notFound() : sous <Suspense>, son message n'est pas dans le HTML.
  if (!contact) return <MissingContact />;

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Fiche du contact</h1>
      <EditContactForm
        id={contact.id}
        version={contact.version}
        initialValues={{
          name: contact.name,
          company: contact.company ?? "",
          email: contact.email ?? "",
          phone: contact.phone ?? "",
          stage: contact.lost ? undefined : (contact.stage ?? ""),
          followUp: isOpen(contact) ? (contact.followUp ?? "") : undefined,
        }}
      />
    </>
  );
}

function MissingContact() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold tracking-tight">Ce contact n&apos;existe pas</h1>
      <p className="text-muted-foreground">
        Il a peut-être été supprimé. Tu peux le créer ou revenir à
        l&apos;accueil.
      </p>
      <div className="flex flex-wrap gap-2">
        <Link href="/contacts#new-name" className={buttonVariants()}>
          Créer le contact
        </Link>
        <Link href="/" className={cn(buttonVariants({ variant: "outline" }))}>
          Revenir à l&apos;accueil
        </Link>
      </div>
    </div>
  );
}
