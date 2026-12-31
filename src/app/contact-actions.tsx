import Link from "next/link";
import { cn } from "cn";
import { Button, buttonVariants } from "@/components/ui/button";
import type { StageKey } from "@/services/stages";
import {
  advanceContactAction,
  loseContactAction,
  reopenContactAction,
} from "./actions";

export function AdvanceButton({ id, stage }: { id: number; stage: StageKey }) {
  return (
    <form action={advanceContactAction.bind(null, id, stage)}>
      <Button type="submit">Étape suivante</Button>
    </form>
  );
}

export function LoseButton({ id }: { id: number }) {
  return (
    <form action={loseContactAction.bind(null, id)}>
      <Button type="submit" variant="outline">
        Marquer perdu
      </Button>
    </form>
  );
}

export function ReopenButton({ id }: { id: number }) {
  return (
    <form action={reopenContactAction.bind(null, id)}>
      <Button type="submit">Rouvrir</Button>
    </form>
  );
}

export function OpenContactLink({ id }: { id: number }) {
  return (
    <Link
      href={`/contacts/${id}`}
      className={cn(buttonVariants({ variant: "outline" }))}
    >
      Ouvrir la fiche
    </Link>
  );
}
