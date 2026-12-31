// Sans accès à la base : ce fichier est aussi importé par des composants client.
import type { Contact } from "@/services/contacts";
import { isOpen, isStageKey, type StageKey, STAGES } from "@/services/stages";

/** Là où un contact peut être déplacé : une étape, ou les perdus. */
export type Place = StageKey | "lost";

export type Pipeline = {
  /** Une par étape, dans l'ordre, même vide. */
  columns: { key: StageKey; label: string; contacts: Contact[] }[];
  lost: Contact[];
  /** Étape en base absente de `STAGES` : à corriger dans la fiche. */
  unknown: Contact[];
};

export function isPlace(value: string): value is Place {
  return value === "lost" || isStageKey(value);
}

/** Relance la plus ancienne en premier, sans relance à la fin, puis du plus récent au plus ancien. */
function byUrgency(a: Contact, b: Contact): number {
  if (a.followUp !== b.followUp) {
    if (!a.followUp) return 1;
    if (!b.followUp) return -1;
    return a.followUp < b.followUp ? -1 : 1;
  }
  return b.id - a.id;
}

export function arrangePipeline(contacts: Contact[]): Pipeline {
  const sorted = contacts.toSorted(byUrgency);
  const active = sorted.filter(({ lost }) => !lost);
  return {
    columns: STAGES.map(({ key, label }) => ({
      key,
      label,
      contacts: active.filter(({ stage }) => stage === key),
    })),
    lost: sorted.filter(({ lost }) => lost),
    unknown: active.filter(({ stage }) => stage === null),
  };
}

/** Un contact signé ne peut pas être perdu. */
export function canMove(contact: Contact, to: Place): boolean {
  if (to === "lost") return isOpen(contact);
  return contact.lost || contact.stage !== to;
}

/** Le contact tel qu'il sera après son déplacement. */
export function moved(contact: Contact, to: Place): Contact {
  const next: Contact =
    to === "lost"
      ? { ...contact, lost: true }
      : { ...contact, stage: to, lost: false };
  return {
    ...next,
    followUp: isOpen(next) ? contact.followUp : null,
    version: contact.version + 1,
  };
}

/** Voisine dans l'ordre des étapes, ou `null` au bout. */
export function neighbour(contact: Contact, step: 1 | -1): StageKey | null {
  const index = STAGES.findIndex(({ key }) => key === contact.stage);
  if (contact.lost || index < 0) return null;
  return STAGES[index + step]?.key ?? null;
}
