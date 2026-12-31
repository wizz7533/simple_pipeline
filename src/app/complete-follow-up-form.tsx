"use client";

import { useActionState } from "react";
import { TextField } from "@/components/text-field";
import { Button } from "@/components/ui/button";
import { completeFollowUpAction, type CompleteFollowUpState } from "./actions";

const initialState: CompleteFollowUpState = { attempt: 0, next: "" };

type CompleteFollowUpFormProps = {
  id: number;
  name: string;
  /** Relance affichée, au format AAAA-MM-JJ. */
  followUp: string;
};

export function CompleteFollowUpForm({
  id,
  name,
  followUp,
}: CompleteFollowUpFormProps) {
  const [{ attempt, next, errors }, action, pending] = useActionState(
    completeFollowUpAction.bind(null, id, followUp),
    initialState,
  );

  return (
    <form
      key={attempt}
      action={action}
      aria-label={`Relance de ${name}`}
      className="flex w-full flex-col items-start gap-2 sm:flex-row"
    >
      <TextField
        id={`next-follow-up-${id}`}
        name="next"
        label="Prochaine relance (facultatif)"
        type="date"
        className="tabular-nums"
        defaultValue={next}
        error={errors?.next}
        autoFocus={Boolean(errors?.next)}
      />
      {/* À côté du champ, on descend de la hauteur du libellé. */}
      <Button type="submit" disabled={pending} className="sm:mt-5.5">
        Relance faite
      </Button>
    </form>
  );
}
