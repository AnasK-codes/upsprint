"use client";

import { useLayoutEffect, useRef } from "react";
import { useMedia } from "@/hooks/useMedia";

/** Decorative motion is for desktops only: phones and tablets skip it to save work. */
const DESKTOP_MOTION = "(min-width: 768px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
export const useDesktopMotion = () => useMedia(DESKTOP_MOTION);

const ACTIVE = ':scope > :is([aria-current="page"], [aria-pressed="true"], [data-state="active"])';

/**
 * One indicator that travels between the tabs of its parent, which must be positioned.
 * It reads the active tab from ARIA/Radix state, so links, toggle buttons and Radix tabs all work.
 */
export function SlidingPill({ className }: { className?: string }) {
  return useDesktopMotion() ? <Pill className={className} /> : null;
}

function Pill({ className }: { className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const pill = ref.current!;
    const track = pill.parentElement!;
    let last: { left: number; key: string } | undefined;

    function place() {
      const active = track.querySelector<HTMLElement>(ACTIVE);
      if (!active?.offsetWidth) {
        track.removeAttribute("data-sliding");
        pill.hidden = true;
        last = undefined;
        return;
      }
      const { offsetLeft: left, offsetTop: top, offsetWidth: width, offsetHeight: height } = active;
      const right = track.clientWidth - left - width;
      const key = `${left} ${right} ${top} ${height}`;
      if (key === last?.key) return; // Rewriting the same position would cut a running transition short.
      pill.dataset.direction = !last || left === last.left ? "" : left > last.left ? "right" : "left";
      Object.assign(pill.style, { left: `${left}px`, right: `${right}px`, top: `${top}px`, height: `${height}px` });
      pill.hidden = false;
      track.setAttribute("data-sliding", "");
      last = { left, key };
    }

    place();
    const resize = new ResizeObserver(place);
    const observeSizes = () => [track, ...track.children].forEach((element) => resize.observe(element));
    observeSizes();
    const mutation = new MutationObserver(() => { observeSizes(); place(); });
    mutation.observe(track, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-current", "aria-pressed", "data-state"] });
    return () => {
      resize.disconnect();
      mutation.disconnect();
      track.removeAttribute("data-sliding");
    };
  }, []);

  return <span ref={ref} data-sliding-pill aria-hidden="true" className={className} />;
}
