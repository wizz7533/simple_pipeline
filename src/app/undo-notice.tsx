"use client";

import { startTransition, useEffect } from "react";
import { undoChangeAction } from "@/app/actions";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import type { ChangeUndo } from "@/services/contacts";

const NOTICE_MS = 10_000;

export type Message = {
  text: string;
  undo?: { id: number; state: ChangeUndo };
};

type UndoNoticeProps = {
  message: Message | null;
  onChange: (message: Message | null) => void;
  hidden?: boolean;
};

/** Message en bas de l'écran, avec « Annuler » si le changement s'annule. */
export function UndoNotice({ message, onChange, hidden }: UndoNoticeProps) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => onChange(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [message, onChange]);

  function undo({ id, state }: NonNullable<Message["undo"]>) {
    onChange(null);
    startTransition(async () => {
      const result = await undoChangeAction(id, state);
      if (!result.ok) onChange({ text: result.error });
    });
  }

  return (
    <Notice
      className="pointer-events-none fixed inset-x-3 bottom-24 z-30 *:pointer-events-auto md:bottom-6"
      action={
        message?.undo && (
          <Button
            variant="secondary"
            onClick={() => message.undo && undo(message.undo)}
          >
            Annuler
          </Button>
        )
      }
    >
      {!hidden && message?.text}
    </Notice>
  );
}
