import type { ReactNode } from "react";
import { cn } from "cn";

type NoticeProps = {
  /** Vide : rien ne s'affiche, mais la zone reste lue par les lecteurs d'écran. */
  children?: ReactNode;
  /** Bouton, par exemple « Annuler ». */
  action?: ReactNode;
  className?: string;
};

export function Notice({ children, action, className }: NoticeProps) {
  return (
    <div role="status" className={cn("flex justify-center", className)}>
      {children && (
        <div className="flex min-h-13 items-center gap-3 rounded-xl bg-foreground py-1.5 pr-1.5 pl-4 font-medium text-background shadow-lg">
          <p className="min-w-0 py-1 pr-2.5 wrap-anywhere">{children}</p>
          {action}
        </div>
      )}
    </div>
  );
}
