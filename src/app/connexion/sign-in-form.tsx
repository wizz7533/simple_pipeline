"use client";

import { useActionState, useId } from "react";
import { TextField } from "@/components/text-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signInAction } from "./actions";

/** `retour` est la page demandée avant la connexion. */
export function SignInForm({ retour }: { retour: string }) {
  const id = useId();
  const [{ attempt, error }, action, pending] = useActionState(signInAction, {
    attempt: 0,
  });

  return (
    <form action={action} className="flex flex-col gap-4">
      <Input type="hidden" name="retour" value={retour} />
      {/* Pour les gestionnaires de mots de passe, qui cherchent un identifiant. */}
      <Input
        type="text"
        name="username"
        autoComplete="username"
        value="simple_pipeline"
        readOnly
        hidden
      />
      <TextField
        key={attempt}
        id={`${id}-password`}
        name="password"
        label="Mot de passe"
        type="password"
        autoComplete="current-password"
        error={error}
        autoFocus
        required
      />
      <Button type="submit" disabled={pending}>
        Se connecter
      </Button>
    </form>
  );
}
