"use client";

import { Button } from "@/components/ui/button";

// Next.js écrit déjà l'erreur dans les journaux du serveur.
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-6 py-8">
      <h1 className="text-3xl font-bold tracking-tight">Une erreur est survenue</h1>
      <p role="alert" className="text-muted-foreground">
        La page n&apos;a pas pu s&apos;afficher ou ton dernier changement
        n&apos;a pas été enregistré. Réessaie dans un instant.
      </p>
      <Button onClick={() => retry()} className="self-start">
        Réessayer
      </Button>
    </main>
  );
}
