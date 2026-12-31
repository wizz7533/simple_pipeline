"use client";

import { ErrorMessage } from "./error-message";

// Next.js écrit déjà l'erreur dans les journaux du serveur.
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-6 py-8">
      <h1 className="text-3xl font-bold tracking-tight">Une erreur est survenue</h1>
      <ErrorMessage retry={retry} />
    </main>
  );
}
