import { type ComponentProps, Suspense } from "react";
import { connection } from "next/server";
import { CountBadge } from "@/components/count-badge";
import { MainNav } from "@/components/main-nav";
import { getContactsToFollowUp } from "@/services/contacts";

/** Le menu, avec le nombre de personnes à relancer. */
export function AppNav({
  current,
}: Pick<ComponentProps<typeof MainNav>, "current">) {
  return (
    <MainNav
      current={current}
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
