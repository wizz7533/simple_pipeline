"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type Theme, THEME_KEY } from "@/components/theme";

const themes = {
  system: { label: "système", Icon: Monitor, next: "light" },
  light: { label: "clair", Icon: Sun, next: "dark" },
  dark: { label: "sombre", Icon: Moon, next: "system" },
} as const satisfies Record<Theme, object>;

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function readTheme(): Theme {
  const { classList } = document.documentElement;
  if (classList.contains("light")) return "light";
  return classList.contains("dark") ? "dark" : "system";
}

function applyTheme(theme: Theme) {
  const { classList } = document.documentElement;
  classList.remove("light", "dark");
  if (theme !== "system") classList.add(theme);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Stockage refusé par le navigateur : le choix vaut jusqu'au rechargement.
  }
  for (const listener of listeners) listener();
}

type ThemeToggleProps = {
  className?: string;
  /** Affiche le thème choisi à côté de l'icône, sur grand écran. */
  withLabel?: boolean;
};

export function ThemeToggle({ className, withLabel }: ThemeToggleProps) {
  const theme = useSyncExternalStore(subscribe, readTheme, () => "system");
  const { label, Icon, next } = themes[theme as Theme];

  return (
    <Button
      variant="ghost"
      size="icon"
      className={className}
      aria-label={`Thème : ${label}`}
      title={`Thème : ${label}`}
      onClick={() => applyTheme(next)}
    >
      <Icon className="size-5" />
      {withLabel && <span className="hidden md:inline">Thème {label}</span>}
    </Button>
  );
}
