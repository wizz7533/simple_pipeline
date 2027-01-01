"use client";

import {
  type ReactNode,
  startTransition,
  useEffect,
  useId,
  useOptimistic,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  moveContactAction,
  removeContactAction,
  restoreContactAction,
  undoChangeAction,
  updateContactAction,
} from "@/app/actions";
import { FollowUpPicker } from "@/app/follow-up-picker";
import { failureText, useNotices } from "@/app/notice-provider";
import { usePanel } from "@/app/panel-sheet";
import { ReachLinks } from "@/app/reach-links";
import { isSessionExpired } from "@/app/session-expired";
import { FollowUpBadge } from "@/components/follow-up-badge";
import { StageDot } from "@/components/stage-dot";
import { TextField } from "@/components/text-field";
import { Button } from "@/components/ui/button";
import { SheetTitle } from "@/components/ui/sheet";
import type { ChangeResult, Contact, ContactInput } from "@/services/contacts";
import { describeFollowUp, type QuickDate } from "@/services/follow-ups";
import { moved, type Place } from "@/services/pipeline";
import { describeStage, isOpen, STAGES } from "@/services/stages";

type ContactFileProps = {
  contact: Contact;
  /** Date de Paris, lue sur le serveur. */
  today: string;
  dates: QuickDate[];
};

// Next.js garde l'état des écrans quittés : la clé donne une fiche neuve à
// chaque ouverture, sans ancienne saisie ni ancienne erreur.
export function ContactFile(props: ContactFileProps) {
  const { bfcacheId } = useRouter();
  return <File key={`${bfcacheId}-${props.contact.id}`} {...props} />;
}

const FIELDS = [
  { name: "name", label: "Nom" },
  { name: "company", label: "Entreprise" },
  { name: "email", label: "Email", inputMode: "email" },
  { name: "phone", label: "Téléphone", type: "tel", className: "tabular-nums" },
] as const;

