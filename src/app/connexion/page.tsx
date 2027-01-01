import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = {
  title: "Connexion · simple_pipeline",
};

export default function SignInPage({ searchParams }: PageProps<"/connexion">) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-6 py-8">
      <h1 className="text-3xl font-bold tracking-tight">Connexion</h1>
      <Suspense fallback={<p>Chargement…</p>}>
        <SignIn searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function SignIn({
  searchParams,
}: Pick<PageProps<"/connexion">, "searchParams">) {
  const { retour } = await searchParams;
  return <SignInForm retour={typeof retour === "string" ? retour : ""} />;
}
