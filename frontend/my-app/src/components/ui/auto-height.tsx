"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useDesktopMotion } from "./sliding-pill";

/** Eases between content heights on desktop. Elsewhere it is an ordinary pair of divs. */
export function AutoHeight({ children }: { children: ReactNode }) {
  const enabled = useDesktopMotion();
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!enabled) return;
    const box = outer.current!;
    const content = inner.current!;
    let height = content.offsetHeight;
    box.style.height = `${height}px`;
    const observer = new ResizeObserver(() => {
      if (content.offsetHeight === height) return;
      height = content.offsetHeight;
      // Clip only while moving, so focus rings and button shadows are whole at rest.
      box.style.overflow = "clip";
      box.style.height = `${height}px`;
    });
    observer.observe(content);
    const settle = (event: TransitionEvent) => { if (event.target === box) box.style.overflow = ""; };
    box.addEventListener("transitionend", settle);
    return () => {
      observer.disconnect();
      box.removeEventListener("transitionend", settle);
      box.style.height = box.style.overflow = "";
    };
  }, [enabled]);

  return (
    <div ref={outer} className={enabled ? "transition-[height] duration-300 ease-[cubic-bezier(0.3,1.15,0.5,1)]" : undefined}>
      <div ref={inner} className="flow-root">{children}</div>
    </div>
  );
}
