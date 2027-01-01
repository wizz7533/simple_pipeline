import { cn } from "cn";
import { Mail, Phone } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type { Contact } from "@/services/contacts";
import { mailtoLink } from "@/services/links";

type ReachLinksProps = {
  contact: Pick<Contact, "name" | "phone" | "email">;
  /** Affiche « Appeler » et « Écrire » à côté des icônes. */
  withLabel?: boolean;
  className?: string;
};

/** Appeler ou écrire, si le contact a un téléphone ou un email. */
export function ReachLinks({
  contact: { name, phone, email },
  withLabel = false,
  className,
}: ReachLinksProps) {
  if (!phone && !email) return null;
  const style = cn(
    buttonVariants({ variant: "outline", size: withLabel ? "default" : "icon" }),
  );
  return (
    <div className={cn("flex gap-2", className)}>
      {phone && (
        <a
          href={`tel:${phone.replace(/[^+\d]/g, "")}`}
          aria-label={`Appeler ${name}`}
          title={phone}
          className={style}
        >
          <Phone />
          {withLabel && "Appeler"}
        </a>
      )}
      {email && (
        <a
          href={mailtoLink(email)}
          aria-label={`Écrire à ${name}`}
          title={email}
          className={style}
        >
          <Mail />
          {withLabel && "Écrire"}
        </a>
      )}
    </div>
  );
}
