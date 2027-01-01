"use client";

import { type ComponentProps, useTransition } from "react";
import { LogOut } from "lucide-react";
import { signOutAction } from "@/app/connexion/actions";
import { useNotices } from "@/app/notice-provider";
import { isSessionExpired } from "@/app/session-expired";
import { Button } from "@/components/ui/button";

export function SignOutButton(props: ComponentProps<typeof Button>) {
  const { notify } = useNotices();
  const [pending, startTransition] = useTransition();

  function signOut() {
    startTransition(async () => {
      try {
        await signOutAction();
      } catch (error) {
        // Une session expirée est déjà fermée.
        if (!isSessionExpired(error)) {
          notify({ text: "La déconnexion a échoué. Réessaie dans un instant." });
          return;
        }
      }
      // Recharge tout : aucun écran déjà visité ne reste en mémoire.
      window.location.replace("/connexion");
    });
  }

  return (
    <Button variant="ghost" {...props} disabled={pending} onClick={signOut}>
      <LogOut aria-hidden className="size-5" />
      Se déconnecter
    </Button>
  );
}
