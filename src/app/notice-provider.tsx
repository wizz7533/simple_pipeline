"use client";

import {
  createContext,
  type ReactNode,
  startTransition,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import type { UndoResult } from "@/services/contacts";

const NOTICE_MS = 10_000;

export const NOT_SAVED =
  "Le changement n'a pas été enregistré. Réessaie dans un instant.";

type Message = {
  text: string;
  /** Présent si le changement s'annule. */
  undo?: () => Promise<UndoResult>;
};

type Notices = {
  notify: (message: Message) => void;
  /** Un panneau ouvert rend le reste de la page inerte : il accueille le message. */
  setContainer: (container: HTMLElement | null) => void;
};

const NoticeContext = createContext<Notices | null>(null);

export function useNotices(): Notices {
  const notices = useContext(NoticeContext);
  if (!notices) throw new Error("NoticeProvider manque dans la page.");
  return notices;
}

/** Message en bas de l'écran. Placé dans la mise en page, il survit aux changements d'écran. */
export function NoticeProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<Message | null>(null);
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const notices = useMemo(() => ({ notify: setMessage, setContainer }), []);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [message]);

  function runUndo(undo: () => Promise<UndoResult>) {
    setMessage(null);
    startTransition(async () => {
      const result = await undo().catch(() => ({
        ok: false as const,
        error: NOT_SAVED,
      }));
      if (!result.ok) setMessage({ text: result.error });
    });
  }

  const undo = message?.undo;
  const notice = (
    <Notice
      // Caché pendant un glisser : la cible « perdu » prend sa place.
      className="pointer-events-none fixed inset-x-3 bottom-24 z-60 *:pointer-events-auto md:bottom-6 [body:has([data-lost-target])_&]:invisible"
      action={
        undo && (
          <Button variant="secondary" onClick={() => runUndo(undo)}>
            Annuler
          </Button>
        )
      }
    >
      {message?.text}
    </Notice>
  );

  return (
    <NoticeContext value={notices}>
      {children}
      {container ? createPortal(notice, container) : notice}
    </NoticeContext>
  );
}
