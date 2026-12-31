"use client";

import { ErrorMessage } from "@/app/error-message";
import { PanelSheet } from "@/app/panel-sheet";
import { SheetTitle } from "@/components/ui/sheet";

export default function PanelError({ retry }: { retry: () => void }) {
  return (
    <PanelSheet>
      <SheetTitle className="pr-10 text-2xl font-bold">
        Une erreur est survenue
      </SheetTitle>
      <ErrorMessage retry={retry} />
    </PanelSheet>
  );
}
