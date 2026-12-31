import type { ReactNode } from "react";

type ContactCardProps = {
  name: string;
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
    <article className="rounded-lg border bg-card px-3.5 py-3 text-sm text-card-foreground">
      <div className="flex items-baseline justify-between gap-3">
        <h4 className="min-w-0 text-base font-semibold wrap-anywhere">{name}</h4>
        {stage && (
          <p
            className={`shrink-0 font-medium ${stage.lost ? "text-muted-foreground" : ""}`}
          >
            {stage.label}
          </p>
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
          className="my-2.5 flex gap-0.75"
        >
          {Array.from({ length: stage.total }, (_, index) => (
            <span
              key={index}
              className={`h-1 flex-1 ${index >= stage.position ? "bg-secondary" : stage.lost ? "bg-muted-foreground" : "bg-primary"}`}
            />
          ))}
        </div>
      )}
      <dl className="flex flex-col gap-1 not-empty:mt-2.5">
        {email && <Row label="Email">{email}</Row>}
        {phone && (
          <Row label="Téléphone">
            <span className="font-mono">{phone}</span>
          </Row>
        )}
        {followUp && (
          <Row label="Relance">
            <span
              className={`font-mono ${followUp.due ? "font-semibold text-due" : ""}`}
            >
              {followUp.label}
            </span>
          </Row>
        )}
      </dl>
      {children && <div className="mt-3 flex flex-wrap gap-2">{children}</div>}
    </article>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right wrap-anywhere">{children}</dd>
    </div>
  );
}
