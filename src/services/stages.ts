// Sans accès à la base : ce fichier est aussi importé par des composants client.
export const STAGES = [
  { key: "to_contact", label: "À contacter" },
  { key: "contacted", label: "Contacté" },
  { key: "meeting", label: "Rendez-vous" },
  { key: "proposal", label: "Proposition" },
  { key: "signed", label: "Signé" },
] as const;

export type StageKey = (typeof STAGES)[number]["key"];

/**
 * « Perdu » n'est pas une étape : le contact garde la sienne, pour y revenir.
 * `stage` est `null` si l'étape lue en base n'existe pas dans `STAGES`.
 */
export type Progress = { stage: StageKey | null; lost: boolean };

export function isStageKey(value: string): value is StageKey {
  return STAGES.some(({ key }) => key === value);
}

/** Une étape ouverte peut avancer ou être perdue. */
export function isOpen({ stage, lost }: Progress): boolean {
  return !lost && stage !== "signed";
}

export function nextStage(stage: StageKey): StageKey | null {
  const index = STAGES.findIndex(({ key }) => key === stage);
  return STAGES[index + 1]?.key ?? null;
}

export function describeStage({ stage, lost }: Progress) {
  const index = STAGES.findIndex(({ key }) => key === stage);
  return {
    label: lost ? "Perdu" : (STAGES[index]?.label ?? "Étape inconnue"),
    /** 0 pour une étape inconnue. */
    position: index + 1,
    total: STAGES.length,
    lost,
  };
}
