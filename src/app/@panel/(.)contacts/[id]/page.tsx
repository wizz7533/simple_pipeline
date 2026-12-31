import { Suspense } from "react";
import { ContactDetails } from "@/app/contacts/contact-details";
import { PanelSheet } from "@/app/panel-sheet";

/** La fiche ouverte depuis un autre écran. Un lien direct mène à la pleine page. */
export default function ContactPanel({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <PanelSheet>
      <Suspense fallback={<p>Chargement…</p>}>
        <ContactDetails params={params} />
      </Suspense>
    </PanelSheet>
  );
}
