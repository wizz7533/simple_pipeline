import { connection } from "next/server";
import { getContact } from "@/services/contacts";
import { quickDates, todayInParis } from "@/services/follow-ups";
import { ContactFile } from "./contact-file";
import { MissingContact } from "./missing-contact";

/** La fiche, en panneau ou en pleine page. À placer sous <Suspense>. */
export async function ContactDetails({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const contact = await getContact((await params).id);
  // Pas de notFound() : sous <Suspense>, son message n'est pas dans le HTML.
  if (!contact) return <MissingContact />;
  const today = todayInParis();
  return (
    <ContactFile contact={contact} today={today} dates={quickDates(today)} />
  );
}
