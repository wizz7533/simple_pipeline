import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { FollowUpBadge } from "@/components/follow-up-badge";
import { buttonVariants } from "@/components/ui/button";
import { type Contact, getContacts } from "@/services/contacts";
import {
  describeFollowUp,
  quickDates,
  todayInParis,
} from "@/services/follow-ups";
import { arrangeToday } from "@/services/today";
import { AppNav } from "./app-nav";
import { NewContactButton } from "./new-contact-button";
import { SignOutButton } from "./sign-out-button";
import { TodayList } from "./today-list";
import { TodaySkeleton } from "./today-skeleton";

export const metadata: Metadata = {
  title: "Aujourd'hui · simple_pipeline",
};

export default function TodayPage() {
  return (
    <>
      <AppNav current="/" />
      <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-4 py-8 md:px-7">
        <Suspense fallback={<TodaySkeleton />}>
          <Today />
        </Suspense>
        {/* Sur grand écran, ce bouton est dans le menu. */}
        <SignOutButton className="mt-8 md:hidden" />
      </main>
    </>
  );
}

async function Today() {
  // « Aujourd'hui » et les relances se lisent à chaque requête, pas au build.
  await connection();
  const today = todayInParis();
  const contacts = await getContacts();
  const { late, due, upcoming, unplanned } = arrangeToday(contacts, today);

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <TodayList
        late={late}
        due={due}
        today={today}
        dates={quickDates(today)}
        empty={<UpToDate isEmpty={contacts.length === 0} />}
      />
      <div className="flex min-w-0 flex-col gap-3">
        <SideList id="upcoming" title="À venir" contacts={upcoming} />
        <SideList
          id="unplanned"
          title="Sans relance prévue"
          contacts={unplanned}
        />
      </div>
    </div>
  );
}

function UpToDate({ isEmpty }: { isEmpty: boolean }) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-2xl bg-accent p-6 text-accent-foreground">
      <p>Personne n&apos;attend de relance aujourd&apos;hui.</p>
      {isEmpty ? (
        <NewContactButton>Ajoute ton premier contact</NewContactButton>
      ) : (
        <Link href="/pipeline" className={buttonVariants()}>
          Voir le pipeline
        </Link>
      )}
    </div>
  );
}

type SideListProps = { id: string; title: string; contacts: Contact[] };

function SideList({ id, title, contacts }: SideListProps) {
  if (contacts.length === 0) return null;
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="flex flex-col gap-2 rounded-2xl bg-muted p-4"
    >
      <h2 id={`${id}-title`} className="font-semibold">
        {title}
      </h2>
      <ul className="flex flex-col">
        {contacts.map(({ id: contactId, name, followUp }) => (
          <li
            key={contactId}
            className="flex min-h-10 items-center justify-between gap-3"
          >
            <Link
              href={`/contacts/${contactId}`}
              className="min-w-0 truncate py-1.5 font-medium underline-offset-4 hover:underline"
            >
              {name}
            </Link>
            {followUp && <FollowUpBadge {...describeFollowUp(followUp)} />}
          </li>
        ))}
      </ul>
    </section>
  );
}
