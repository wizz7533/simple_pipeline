import { CalendarDays } from "lucide-react";

type FollowUpBadgeProps = { label: string; due: boolean };

export function FollowUpBadge({ label, due }: FollowUpBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap tabular-nums ${due ? "rounded-full bg-due-soft px-2 py-0.5 text-due" : "text-muted-foreground"}`}
    >
      <CalendarDays aria-hidden className="size-4" />
      {label}
    </span>
  );
}
