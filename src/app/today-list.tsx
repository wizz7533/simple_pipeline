"use client";

import {
  type ReactNode,
  startTransition,
  useOptimistic,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { cn } from "cn";
import { Check, Mail, Phone } from "lucide-react";
import { completeFollowUpAction } from "@/app/actions";
import { type Message, UndoNotice } from "@/app/undo-notice";
import { ContactCard } from "@/components/contact-card";
import { TextField } from "@/components/text-field";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Contact } from "@/services/contacts";
import { describeFollowUp, type QuickDate } from "@/services/follow-ups";
import { describeStage } from "@/services/stages";

type TodayListProps = {
  late: Contact[];
  due: Contact[];
  /** Date de Paris, lue sur le serveur. */
  today: string;
  /** La première est demain. */
  dates: QuickDate[];
  /** Affiché quand personne n'est à relancer. */
  empty: ReactNode;
};

export function TodayList({ late, due, today, dates, empty }: TodayListProps) {
  // Le contact quitte la liste tout de suite, sans attendre le serveur.
  const [doneIds, hide] = useOptimistic<number[], number>([], (ids, id) => [
    ...ids,
    id,
  ]);
  const [asking, setAsking] = useState<number | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  function complete(contact: Contact, next: string) {
    // La carte disparaît : le focus revient au titre, qui annonce le reste.
    titleRef.current?.focus({ preventScroll: true });
    startTransition(async () => {
      hide(contact.id);
      const result = await completeFollowUpAction(
        contact.id,
        contact.version,
        next,
      );
      if (!result.ok) return setMessage({ text: result.error });
      setAsking(null);
      setMessage({
        text: next
          ? `${contact.name} : relance le ${describeFollowUp(next, today).label}`
          : `${contact.name} : plus de relance`,
        undo: { id: contact.id, state: result.undo },
      });
    });
  }

  const groups = [
    { id: "late", title: "En retard", contacts: late },
    { id: "due", title: "Aujourd'hui", contacts: due },
  ].map((group) => ({
    ...group,
    contacts: group.contacts.filter(({ id }) => !doneIds.includes(id)),
  }));
  const count = groups.reduce((sum, { contacts }) => sum + contacts.length, 0);

  return (
    <section
      aria-label="À relancer aujourd'hui"
      className="flex min-w-0 flex-col gap-6"
    >
      <h1
        ref={titleRef}
        tabIndex={-1}
        className="text-3xl font-bold tracking-tight outline-none"
      >
        {count === 0
          ? "Tu es à jour"
          : `${count} personne${count > 1 ? "s" : ""} à relancer`}
      </h1>
      {count === 0 && empty}
      {groups.map(
        ({ id, title, contacts }) =>
          contacts.length > 0 && (
            <section
              key={id}
              aria-labelledby={`${id}-title`}
              className="flex flex-col gap-3"
            >
              <h2 id={`${id}-title`} className="text-lg font-semibold">
                {title}
              </h2>
              <ul className="flex flex-col gap-3">
                {contacts.map((contact) => (
                  <li key={contact.id}>
                    <ContactCard
                      name={
                        <Link
                          href={`/contacts/${contact.id}`}
                          className="underline-offset-4 hover:underline"
                        >
                          {contact.name}
                        </Link>
                      }
                      company={contact.company ?? undefined}
                      stage={describeStage(contact)}
                      followUp={
                        contact.followUp
                          ? describeFollowUp(contact.followUp, today)
                          : undefined
                      }
                    >
                      {asking === contact.id ? (
                        <NextFollowUp
                          contact={contact}
                          dates={dates}
                          onChoose={(next) => complete(contact, next)}
                          onClose={() => setAsking(null)}
                        />
                      ) : (
                        <>
                          <Button onClick={() => setAsking(contact.id)}>
                            <Check />
                            C&apos;est fait
                          </Button>
                          <Button
                            variant="outline"
                            onClick={() => complete(contact, dates[0].date)}
                          >
                            Reporter à demain
                          </Button>
                          <ReachLinks contact={contact} />
                        </>
                      )}
                    </ContactCard>
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
      <UndoNotice message={message} onChange={setMessage} />
    </section>
  );
}

function ReachLinks({ contact: { name, phone, email } }: { contact: Contact }) {
  const links = [
    phone && {
      label: `Appeler ${name}`,
      title: phone,
      href: `tel:${phone.replace(/[^+\d]/g, "")}`,
      Icon: Phone,
    },
    email && {
      label: `Écrire à ${name}`,
      title: email,
      href: `mailto:${email}`,
      Icon: Mail,
    },
  ].filter((link) => link !== null && link !== "");

  return (
    <div className="flex gap-2 sm:ml-auto">
      {links.map(({ label, title, href, Icon }) => (
        <a
          key={href}
          href={href}
          aria-label={label}
          title={title}
          className={cn(buttonVariants({ variant: "outline", size: "icon" }))}
        >
          <Icon />
        </a>
      ))}
    </div>
  );
}

type NextFollowUpProps = {
  contact: Contact;
  dates: QuickDate[];
  /** Date AAAA-MM-JJ, vide pour ne plus relancer. */
  onChoose: (next: string) => void;
  onClose: () => void;
};

function NextFollowUp({ contact, dates, onChoose, onClose }: NextFollowUpProps) {
  return (
    <div
      role="group"
      aria-label={`Prochaine relance de ${contact.name}`}
      className="flex w-full flex-col gap-3 border-t pt-4"
    >
      <p className="text-base font-semibold wrap-anywhere">
        Quand relancer {contact.name} ?
      </p>
      <div className="flex flex-wrap gap-2">
        {dates.map(({ label, date }, index) => (
          <Button
            key={label}
            variant="secondary"
            autoFocus={index === 0}
            onClick={() => onChoose(date)}
          >
            {label}
          </Button>
        ))}
      </div>
      <form
        className="flex items-end gap-2"
        action={(formData) => {
          const next = formData.get("next");
          if (typeof next === "string" && next) onChoose(next);
        }}
      >
        <TextField
          id={`next-follow-up-${contact.id}`}
          name="next"
          label="Autre date"
          type="date"
          required
          className="tabular-nums"
        />
        <Button type="submit" variant="outline">
          Valider
        </Button>
      </form>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => onChoose("")}>
          Plus de relance
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Retour
        </Button>
      </div>
    </div>
  );
}
