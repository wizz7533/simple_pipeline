import type { Metadata } from "next";
import { type ReactNode, Suspense } from "react";
import { connection } from "next/server";
import {
  AdvanceButton,
  OpenContactLink,
  ReopenButton,
} from "@/app/contact-actions";
import { ContactCard } from "@/components/contact-card";
import { MainNav } from "@/components/main-nav";
import { type Contact, getPipeline } from "@/services/contacts";
import { describeFollowUp } from "@/services/follow-ups";
import { isOpen } from "@/services/stages";

export const metadata: Metadata = {
  title: "Pipeline · simple_pipeline",
};

const GRID = "grid gap-4 sm:grid-cols-2 lg:grid-cols-5";

export default function PipelinePage() {
  return (
    <>
      <MainNav current="/pipeline" />
      <main className="mx-auto flex w-full max-w-384 flex-1 flex-col gap-6 px-6 py-8">
        <h1 className="text-3xl font-semibold">Pipeline</h1>
        <Suspense fallback={<p>Chargement…</p>}>
          <Board />
        </Suspense>
      </main>
    </>
  );
}

async function Board() {
  // Sans cela, les colonnes seraient figées au moment du build.
  await connection();
  const { columns, lost, unknown } = await getPipeline();

  return (
    <div className="flex flex-col gap-8">
      <div className={GRID}>
        {columns.map(({ key, label, contacts }) => (
          <StageSection key={key} id={key} label={label} contacts={contacts} />
        ))}
      </div>
      {unknown.length > 0 && (
        <StageSection
          id="unknown"
          label="Étape inconnue"
          contacts={unknown}
          listClassName={GRID}
        />
      )}
      {lost.length > 0 && (
        <StageSection
          id="lost"
          label="Perdu"
          contacts={lost}
          listClassName={GRID}
        />
      )}
    </div>
  );
}

function countLabel(count: number): string {
  if (count === 0) return "Aucun contact";
  return count === 1 ? "1 contact" : `${count} contacts`;
}

type StageSectionProps = {
  id: string;
  label: string;
  contacts: Contact[];
  listClassName?: string;
};

function StageSection({
  id,
  label,
  contacts,
  listClassName = "flex flex-col gap-2.5",
}: StageSectionProps) {
  const titleId = `stage-${id}`;

  return (
    <section
      aria-labelledby={titleId}
      className="flex min-w-0 flex-col gap-3 rounded-lg bg-muted p-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 id={titleId} className="font-semibold">
          {label}
        </h2>
        <p className="text-sm text-muted-foreground">
          {countLabel(contacts.length)}
        </p>
      </div>
      {contacts.length > 0 && (
        <ul className={listClassName}>
          {contacts.map((contact) => (
            <li key={contact.id} className="min-w-0">
              <ContactCard
                name={contact.name}
                company={contact.company ?? undefined}
                followUp={
                  contact.followUp
                    ? describeFollowUp(contact.followUp)
                    : undefined
                }
              >
                <MoveButton contact={contact} />
                <OpenContactLink id={contact.id} />
              </ContactCard>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function MoveButton({ contact }: { contact: Contact }): ReactNode {
  if (contact.lost) return <ReopenButton id={contact.id} />;
  if (!contact.stage || !isOpen(contact)) return null;
  return <AdvanceButton id={contact.id} stage={contact.stage} />;
}
