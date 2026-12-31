import { cn } from "cn";

// Classes écrites en entier : Tailwind ne détecte pas les noms construits.
const tones = [
  "bg-stage-1",
  "bg-stage-2",
  "bg-stage-3",
  "bg-stage-4",
  "bg-stage-5",
];

/** Couleur d'une étape selon sa position, à partir de 1. Gris si elle est inconnue ou perdue. */
export function stageTone(position: number, lost = false): string {
  return (!lost && tones[position - 1]) || "bg-muted-foreground";
}

type StageDotProps = { position: number; lost?: boolean; className?: string };

export function StageDot({ position, lost, className }: StageDotProps) {
  return (
    <span
      aria-hidden
      className={cn(
        "size-2.5 shrink-0 rounded-full",
        stageTone(position, lost),
        className,
      )}
    />
  );
}
