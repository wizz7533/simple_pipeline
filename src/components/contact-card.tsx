import type { ReactNode } from "react";
import { FollowUpBadge } from "@/components/follow-up-badge";
import { StageDot, stageTone } from "@/components/stage-dot";

type ContactCardProps = {
  /** Texte ou lien. */
  name: ReactNode;
  company?: string;
  email?: string;
  phone?: string;
  stage?: { label: string; position: number; total: number; lost?: boolean };
  followUp?: { label: string; due: boolean };
  /** Boutons d'action. */
  children?: ReactNode;
};

export function ContactCard({
  name,
  company,
  email,
  phone,
  stage,
  followUp,
  children,
}: ContactCardProps) {
  return (
    <article className="rounded-xl border bg-card p-4 text-sm text-card-foreground shadow-xs">
      <div className="flex items-baseline justify-between gap-3">
        <h4 className="min-w-0 text-base font-semibold wrap-anywhere">{name}</h4>
        {stage && (
          <div className="flex shrink-0 items-center gap-1.5">
            <StageDot position={stage.position} lost={stage.lost} />
            <p
              className={`font-medium ${stage.lost ? "text-muted-foreground" : ""}`}
            >
              {stage.label}
            </p>
          </div>
        )}
      </div>
      {company && (
        <p className="text-muted-foreground wrap-anywhere">{company}</p>
      )}
      {stage && (
        <div
          role="img"
          aria-label={
            stage.position > 0
              ? `Étape ${stage.position} sur ${stage.total}`
              : "Étape inconnue"
          }
          className="my-3 flex gap-1"
        >
          {Array.from({ length: stage.total }, (_, index) => (
            <span
              key={index}
              className={`h-1.5 flex-1 rounded-full ${index < stage.position ? stageTone(stage.position, stage.lost) : "bg-secondary"}`}
            />
          ))}
        </div>
      )}
      <dl className="flex flex-col gap-1 not-empty:mt-2.5">
        {email && <Row label="Email">{email}</Row>}
        {phone && (
          <Row label="Téléphone">
            <span className="tabular-nums">{phone}</span>
          </Row>
        )}
        {followUp && (
          <Row label="Relance">
            <FollowUpBadge {...followUp} />
          </Row>
        )}
      </dl>
      {children && <div className="mt-4 flex flex-wrap gap-2">{children}</div>}
    </article>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right wrap-anywhere">{children}</dd>
    </div>
  );
}
