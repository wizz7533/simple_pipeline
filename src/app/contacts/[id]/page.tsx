import type { Metadata } from "next";
import { Suspense } from "react";
import { AppNav } from "@/app/app-nav";
import { ContactDetails } from "@/app/contacts/contact-details";

export const metadata: Metadata = {
  title: "Fiche du contact · simple_pipeline",
};

/** Lien direct ou rechargement. Depuis un écran, la fiche s'ouvre dans `@panel`. */
export default function ContactPage({ params }: PageProps<"/contacts/[id]">) {
  return (
    <>
      <AppNav current="/contacts" />
      <main className="mx-auto flex w-full min-w-0 max-w-xl flex-1 flex-col gap-4 px-6 py-8">
        <Suspense fallback={<p>Chargement…</p>}>
          <ContactDetails params={params} />
        </Suspense>
      </main>
    </>
  );
}
