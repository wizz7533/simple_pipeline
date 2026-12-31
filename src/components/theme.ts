export type Theme = "system" | "light" | "dark";

export const THEME_KEY = "theme";

/** Applique le choix enregistré avant le premier affichage, sans clignotement. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.classList.add(t)}catch{}`;
