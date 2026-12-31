"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "cn";
import { updateContactAction, type EditContactState } from "@/app/actions";
import { TextField } from "@/components/text-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { STAGES } from "@/services/stages";

const stageItems = STAGES.map(({ key, label }) => ({ value: key, label }));

type EditContactFormProps = {
  id: number;
  version: number;
  initialValues: EditContactState["values"];
};

// Next.js garde l'état des pages quittées : la clé donne un formulaire neuf à
// chaque ouverture, sinon la fiche montrerait des valeurs périmées.
export function EditContactForm(props: EditContactFormProps) {
  const { bfcacheId } = useRouter();
  return <EditForm key={bfcacheId} {...props} />;
}

function EditForm({ id, version, initialValues }: EditContactFormProps) {
  // Uniques dans la page, où les fiches quittées restent présentes mais cachées.
  const fieldId = (name: string) => `contact-${id}-${name}`;
  const [{ attempt, values, errors }, action, pending] = useActionState(
    updateContactAction.bind(null, id),
    { attempt: 0, version, values: initialValues },
  );

  return (
    <form key={attempt} action={action} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id={fieldId("name")}
          name="name"
          label="Nom"
          defaultValue={values.name}
          error={errors?.name}
          autoFocus={Boolean(errors?.name)}
          aria-required
        />
        <TextField
          id={fieldId("company")}
          name="company"
          label="Entreprise (facultatif)"
          defaultValue={values.company}
        />
        <TextField
          id={fieldId("email")}
          name="email"
          label="Email (facultatif)"
          inputMode="email"
          defaultValue={values.email}
          error={errors?.email}
          autoFocus={Boolean(errors?.email && !errors.name)}
        />
        <TextField
          id={fieldId("phone")}
          name="phone"
          label="Téléphone (facultatif)"
          type="tel"
          className="tabular-nums"
          defaultValue={values.phone}
        />
        {values.stage !== undefined && (
          <div className="flex flex-col gap-2">
            <Label htmlFor={fieldId("stage")}>Étape</Label>
            <Select
              name="stage"
              // Vide si l'étape en base est inconnue : il faut en choisir une.
              defaultValue={values.stage || null}
              items={stageItems}
            >
              <SelectTrigger
                id={fieldId("stage")}
                className="w-full"
                aria-invalid={errors?.stage ? true : undefined}
                aria-describedby={
                  errors?.stage ? fieldId("stage-error") : undefined
                }
              >
                <SelectValue placeholder="Choisir une étape" />
              </SelectTrigger>
              <SelectContent>
                {stageItems.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors?.stage && (
              <p
                id={fieldId("stage-error")}
                className="text-sm text-destructive"
              >
                {errors.stage}
              </p>
            )}
          </div>
        )}
        {values.followUp !== undefined && (
          <TextField
            id={fieldId("follow-up")}
            name="followUp"
            label="Relance (facultatif)"
            type="date"
            className="tabular-nums"
            defaultValue={values.followUp}
            error={errors?.followUp}
            autoFocus={Boolean(
              errors?.followUp && !errors.name && !errors.email,
            )}
          />
        )}
      </div>
      {values.followUp === undefined && (
        <p className="text-sm text-muted-foreground">
          Un contact signé ou perdu n&apos;a pas de relance.
        </p>
      )}
      {errors?.form && (
        <p role="alert" className="text-sm text-destructive">
          {errors.form}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          Enregistrer
        </Button>
        <Link
          href="/contacts"
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          Annuler
        </Link>
      </div>
    </form>
  );
}
