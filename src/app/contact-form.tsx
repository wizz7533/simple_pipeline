"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addContactAction, type ContactFormState } from "./actions";

const initialState: ContactFormState = {
  attempt: 0,
  values: { name: "", company: "" },
};

export function ContactForm() {
  const [{ attempt, values, errors }, action, pending] = useActionState(
    addContactAction,
    initialState,
  );

  return (
    <form key={attempt} action={action} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="name">Nom</Label>
          <Input
            id="name"
            name="name"
            defaultValue={values.name}
            autoComplete="off"
            // Après un envoi, on corrige le nom ou on saisit le contact suivant.
            autoFocus={attempt > 0}
            aria-required
            aria-invalid={errors ? true : undefined}
            aria-describedby={errors ? "name-error" : undefined}
          />
          {errors && (
            <p id="name-error" className="text-sm text-destructive">
              {errors.name}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="company">Entreprise (facultatif)</Label>
          <Input
            id="company"
            name="company"
            defaultValue={values.company}
            autoComplete="off"
          />
        </div>
      </div>
      <Button type="submit" disabled={pending} className="self-start">
        Ajouter le contact
      </Button>
    </form>
  );
}
