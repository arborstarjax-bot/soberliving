"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Horizontal-scrolling container for tab rows with edge fades that
 * appear only when there is more content hidden in that direction.
 * Without the fades, users on phones can't tell important tabs exist
 * off-screen (Billing, Notices, etc. were invisible before scrolling).
 */
export function ScrollableTabs({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    function measure() {
      if (!el) return;
      const nextLeft = el.scrollLeft > 4;
      const nextRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
      // If the focused scroll button is about to unmount at the end of
      // the row, move focus into the strip instead of dropping it to
      // <body> — keyboard users would otherwise lose their place.
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        active.dataset.scrollBtn &&
        ((active.dataset.scrollBtn === "left" && !nextLeft) ||
          (active.dataset.scrollBtn === "right" && !nextRight))
      ) {
        const sibling = el.parentElement?.querySelector<HTMLElement>(
          `[data-scroll-btn="${active.dataset.scrollBtn === "left" ? "right" : "left"}"]`
        );
        const stillVisible =
          sibling &&
          ((sibling.dataset.scrollBtn === "left" && nextLeft) ||
            (sibling.dataset.scrollBtn === "right" && nextRight));
        if (stillVisible) sibling.focus();
        else el.focus({ preventScroll: true });
      }
      setCanScrollLeft(nextLeft);
      setCanScrollRight(nextRight);
    }

    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      observer.disconnect();
    };
  }, []);

  return (
    <div className="relative">
      <div
        ref={ref}
        tabIndex={-1}
        className={cn("overflow-x-auto no-scrollbar", className)}
      >
        {children}
      </div>
      {canScrollLeft && (
        <button
          type="button"
          aria-label="Scroll tabs left"
          data-scroll-btn="left"
          onClick={() =>
            ref.current?.scrollBy({ left: -200, behavior: "smooth" })
          }
          className="absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-background to-transparent flex items-center justify-start pl-0.5 text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      )}
      {canScrollRight && (
        <button
          type="button"
          aria-label="Scroll tabs right"
          data-scroll-btn="right"
          onClick={() =>
            ref.current?.scrollBy({ left: 200, behavior: "smooth" })
          }
          className="absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-background to-transparent flex items-center justify-end pr-0.5 text-muted-foreground hover:text-foreground"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
