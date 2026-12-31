import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { buttonVariants } from "@/components/ui/button";
import { getStatus } from "@/services/status";

export default function ExemplePage() {
  return (
    <main className="flex min-w-0 flex-1 flex-col items-center justify-center gap-4">
      <h1 className="text-3xl font-bold tracking-tight">Page d&apos;exemple</h1>
      <Suspense fallback={<p>Chargement…</p>}>
        <DatabaseStatus />
      </Suspense>
      <Link href="/" className={buttonVariants()}>
        Retour à l&apos;accueil
      </Link>
    </main>
  );
}

async function DatabaseStatus() {
  // Sans cela, la valeur serait figée au moment du build.
  await connection();
  const { sqliteVersion } = await getStatus();
  return <p>{`SQLite ${sqliteVersion}`}</p>;
}
