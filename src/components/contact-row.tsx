import type { ReactNode } from "react";
import { FollowUpBadge } from "@/components/follow-up-badge";
import { StageDot } from "@/components/stage-dot";

type ContactRowProps = {
  /** Texte, ou lien : sa zone cliquable couvre alors toute la ligne. */
  name: ReactNode;
  company?: string;
  email?: string;
  phone?: string;
  stage: { label: string; position: number; lost?: boolean };
  followUp?: { label: string; due: boolean };
};

/** Un contact sur une ligne, pour une longue liste. */
export function ContactRow({
  name,
  company,
  email,
  phone,
  stage,
  followUp,
}: ContactRowProps) {
  return (
    <article className="relative grid items-center gap-x-4 gap-y-1.5 rounded-xl border bg-card px-4 py-3 text-sm text-card-foreground shadow-xs hover:border-input hover:shadow-md md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.3fr)_8rem_8rem]">
      <div className="min-w-0">
        <h3 className="truncate text-base font-semibold [&_a]:outline-none [&_a]:after:absolute [&_a]:after:inset-0 [&_a]:after:rounded-xl [&_a]:focus-visible:after:ring-3 [&_a]:focus-visible:after:ring-ring">
          {name}
        </h3>
        {company && (
          <p className="truncate text-muted-foreground">{company}</p>
        )}
      </div>
      <div className="min-w-0 text-muted-foreground">
        {email && <p className="truncate">{email}</p>}
        {phone && <p className="truncate tabular-nums">{phone}</p>}
      </div>
      <div className="flex items-center gap-1.5 font-medium">
        <StageDot position={stage.position} lost={stage.lost} />
        <p>{stage.label}</p>
      </div>
      {followUp && (
        <div className="md:justify-self-end">
          <FollowUpBadge {...followUp} />
        </div>
      )}
    </article>
  );
}
