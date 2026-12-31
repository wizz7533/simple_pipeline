import Link from "next/link";

const screens = [
  { href: "/", label: "Aujourd'hui" },
  { href: "/contacts", label: "Contacts" },
  { href: "/pipeline", label: "Pipeline" },
] as const;

type MainNavProps = {
  /** Écran ouvert. La fiche d'un contact fait partie de « Contacts ». */
  current: (typeof screens)[number]["href"];
};

export function MainNav({ current }: MainNavProps) {
  return (
    <nav aria-label="Écrans" className="border-b bg-card text-card-foreground">
      <ul className="flex gap-1 px-4">
        {screens.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={href === current ? "page" : undefined}
              className="block rounded-lg border-b-2 border-transparent px-2 py-3 font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset aria-[current=page]:rounded-none aria-[current=page]:border-primary aria-[current=page]:text-foreground"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
