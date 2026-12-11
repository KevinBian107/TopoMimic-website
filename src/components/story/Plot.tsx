import { useEffect, useRef } from "react";
import { ASPECT, makeView, type View } from "./core";

interface Props {
  draw: (v: View) => void;
  aspect?: number;
  className?: string;
  label: string;
}

/** A canvas that redraws at device resolution whenever its width or its draw function changes. */
export default function Plot({ draw, aspect = ASPECT, className = "", label }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const family = getComputedStyle(canvas).fontFamily;
    const paint = () => {
      const w = canvas.clientWidth;
      const h = w / aspect;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(makeView(ctx, w, h, family));
    };
    paint();
    const observer = new ResizeObserver(paint);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [draw, aspect]);

  return <canvas ref={ref} role="img" aria-label={label} className={`block w-full ${className}`} style={{ aspectRatio: String(aspect) }} />;
}
