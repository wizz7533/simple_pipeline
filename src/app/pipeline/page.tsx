import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { MainNav } from "@/components/main-nav";
import { getContacts } from "@/services/contacts";
import { todayInParis } from "@/services/follow-ups";
import { Board } from "./board";

export const metadata: Metadata = {
  title: "Pipeline · simple_pipeline",
};

export default function PipelinePage() {
  return (
    <>
      <MainNav current="/pipeline" />
      <main className="flex min-w-0 flex-1 flex-col gap-6 px-4 py-8 md:px-7">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold tracking-tight">Pipeline</h1>
          <p className="text-muted-foreground">
            <span className="pointer-coarse:hidden">
              Glisse une carte vers son étape. Au clavier : Alt + flèches.
            </span>
            <span className="hidden pointer-coarse:inline">
              Appuie longuement sur une carte pour la glisser, ou touche la
              flèche.
            </span>
          </p>
        </div>
        <Suspense fallback={<p>Chargement…</p>}>
          <PipelineBoard />
        </Suspense>
      </main>
    </>
  );
}

async function PipelineBoard() {
  // Sans cela, les colonnes seraient figées au moment du build.
  await connection();
  return <Board contacts={await getContacts()} today={todayInParis()} />;
}