function File({ contact, today, dates }: ContactFileProps) {
  const router = useRouter();
  const panel = usePanel();
  const { notify } = useNotices();
  // L'écran change tout de suite, sans attendre le serveur.
  const [shown, show] = useOptimistic(
    contact,
    (current, changes: Partial<Contact>) => ({ ...current, ...changes }),
  );
  const [dateError, setDateError] = useState<string>();

  // Les changements partent l'un après l'autre : chacun attend la version que
  // laisse le précédent.
  const version = useRef(contact.version);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => {
    version.current = Math.max(version.current, contact.version);
  }, [contact.version]);

  /** Enregistre un changement et propose de l'annuler. Renvoie l'erreur, s'il y en a une. */
  function save(
    text: string,
    act: (version: number) => Promise<ChangeResult>,
  ): Promise<string | undefined> {
    const result = queue.current.then(async () => {
      const outcome = await act(version.current).catch((error) => {
        // L'erreur s'affiche sous le champ : le message propose la reconnexion.
        if (isSessionExpired(error)) notify({ text: failureText(error) });
        return { ok: false as const, error: failureText(error) };
      });
      if (!outcome.ok) return outcome.error;
      const { undo } = outcome;
      version.current = undo.version;
      notify({
        text: `${contact.name} : ${text}`,
        undo: () => undoChangeAction(contact.id, undo),
      });
    });
    queue.current = result;
    panel?.track(result.then((error) => error === undefined));
    return result;
  }

  const saveInput = (text: string, input: Partial<ContactInput>) =>
    save(text, async (current) => {
      const result = await updateContactAction(contact.id, current, input);
      if (result.ok) return result;
      // Un seul champ est envoyé à la fois : il n'y a qu'une erreur.
      const [error = ""] = Object.values(result.errors);
      return { ok: false, error };
    });

  function move(to: Place, text: string) {
    startTransition(async () => {
      show(moved(shown, to));
      const error = await save(text, (current) =>
        moveContactAction(contact.id, current, to),
      );
      if (error) notify({ text: error });
    });
  }

  function plan(followUp: string) {
    setDateError(undefined);
    startTransition(async () => {
      // Une date refusée ne doit pas s'afficher un instant.
      if (!followUp || followUp >= today) show({ followUp: followUp || null });
      const text = followUp
        ? `relance le ${describeFollowUp(followUp, today).label}`
        : "plus de relance";
      setDateError(await saveInput(text, { followUp }));
    });
  }

  function remove() {
    startTransition(async () => {
      try {
        const removed = await removeContactAction(contact.id);
        if (panel) panel.close();
        else router.push("/contacts");
        notify({
          text: `${contact.name} : contact supprimé`,
          undo: removed ? () => restoreContactAction(removed) : undefined,
        });
      } catch (error) {
        notify({ text: failureText(error) });
      }
    });
  }

  const { label, position, lost } = describeStage(shown);
  const open = isOpen(shown);
  const stage = shown.stage;

  return (
    <div className="flex flex-col gap-6 text-base">
      <div className="flex flex-col gap-1">
        {panel ? (
          <SheetTitle className="pr-10 text-2xl font-bold tracking-tight wrap-anywhere">
            {contact.name}
          </SheetTitle>
        ) : (
          <h1 className="text-3xl font-bold tracking-tight wrap-anywhere">
            {contact.name}
          </h1>
        )}
        <div className="flex items-center gap-1.5 text-sm font-medium">
          <StageDot position={position} lost={lost} />
          <p>{label}</p>
        </div>
      </div>
      <ReachLinks contact={contact} withLabel />

      <Section title="Étape">
        {(titleId) => (
          <div
            role="group"
            aria-labelledby={titleId}
            className="flex flex-wrap gap-2"
          >
            {STAGES.map(({ key, label: name }) => {
              const current = !shown.lost && stage === key;
              return (
                <Button
                  key={key}
                  variant={current ? "default" : "outline"}
                  aria-pressed={current}
                  onClick={() => !current && move(key, name)}
                >
                  {name}
                </Button>
              );
            })}
          </div>
        )}
      </Section>

      <Section title="Prochaine relance">
        {() =>
          open ? (
            <>
              {shown.followUp ? (
                <div className="flex">
                  <FollowUpBadge {...describeFollowUp(shown.followUp, today)} />
                </div>
              ) : (
                <p className="text-muted-foreground">Aucune relance prévue.</p>
              )}
              <FollowUpPicker
                // Une date enregistrée vide le champ.
                key={contact.followUp}
                dates={dates}
                error={dateError}
                onChoose={plan}
              />
              {shown.followUp && (
                <Button
                  variant="outline"
                  className="self-start"
                  onClick={() => plan("")}
                >
                  Plus de relance
                </Button>
              )}
            </>
          ) : (
            <p className="text-muted-foreground">
              Un contact signé ou perdu n&apos;a pas de relance.
            </p>
          )
        }
      </Section>

      <Section title="Coordonnées">
        {() =>
          FIELDS.map(({ name, ...field }) => (
            <SavedField
              key={name}
              {...field}
              value={contact[name] ?? ""}
              onSave={(value) =>
                saveInput("modification enregistrée", { [name]: value })
              }
            />
          ))
        }
      </Section>

      <div className="flex flex-wrap justify-between gap-2 pb-20">
        {open && (
          <Button variant="outline" onClick={() => move("lost", "Perdu")}>
            Marquer perdu
          </Button>
        )}
        {shown.lost && stage && (
          <Button onClick={() => move(stage, "contact rouvert")}>
            Rouvrir
          </Button>
        )}
        <Button variant="destructive" className="ml-auto" onClick={remove}>
          Supprimer le contact
        </Button>
      </div>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: (titleId: string) => ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="font-semibold">
        {title}
      </h2>
      {children(id)}
    </section>
  );
}

type SavedFieldProps = {
  label: string;
  type?: string;
  inputMode?: "email";
  className?: string;
  /** Valeur enregistrée. */
  value: string;
  /** Renvoie l'erreur, s'il y en a une. */
  onSave: (value: string) => Promise<string | undefined>;
};

/** S'enregistre quand on en sort, ou avec Entrée. */
function SavedField({ value, onSave, ...field }: SavedFieldProps) {
  const id = useId();
  const [draft, setDraft] = useState(value);
  const [saved, setSaved] = useState(value);
  /** Valeur envoyée, tant que le serveur n'a pas répondu. */
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string>();

  if (value !== saved) {
    setSaved(value);
    setSent(null);
    // Ce que l'on tape pendant l'enregistrement n'est pas effacé.
    if (value !== sent || draft === sent) setDraft(value);
  }

  /** `typed` vient du champ : une saisie faite avant que React soit prêt compte aussi. */
  function save(typed: string) {
    const next = typed.trim();
    setDraft(next);
    setError(undefined);
    if (next === (sent ?? value)) return;
    setSent(next);
    startTransition(async () => {
      const refused = await onSave(next);
      if (!refused) return;
      setSent(null);
      setError(refused);
    });
  }

  return (
    <TextField
      {...field}
      id={id}
      value={draft}
      error={error}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={(event) => save(event.currentTarget.value)}
      onKeyDown={(event) =>
        event.key === "Enter" && save(event.currentTarget.value)
      }
    />
  );
}
