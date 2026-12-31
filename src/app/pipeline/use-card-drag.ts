"use client";

import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";

/** En dessous, un clic de souris reste un clic. */
const MOUSE_SLOP = 6;
/** Au doigt : il faut un appui long, sinon le geste fait défiler la page. */
const TOUCH_DELAY_MS = 260;
const TOUCH_SLOP = 10;
/** Distance du bord à partir de laquelle le tableau défile, et sa vitesse. */
const EDGE = 50;
const SCROLL_STEP = 10;

type CardDragOptions = {
  /** Vrai si la carte peut être déposée sur `target`. */
  accepts: (id: number, target: string) => boolean;
  onDrop: (id: number, target: string) => void;
};

export type CardDrag = { id: number; target: string | null };

/**
 * Glisser-déposer à la souris et au doigt, sans dépendance.
 * Les cibles portent `data-drop`, le tableau qui défile porte `data-board`.
 */
export function useCardDrag({ accepts, onDrop }: CardDragOptions) {
  const [drag, setDrag] = useState<CardDrag | null>(null);
  const stop = useRef<(() => void) | null>(null);

  useEffect(() => {
    // Posé d'avance : Safari ignore un écouteur ajouté pendant le geste.
    const holdScroll = (event: TouchEvent) => {
      if (document.querySelector("[data-drag-ghost]")) event.preventDefault();
    };
    document.addEventListener("touchmove", holdScroll, { passive: false });
    return () => {
      document.removeEventListener("touchmove", holdScroll);
      stop.current?.();
    };
  }, []);

  function onPointerDown(
    event: ReactPointerEvent<HTMLElement>,
    id: number,
  ): void {
    if (event.button !== 0 || !event.isPrimary) return;
    stop.current?.();

    const card = event.currentTarget;
    const touch = event.pointerType === "touch";
    const origin = { x: event.clientX, y: event.clientY };
    const pointer = { ...origin };
    const listeners = new AbortController();
    const { signal } = listeners;
    let ghost: HTMLElement | null = null;
    let target: string | null = null;
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function finish() {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      listeners.abort();
      ghost?.remove();
      stop.current = null;
      setDrag(null);
    }

    function start() {
      const box = card.getBoundingClientRect();
      const grip = { x: origin.x - box.left, y: origin.y - box.top };
      const copy = card.cloneNode(true) as HTMLElement;
      for (const element of copy.querySelectorAll("[id]")) {
        element.removeAttribute("id");
      }
      copy.dataset.dragGhost = "";
      copy.setAttribute("aria-hidden", "true");
      copy.inert = true;
      copy.className =
        "pointer-events-none fixed top-0 left-0 z-50 list-none rounded-xl shadow-2xl";
      copy.style.width = `${box.width}px`;
      document.body.append(copy);
      ghost = copy;
      setDrag({ id, target });

      const follow = () => {
        const { x, y } = pointer;
        copy.style.transform = `translate(${x - grip.x}px, ${y - grip.y}px) rotate(2deg)`;
        scrollNearEdges(x, y);
        const found = targetAt(x, y);
        if (found !== target) {
          target = found;
          setDrag({ id, target });
        }
        frame = requestAnimationFrame(follow);
      };
      follow();
    }

    function targetAt(x: number, y: number): string | null {
      const zone = document
        .elementFromPoint(x, y)
        ?.closest<HTMLElement>("[data-drop]");
      const name = zone?.dataset.drop;
      return name && accepts(id, name) ? name : null;
    }

    stop.current = finish;
    if (touch) timer = setTimeout(start, TOUCH_DELAY_MS);

    window.addEventListener(
      "pointermove",
      ({ clientX, clientY, pointerId }) => {
        if (pointerId !== event.pointerId) return;
        pointer.x = clientX;
        pointer.y = clientY;
        if (ghost) return;
        const distance = Math.hypot(clientX - origin.x, clientY - origin.y);
        if (touch && distance > TOUCH_SLOP) finish();
        else if (!touch && distance > MOUSE_SLOP) start();
      },
      { signal },
    );
    window.addEventListener(
      "pointerup",
      ({ clientX, clientY, pointerId }) => {
        if (pointerId !== event.pointerId) return;
        const dropped = ghost ? targetAt(clientX, clientY) : null;
        if (ghost) ignoreNextClick();
        finish();
        if (dropped) onDrop(id, dropped);
      },
      { signal },
    );
    window.addEventListener("pointercancel", finish, { signal });
    window.addEventListener(
      "keydown",
      ({ key }) => {
        if (key !== "Escape") return;
        if (ghost) {
          window.addEventListener("pointerup", ignoreNextClick, { once: true });
        }
        finish();
      },
      { signal },
    );
    // Au doigt, l'appui long ouvrirait le menu du lien.
    window.addEventListener(
      "contextmenu",
      (menu) => {
        if (touch || ghost) menu.preventDefault();
      },
      { signal },
    );
  }

  return { drag, onPointerDown };
}

function scrollNearEdges(x: number, y: number) {
  if (y < EDGE) window.scrollBy(0, -SCROLL_STEP);
  // Une page quittée reste dans le DOM, cachée : on prend le tableau visible.
  const board = [
    ...document.querySelectorAll<HTMLElement>("[data-board]"),
  ].find((element) => element.offsetParent !== null);
  if (!board) return;
  const { left, right, bottom } = board.getBoundingClientRect();
  if (y > bottom) return;
  if (x > Math.min(right, window.innerWidth) - EDGE) {
    board.scrollLeft += SCROLL_STEP;
  } else if (x < Math.max(left, 0) + EDGE) {
    board.scrollLeft -= SCROLL_STEP;
  }
}

/** Relâcher la souris sur un lien ou un bouton l'activerait. */
function ignoreNextClick() {
  const ignore = (click: MouseEvent) => {
    click.preventDefault();
    click.stopPropagation();
  };
  window.addEventListener("click", ignore, { capture: true, once: true });
  setTimeout(() => window.removeEventListener("click", ignore, true), 50);
}
