"use client";

import {
  type ComponentProps,
  useActionState,
  useId,
  useLayoutEffect,
  useState,
} from "react";
import { addContactAction, type ContactFormState } from "@/app/actions";
import { useNotices } from "@/app/notice-provider";
import { TextField } from "@/components/text-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { quickDates, todayInParis } from "@/services/follow-ups";

const initialState: ContactFormState = {
  attempt: 0,
  values: { name: "", company: "", email: "", phone: "", followUp: "" },
};

/** Bouton qui ouvre la saisie d'un contact. */
export function NewContactButton(props: ComponentProps<typeof Button>) {
  const { notify } = useNotices();
  const [open, setOpen] = useState(false);

  // Next.js garde l'écran quitté, caché : la fenêtre doit se refermer avec lui.
  useLayoutEffect(() => () => setOpen(false), []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button {...props} />} />
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogTitle className="text-xl font-bold">Nouveau contact</DialogTitle>
        <NewContactForm
          onAdded={(name) => {
            setOpen(false);
            notify({ text: `${name} : contact ajouté` });
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function NewContactForm({ onAdded }: { onAdded: (name: string) => void }) {
  const id = useId();
  const [followUp, setFollowUp] = useState("");
  const [{ attempt, values, errors }, action, pending] = useActionState(
    async (previous: ContactFormState, formData: FormData) => {
      const state = await addContactAction(previous, formData);
      if (!state.errors) onAdded(String(formData.get("name")).trim());
      return state;
    },
    initialState,
  );

  // Le premier champ refusé, ou le nom à l'ouverture.
  const focused = errors
    ? (["name", "company", "email", "phone"] as const).find((f) => errors[f])
    : "name";

  return (
    <form key={attempt} action={action} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id={`${id}-name`}
          name="name"
          label="Nom"
          defaultValue={values.name}
          error={errors?.name}
          autoFocus={focused === "name"}
          aria-required
        />
        <TextField
          id={`${id}-company`}
          name="company"
          label="Entreprise (facultatif)"
          defaultValue={values.company}
          error={errors?.company}
          autoFocus={focused === "company"}
        />
        <TextField
          id={`${id}-email`}
          name="email"
          label="Email (facultatif)"
          inputMode="email"
          defaultValue={values.email}
          error={errors?.email}
          autoFocus={focused === "email"}
        />
        <TextField
          id={`${id}-phone`}
          name="phone"
          label="Téléphone (facultatif)"
          type="tel"
          className="tabular-nums"
          defaultValue={values.phone}
          error={errors?.phone}
          autoFocus={focused === "phone"}
        />
      </div>
      <TextField
        id={`${id}-follow-up`}
        name="followUp"
        label="Première relance (facultatif)"
        type="date"
        className="tabular-nums sm:w-1/2"
        value={followUp}
        onChange={(event) => setFollowUp(event.target.value)}
        error={errors?.followUp}
      />
      <div className="flex flex-wrap gap-2">
        {quickDates(todayInParis()).map(({ label, date }) => (
          <Button
            key={label}
            variant={followUp === date ? "default" : "secondary"}
            aria-pressed={followUp === date}
            onClick={() => setFollowUp(followUp === date ? "" : date)}
          >
            {label}
          </Button>
        ))}
      </div>
      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>Annuler</DialogClose>
        <Button type="submit" disabled={pending}>
          Ajouter
        </Button>
      </DialogFooter>
    </form>
  );
}
