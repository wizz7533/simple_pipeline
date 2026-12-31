"use client";

import Link from "next/link";
import { cn } from "cn";
import { NewContactButton } from "@/app/new-contact-button";
import { usePanel } from "@/app/panel-sheet";
import { buttonVariants } from "@/components/ui/button";
import { SheetTitle } from "@/components/ui/sheet";

const TITLE = "Ce contact n'existe pas";

export function MissingContact() {
  // Dans un panneau, le fermer suffit pour revenir à la liste.
  if (usePanel()) {
    return (
      <>
        <SheetTitle className="pr-10 text-2xl font-bold">{TITLE}</SheetTitle>
        <p className="text-muted-foreground">Il a peut-être été supprimé.</p>
      </>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold tracking-tight">{TITLE}</h1>
      <p className="text-muted-foreground">
        Il a peut-être été supprimé. Tu peux le créer ou revenir à
        l&apos;accueil.
      </p>
      <div className="flex flex-wrap gap-2">
        <NewContactButton>Créer le contact</NewContactButton>
        <Link href="/" className={cn(buttonVariants({ variant: "outline" }))}>
          Revenir à l&apos;accueil
        </Link>
      </div>
    </div>
  );
}
