import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";

/** Dans un nouvel onglet, pour ne pas perdre la saisie de celui-ci. */
export function ReconnectLink({ className }: { className?: string }) {
  return (
    <a
      href="/connexion"
      target="_blank"
      className={cn(buttonVariants({ variant: "secondary" }), className)}
    >
      Se reconnecter
    </a>
  );
}
