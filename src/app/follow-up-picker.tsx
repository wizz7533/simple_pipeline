"use client";

import { useId, useState } from "react";
import { TextField } from "@/components/text-field";
import { Button } from "@/components/ui/button";
import type { QuickDate } from "@/services/follow-ups";

type FollowUpPickerProps = {
  dates: QuickDate[];
  error?: string;
  autoFocus?: boolean;
  /** Date AAAA-MM-JJ. */
  onChoose: (date: string) => void;
};

/** Dates rapides, ou une autre date à valider. */
export function FollowUpPicker({
  dates,
  error,
  autoFocus = false,
  onChoose,
}: FollowUpPickerProps) {
  const id = useId();
  // Rendue au champ après un refus : React vide le formulaire à chaque envoi.
  const [other, setOther] = useState("");

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {dates.map(({ label, date }, index) => (
          <Button
            key={label}
            variant="secondary"
            autoFocus={autoFocus && index === 0}
            onClick={() => onChoose(date)}
          >
            {label}
          </Button>
        ))}
      </div>
      <form
        className="flex items-start gap-2"
        action={(formData) => {
          const date = formData.get("date");
          if (typeof date !== "string" || !date) return;
          setOther(date);
          onChoose(date);
        }}
      >
        <TextField
          id={id}
          name="date"
          label="Autre date"
          type="date"
          required
          className="tabular-nums"
          defaultValue={other}
          error={error}
        />
        {/* À la hauteur du champ, sous son libellé. */}
        <Button type="submit" variant="outline" className="mt-5.5">
          Valider
        </Button>
      </form>
    </>
  );
}
