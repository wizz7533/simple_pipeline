import type { ReactNode } from "react";
import { FollowUpBadge } from "@/components/follow-up-badge";

type PipelineCardProps = {
  /** Texte, ou lien : sa zone cliquable couvre alors toute la carte. */
  name: ReactNode;
  company?: string;
  followUp?: { label: string; due: boolean };
  /** Bouton d'action, au-dessus de la zone cliquable. */
  children?: ReactNode;
};

export function PipelineCard({
  name,
  company,
  followUp,
  children,
}: PipelineCardProps) {
  return (
    <article className="relative flex flex-col gap-2.5 rounded-xl border bg-card p-3 text-sm text-card-foreground shadow-xs transition-shadow hover:border-input hover:shadow-md">
      <div>
        <h3 className="text-base leading-snug font-semibold wrap-anywhere [&_a]:outline-none [&_a]:after:absolute [&_a]:after:inset-0 [&_a]:after:rounded-xl [&_a]:focus-visible:after:ring-3 [&_a]:focus-visible:after:ring-ring">
          {name}
        </h3>
        {company && (
          <p className="truncate text-muted-foreground">{company}</p>
        )}
      </div>
      {(followUp || children) && (
        <div className="flex items-center justify-between gap-2">
          {followUp ? <FollowUpBadge {...followUp} /> : <span />}
          <div className="relative z-1">{children}</div>
        </div>
      )}
    </article>
  );
}
