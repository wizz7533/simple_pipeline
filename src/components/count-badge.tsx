type CountBadgeProps = {
  count: number;
  /** Lu après le nombre par les lecteurs d'écran. */
  label: string;
};

/** À poser sur un lien du menu, en position relative. */
export function CountBadge({ count, label }: CountBadgeProps) {
  return (
    <span className="absolute top-0.5 left-[calc(50%+0.5rem)] rounded-full bg-due-soft px-2 text-sm font-bold text-due tabular-nums md:static md:ml-auto">
      <span aria-hidden>{count}</span>
      <span className="sr-only">{`${count} ${label}`}</span>
    </span>
  );
}
