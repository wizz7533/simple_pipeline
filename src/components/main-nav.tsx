import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "cn";
import { Kanban, Sun, Users } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

const screens = [
  { href: "/", label: "Aujourd'hui", Icon: Sun },
  { href: "/pipeline", label: "Pipeline", Icon: Kanban },
  { href: "/contacts", label: "Contacts", Icon: Users },
] as const;

type MainNavProps = {
  /** Écran ouvert. La fiche d'un contact fait partie de « Contacts ». */
  current: (typeof screens)[number]["href"];
  /** Nombre affiché à côté d'« Aujourd'hui ». */
  badge?: ReactNode;
  /** Bouton toujours visible. */
  action?: ReactNode;
  /** Sous le thème, sur grand écran : la barre du bas n'a pas la place. */
  account?: ReactNode;
  className?: string;
};

/** En bas sur mobile, à gauche sur grand écran. */
export function MainNav({
  current,
  badge,
  action,
  account,
  className,
}: MainNavProps) {
  return (
    <nav
      aria-label="Écrans"
      className={cn(
        "sticky bottom-0 z-20 order-last flex shrink-0 items-center gap-1 bg-sidebar px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] text-sidebar-foreground md:top-0 md:order-first md:h-dvh md:w-56 md:flex-col md:items-stretch md:px-3 md:py-5",
        className,
      )}
    >
      <p className="hidden px-3 pb-4 text-xl font-bold md:block">Pipeline</p>
      {action && <div className="order-1 md:order-none md:pb-4">{action}</div>}
      <ul className="flex flex-1 gap-1 md:flex-col">
        {screens.map(({ href, label, Icon }) => (
          <li key={href} className="flex-1 md:flex-none">
            <Link
              href={href}
              aria-current={href === current ? "page" : undefined}
              className="relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg text-sm font-medium outline-none hover:bg-sidebar-accent focus-visible:ring-3 focus-visible:ring-sidebar-ring aria-[current=page]:bg-sidebar-accent md:flex-row md:justify-start md:gap-3 md:px-3 md:text-base"
            >
              <Icon aria-hidden className="size-5" />
              {label}
              {href === "/" && badge}
            </Link>
          </li>
        ))}
      </ul>
      <ThemeToggle
        withLabel
        className="order-2 h-12 w-12 md:order-none md:w-full md:justify-start md:gap-3 md:px-3 hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:ring-sidebar-ring"
      />
      {account && <div className="hidden md:block">{account}</div>}
    </nav>
  );
}
