import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Plot from "./Plot";
import { BLUE, DELTA, dots, drawFlow, INK, label, MUTED, N, NEGATIVE, P, PASS_B, PASS_C, RED, RING, segments, skeleton, skeletonEdges, type Edge, type View } from "./core";

const PRESETS = [
  { delta: 0.01, tag: "too low" },
  { delta: DELTA, tag: "about right" },
  { delta: 0.5, tag: "too high" },
];
const DURATION_MS = 5200;
/** Fractions of the animation: kept edges appear, paths are traced, the rest fades. */
const SEEDS_IN = 0.14;
const TRACE = [0.24, 0.84] as const;

const NOTES = new Map<Edge, { text: string; dx: number; dy: number }>([
  [PASS_B, { text: "pass between\nA and B", dx: 0.6, dy: 0.62 }],
  [PASS_C, { text: "pass to C", dx: 0.55, dy: -0.5 }],
  [RING, { text: "closes the ring", dx: 0.85, dy: -0.42 }],
]);

const ramp = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const mid = (e: Edge): [number, number] => [(P[e.u][0] + P[e.v][0]) / 2, (P[e.u][1] + P[e.v][1]) / 2];

function tracePath(v: View, path: number[], fraction: number): void {
  const { ctx } = v;
  const lengths = path.slice(1).map((b, i) => Math.hypot(v.x(b) - v.x(path[i]), v.y(b) - v.y(path[i])));
  let left = lengths.reduce((a, b) => a + b, 0) * fraction;
  ctx.moveTo(v.x(path[0]), v.y(path[0]));
  for (let i = 0; i < lengths.length && left > 0; i++) {
    const f = Math.min(1, left / lengths[i]);
    ctx.lineTo(v.x(path[i]) + (v.x(path[i + 1]) - v.x(path[i])) * f, v.y(path[i]) + (v.y(path[i + 1]) - v.y(path[i])) * f);
    left -= lengths[i];
  }
}

/** Stage 4: keep the edges that outlive delta and trace their two paths to the peaks. */
export default function SkeletonTrace() {
  const [preset, setPreset] = useState(1);
  const [t, setT] = useState(1);
  const [run, setRun] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const { delta, tag } = PRESETS[preset];

  const { parent, seeds } = useMemo(() => skeleton(delta), [delta]);
  const peaks = useMemo(() => Array.from(parent.keys()).filter((i) => parent[i] < 0), [parent]);
  const edges = useMemo(() => skeletonEdges(seeds), [seeds]);
  const joins = seeds.filter((s) => s.edge.kind === NEGATIVE).length;
  const closes = seeds.length - joins;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setRun((r) => r + 1);
        observer.disconnect();
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (run === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / DURATION_MS);
      setT(p);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run]);

  const draw = useCallback(
    (v: View) => {
      const { ctx } = v;
      const fade = 1 - 0.75 * ramp(t, TRACE[1], 1);
      ctx.globalAlpha = fade;
      dots(v, Array.from({ length: N }, (_, i) => i), 1.8, MUTED);
      drawFlow(v, parent, "#a1a1aa", 0.9, false);
      ctx.globalAlpha = 1;

      ctx.beginPath();
      for (const s of seeds) for (const p of s.paths) tracePath(v, p, ramp(t, TRACE[0], TRACE[1]));
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.stroke();

      ctx.globalAlpha = ramp(t, 0, SEEDS_IN);
      const ends = (e: Edge) => [e.u, e.v] as const;
      segments(v, seeds.filter((s) => s.edge.kind === NEGATIVE).map((s) => ends(s.edge)), BLUE, 4.5);
      segments(v, seeds.filter((s) => s.edge.kind !== NEGATIVE).map((s) => ends(s.edge)), RED, 4.5);
      if (seeds.length <= 6)
        for (const s of seeds) {
          const note = NOTES.get(s.edge);
          if (!note) continue;
          const [x, y] = mid(s.edge);
          label(v, note.text, x + note.dx, y + note.dy, { color: s.edge.kind === NEGATIVE ? BLUE : RED, to: [x, y] });
        }
      ctx.globalAlpha = 1;
      if (peaks.length <= 40) dots(v, peaks, 4.2, BLUE, "#fff");
    },
    [t, parent, seeds, peaks],
  );

  const button = (on: boolean) => `rounded border px-2.5 py-0.5 text-sm ${on ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300 text-zinc-700 hover:bg-zinc-100"}`;

  return (
    <div ref={box} className="not-prose">
      <Plot draw={draw} label={`The skeleton traced at persistence threshold ${delta}`} className="rounded-md bg-zinc-50" />
      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-2">
        {PRESETS.map((p, i) => (
          <button
            key={p.delta}
            className={button(i === preset)}
            onClick={() => {
              setPreset(i);
              setRun((r) => r + 1);
            }}
          >
            δ = {p.delta} <span className={i === preset ? "text-zinc-300" : "text-zinc-400"}>{p.tag}</span>
          </button>
        ))}
        <button className={button(false)} onClick={() => setRun((r) => r + 1)}>
          ↺ replay
        </button>
      </div>
      <div className="mt-2 text-sm text-zinc-700">
        Kept: <b style={{ color: BLUE }}>{joins}</b> edge{joins === 1 ? "" : "s"} that join{joins === 1 ? "s" : ""} two peaks, <b style={{ color: RED }}>{closes}</b> that close{closes === 1 ? "s" : ""} a loop
        <span className="mx-2 text-zinc-300">|</span>
        skeleton: {edges.length} edges, {closes} loop{closes === 1 ? "" : "s"} <span className="sr-only">({tag})</span>
      </div>
    </div>
  );
}
