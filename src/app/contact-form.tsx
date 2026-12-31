"use client";

import { useActionState, useEffect } from "react";
import { TextField } from "@/components/text-field";
import { Button } from "@/components/ui/button";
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

  // « Créer le contact » mène à /contacts#new-name : Next.js fait défiler sans donner le focus.
  useEffect(() => {
    if (window.location.hash === "#new-name") {
      document.getElementById("new-name")?.focus();
    }
  }, []);

  return (
    <form key={attempt} action={action} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id="new-name"
          name="name"
          label="Nom"
          defaultValue={values.name}
          error={errors?.name}
          // Après un envoi, on corrige le nom ou on saisit le contact suivant.
          autoFocus={attempt > 0}
          aria-required
        />
        <TextField
          id="new-company"
          name="company"
          label="Entreprise (facultatif)"
          defaultValue={values.company}
        />
      </div>
      <Button type="submit" disabled={pending} className="self-start">
        Ajouter le contact
      </Button>
    </form>
  );
}
