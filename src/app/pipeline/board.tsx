"use client";

import {
  type KeyboardEvent,
  type ReactNode,
  startTransition,
  useEffect,
  useOptimistic,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { ArrowRight, RotateCcw } from "lucide-react";
import { moveContactAction, undoMoveAction } from "@/app/actions";
import { Notice } from "@/components/notice";
import { PipelineCard } from "@/components/pipeline-card";
import { StageDot } from "@/components/stage-dot";
import { Button } from "@/components/ui/button";
import type { Contact, MoveUndo } from "@/services/contacts";
import { describeFollowUp } from "@/services/follow-ups";
import {
  arrangePipeline,
  canMove,
  isPlace,
  moved,
  neighbour,
  type Place,
} from "@/services/pipeline";
import { isOpen, STAGES } from "@/services/stages";
import { useCardDrag } from "./use-card-drag";

const NOTICE_MS = 10_000;
const LOST_GRID =
  "grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))]";

type Message = { text: string; undo?: { id: number; state: MoveUndo } };

const linkId = (id: number) => `pipeline-contact-${id}`;
const placeLabel = (place: Place) =>
  STAGES.find(({ key }) => key === place)?.label ?? "Perdu";

type BoardProps = {
  contacts: Contact[];
  /** Date de Paris, lue sur le serveur. */
  today: string;
};

export function Board({ contacts, today }: BoardProps) {
  // La carte change de colonne tout de suite, sans attendre le serveur.
  const [shown, showMove] = useOptimistic(
    contacts,
    (current, { id, to }: { id: number; to: Place }) =>
      current.map((contact) =>
        contact.id === id ? moved(contact, to) : contact,
      ),
  );
  const [message, setMessage] = useState<Message | null>(null);
  const lastMoved = useRef<number | null>(null);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [message]);

  // En changeant de colonne, la carte est recréée et perd le focus.
  useEffect(() => {
    if (lastMoved.current === null) return;
    if (document.activeElement !== document.body) return;
    document
      .getElementById(linkId(lastMoved.current))
      ?.focus({ preventScroll: true });
  }, [shown]);

  function move(contact: Contact, to: Place) {
    if (!canMove(contact, to)) return;
    lastMoved.current = contact.id;
    startTransition(async () => {
      showMove({ id: contact.id, to });
      const result = await moveContactAction(contact.id, contact.version, to);
      setMessage(
        result.ok
          ? {
              text: `${contact.name} : ${placeLabel(to)}`,
              undo: { id: contact.id, state: result.undo },
            }
          : { text: result.error },
      );
    });
  }

  function undo({ id, state }: NonNullable<Message["undo"]>) {
    setMessage(null);
    startTransition(async () => {
      const result = await undoMoveAction(id, state);
      if (!result.ok) setMessage({ text: result.error });
    });
  }

  const find = (id: number) => shown.find((contact) => contact.id === id);
  const { drag, onPointerDown } = useCardDrag({
    accepts(id, target) {
      const contact = find(id);
      return Boolean(contact && isPlace(target) && canMove(contact, target));
    },
    onDrop(id, target) {
      const contact = find(id);
      if (contact && isPlace(target)) move(contact, target);
    },
  });
  const dragged = drag && find(drag.id);

  function onKeyDown(event: KeyboardEvent, contact: Contact) {
    if (!event.altKey) return;
    const targets: Record<string, Place | null> = {
      ArrowLeft: neighbour(contact, -1),
      ArrowRight: neighbour(contact, 1),
      ArrowDown: contact.lost ? null : "lost",
      ArrowUp: contact.lost ? contact.stage : null,
    };
    if (!(event.key in targets)) return;
    // Sinon, Alt + flèche gauche revient à la page précédente.
    event.preventDefault();
    const to = targets[event.key];
    if (!to || !canMove(contact, to)) return;
    move(contact, to);
  }

  function renderAction(contact: Contact): ReactNode {
    const { lost, stage } = contact;
    if (lost && stage) {
      return (
        <Button variant="outline" onClick={() => move(contact, stage)}>
          <RotateCcw />
          Rouvrir
        </Button>
      );
    }
    const next = isOpen(contact) ? neighbour(contact, 1) : null;
    if (!next) return null;
    return (
      <Button
        variant="ghost"
        size="icon"
        className="-m-1.5"
        aria-label="Étape suivante"
        title={`Passer à ${placeLabel(next)}`}
        onClick={() => move(contact, next)}
      >
        <ArrowRight />
      </Button>
    );
  }

  function renderCard(contact: Contact) {
    return (
      <li
        key={contact.id}
        onPointerDown={(event) => onPointerDown(event, contact.id)}
        onKeyDown={(event) => onKeyDown(event, contact)}
        onDragStart={(event) => event.preventDefault()}
        className={`cursor-grab select-none [-webkit-touch-callout:none] ${drag?.id === contact.id ? "opacity-35" : ""}`}
      >
        <PipelineCard
          name={
            <Link
              id={linkId(contact.id)}
              href={`/contacts/${contact.id}`}
              draggable={false}
              className="cursor-[inherit]"
            >
              {contact.name}
            </Link>
          }
          company={contact.company ?? undefined}
          followUp={
            contact.followUp
              ? describeFollowUp(contact.followUp, today)
              : undefined
          }
        >
          {renderAction(contact)}
        </PipelineCard>
      </li>
    );
  }

  const { columns, lost, unknown } = arrangePipeline(shown);

  return (
    <div className="flex flex-col gap-6">
      <div
        data-board
        className="relative -mx-4 grid grid-cols-[repeat(5,78vw)] gap-3 overflow-x-auto px-4 pb-2 sm:grid-cols-[repeat(5,17rem)] md:-m-1 md:grid-cols-[repeat(5,minmax(12.5rem,1fr))] md:p-1"
      >
        {columns.map(({ key, label, contacts }, index) => (
          <Section
            key={key}
            place={key}
            label={label}
            position={index + 1}
            count={contacts.length}
            over={drag?.target === key}
            className="min-h-64"
          >
            {contacts.length > 0 ? (
              <ul className="flex flex-col gap-2.5">
                {contacts.map(renderCard)}
              </ul>
            ) : (
              <p className="px-1 text-sm text-muted-foreground">
                Dépose un contact ici.
              </p>
            )}
          </Section>
        ))}
      </div>
      {unknown.length > 0 && (
        <Section place="unknown" label="Étape inconnue" count={unknown.length}>
          <ul className={LOST_GRID}>{unknown.map(renderCard)}</ul>
        </Section>
      )}
      {lost.length > 0 && (
        <Section
          place="lost"
          label="Perdu"
          count={lost.length}
          over={drag?.target === "lost"}
        >
          <ul className={LOST_GRID}>{lost.map(renderCard)}</ul>
        </Section>
      )}

      {dragged && canMove(dragged, "lost") && (
        <div
          data-drop="lost"
          className={`fixed bottom-24 left-1/2 z-40 w-max -translate-x-1/2 rounded-xl border-2 border-dashed border-destructive px-8 py-4 font-semibold shadow-lg md:bottom-6 ${drag.target === "lost" ? "bg-destructive text-card" : "bg-card text-destructive"}`}
        >
          Déposer ici : perdu
        </div>
      )}
      <Notice
        className="pointer-events-none fixed inset-x-3 bottom-24 z-30 *:pointer-events-auto md:bottom-6"
        action={
          message?.undo && (
            <Button
              variant="secondary"
              onClick={() => message.undo && undo(message.undo)}
            >
              Annuler
            </Button>
          )
        }
      >
        {!drag && message?.text}
      </Notice>
    </div>
  );
}

function countLabel(count: number): string {
  if (count === 0) return "Aucun contact";
  return count === 1 ? "1 contact" : `${count} contacts`;
}

type SectionProps = {
  /** Cible du dépôt, sauf pour les étapes inconnues. */
  place: Place | "unknown";
  label: string;
  position?: number;
  count: number;
  over?: boolean;
  className?: string;
  children: ReactNode;
};

function Section({
  place,
  label,
  position = 0,
  count,
  over = false,
  className = "",
  children,
}: SectionProps) {
  const titleId = `stage-${place}`;

  return (
    <section
      aria-labelledby={titleId}
      data-drop={place === "unknown" ? undefined : place}
      className={`flex min-w-0 flex-col gap-3 rounded-2xl p-2.5 transition-colors ${over ? "bg-accent ring-2 ring-primary" : "bg-muted"} ${className}`}
    >
      <div className="flex items-center gap-2 px-1">
        <StageDot position={position} />
        <h2 id={titleId} className="font-semibold">
          {label}
        </h2>
        <p className="ml-auto font-medium text-muted-foreground">
          <span aria-hidden>{count}</span>
          <span className="sr-only">{countLabel(count)}</span>
        </p>
      </div>
      {children}
    </section>
  );
}
