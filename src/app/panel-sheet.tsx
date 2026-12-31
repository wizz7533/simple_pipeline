"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { useNotices } from "@/app/notice-provider";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent } from "@/components/ui/sheet";

type Panel = {
  close: () => void;
  /** Signale un enregistrement en cours : `false` s'il est refusé. */
  track: (saving: Promise<boolean>) => void;
};

const PanelContext = createContext<Panel | null>(null);

/** `null` hors d'un panneau, par exemple sur la fiche en pleine page. */
export const usePanel = () => useContext(PanelContext);

/** Quitter un champ l'enregistre. */
function leaveField() {
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
}

/** Panneau ouvert par une adresse : le fermer revient à l'écran d'avant. */
export function PanelSheet({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { setContainer } = useNotices();
  const popup = useRef<HTMLDivElement>(null);
  const saving = useRef<Promise<boolean>>(Promise.resolve(true));
  const closing = useRef(false);
  const [open, setOpen] = useState(false);

  // Next.js garde l'écran quitté, caché : le panneau doit se refermer avec lui.
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpen(true);
    return () => setOpen(false);
  }, []);

  const panel = useMemo<Panel>(
    () => ({
      close: () => router.back(),
      track: (promise) => {
        saving.current = promise;
      },
    }),
    [router],
  );

  async function requestClose() {
    if (closing.current) return;
    closing.current = true;
    const before = saving.current;
    leaveField();
    const saved = await saving.current;
    closing.current = false;
    // Un champ refusé à l'instant reste à l'écran, avec son erreur.
    if (saved || saving.current === before) router.back();
  }

  return (
    <PanelContext value={panel}>
      <Sheet open={open} onOpenChange={(next) => !next && requestClose()}>
        <SheetContent
          ref={popup}
          showCloseButton={false}
          initialFocus={popup}
          className="overflow-y-auto p-5 outline-none data-[side=right]:w-full data-[side=right]:sm:max-w-md"
        >
          <SheetClose
            render={<Button variant="ghost" size="icon" />}
            aria-label="Fermer"
            className="absolute top-3 right-3"
            // Garde le focus dans le champ, enregistré par `requestClose`.
            onMouseDown={(event) => event.preventDefault()}
          >
            <X />
          </SheetClose>
          {children}
          <div ref={setContainer} />
        </SheetContent>
      </Sheet>
    </PanelContext>
  );
}
