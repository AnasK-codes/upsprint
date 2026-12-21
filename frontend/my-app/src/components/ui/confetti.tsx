"use client";

// Magic UI's Confetti (https://magicui.design/docs/components/confetti), without the unused button.
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, type ComponentPropsWithoutRef } from "react";
import confetti, { type CreateTypes, type Options } from "canvas-confetti";

export type ConfettiRef = { fire: (options?: Options) => void };

export const Confetti = forwardRef<ConfettiRef, ComponentPropsWithoutRef<"canvas">>(function Confetti(props, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const instance = useRef<CreateTypes | null>(null);

  // No worker: a canvas handed to a worker can't be reused when React remounts the effect.
  const create = useCallback(() => {
    if (!instance.current && canvas.current) instance.current = confetti.create(canvas.current, { resize: true });
    return instance.current;
  }, []);
  useEffect(() => () => {
    instance.current?.reset();
    instance.current = null;
  }, []);
  useImperativeHandle(ref, () => ({
    fire: (options) => void create()?.({ disableForReducedMotion: true, ...options }),
  }), [create]);

  return <canvas ref={canvas} aria-hidden {...props} />;
});
