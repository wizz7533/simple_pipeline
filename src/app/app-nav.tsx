import { type ComponentProps, Suspense } from "react";
import { connection } from "next/server";
import { Plus } from "lucide-react";
import { CountBadge } from "@/components/count-badge";
import { MainNav } from "@/components/main-nav";
import { NewContactButton } from "./new-contact-button";
import { SignOutButton } from "./sign-out-button";
import { getContactsToFollowUp } from "@/services/contacts";

/** Le menu, avec « Nouveau contact » et le nombre de personnes à relancer. */
export function AppNav({
  current,
}: Pick<ComponentProps<typeof MainNav>, "current">) {
  return (
    <MainNav
      current={current}
      action={
        <NewContactButton
          variant="secondary"
          className="h-12 md:h-10 md:w-full"
          aria-label="Nouveau contact"
        >
          <Plus />
          <span className="hidden md:inline">Nouveau contact</span>
        </NewContactButton>
      }
      account={
        <SignOutButton className="h-12 w-full justify-start gap-3 px-3 hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:ring-sidebar-ring" />
      }
      badge={
        <Suspense fallback={null}>
          <DueCount />
        </Suspense>
      }
    />
  );
}

async function DueCount() {
  // Sans cela, le nombre serait figé au moment du build.
  await connection();
  const { length } = await getContactsToFollowUp();
  return length > 0 && <CountBadge count={length} label="à relancer" />;
}
