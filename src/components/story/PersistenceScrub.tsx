import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import BarNote from "./BarNote";
import Plot from "./Plot";
import { ALPHA_MAX, BARS, BLUE, COUNTS, drawComplex, EDGES, fmt, GROUP, label, MERGED_AT, N, NEGATIVE, P, PASS_B, PASS_C, RED, RING, segments, W, type Bar, type Edge, type View } from "./core";

const MIN_SHOWN = 0.01;
const SWEEP_SECONDS = 16;
/** Row heights in px: a named bar leaves room for its note above it, so the note never hides the bar. */
const NAMED_ROW = 25;
const PLAIN_ROW = 5;

const NAMES: Record<string, string> = { A: "region A", B: "region B", C: "bump C" };

interface Row extends Bar {
  note?: string;
}

const rows = (dim: 0 | 1): Row[] =>
  BARS.filter((b) => b.dim === dim && b.pers >= MIN_SHOWN)
    .sort((a, b) => b.pers - a.pers)
    .map((b) => {
      if (dim === 1) return b.edge === RING ? { ...b, note: "the ring, until triangles fill it" } : b;
      if (!b.edge) return { ...b, note: `${NAMES[GROUP[b.vertex]]}: never dies` };
      if (b.edge === PASS_B) return { ...b, note: "region B, until route 1 joins it to A" };
      if (b.edge === PASS_C) return { ...b, note: "bump C, until the spur reaches it" };
      return b;
    });

const H0 = rows(0);
const H1 = rows(1);
const HIDDEN = { components: N - H0.length, loops: COUNTS.edges - (N - 1) - H1.length };

const mid = (e: Edge): [number, number] => [(P[e.u][0] + P[e.v][0]) / 2, (P[e.u][1] + P[e.v][1]) / 2];

function drawStage(v: View, alpha: number): void {
  drawComplex(v, alpha, { roles: true });
  const mark = (e: Edge, color: string) => segments(v, [[e.u, e.v]], color, 4.5);
  const tell = (lead: string, what: string) => (v.narrow ? what : `${lead}:\n${what}`);
  if (PASS_B.alpha <= alpha) {
    mark(PASS_B, BLUE);
    label(v, tell("negative edge", "A and B merge"), mid(PASS_B)[0] + 0.55, mid(PASS_B)[1] + 0.62, { color: BLUE, to: mid(PASS_B) });
  }
  if (PASS_C.alpha <= alpha) {
    mark(PASS_C, BLUE);
    label(v, tell("negative edge", "C joins"), mid(PASS_C)[0] + 0.5, mid(PASS_C)[1] - 0.62, { color: BLUE, to: mid(PASS_C) });
  }
  if (RING.alpha <= alpha && RING.alpha + RING.pers > alpha) {
    mark(RING, RED);
    label(v, tell("positive edge", "a loop is born"), mid(RING)[0] + 0.75, mid(RING)[1] - 0.42, { color: RED, to: mid(RING) });
  }
  if (RING.alpha + RING.pers <= alpha) label(v, tell("the ring is filled", "the loop dies"), -0.1, 0.15, { color: RED });
}

const pct = (a: number) => `${(100 * Math.min(a, ALPHA_MAX)) / ALPHA_MAX}%`;

function Bars({ list, alpha, color }: { list: Row[]; alpha: number; color: string }) {
  return (
    <div className="relative flex-1 border-l border-zinc-300 py-1">
      {list.map((b, i) => {
        const born = b.birth <= alpha;
        const end = Math.min(b.death, alpha);
        return (
          <div key={i} className="relative" style={{ height: b.note ? NAMED_ROW : PLAIN_ROW }}>
            {born && (
              <div
                className="absolute rounded-full"
                style={{ left: pct(b.birth), bottom: b.note ? 3 : 1, width: `calc(${pct(end)} - ${pct(b.birth)})`, minWidth: 2, height: b.note ? 4 : 2.5, background: color, opacity: b.death <= alpha ? 0.45 : 1 }}
              />
            )}
            {born && b.note && <BarNote at={pct(b.birth)} text={b.note} className="top-0 -ml-1 text-zinc-600" />}
          </div>
        );
      })}
    </div>
  );
}

/** Stage 2: scrub the filtration and watch each simplex create or destroy a feature. */
export default function PersistenceScrub() {
  const [alpha, setAlpha] = useState(0.45);
  const [playing, setPlaying] = useState(false);
  const track = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setAlpha((a) => Math.min(a + (dt * ALPHA_MAX) / SWEEP_SECONDS, ALPHA_MAX));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const finished = alpha >= ALPHA_MAX;
  const draw = useCallback((v: View) => drawStage(v, alpha), [alpha]);

  const counts = useMemo(
    () => ({
      points: W.filter((w) => w <= alpha).length,
      components: W.filter((w, i) => w <= alpha && MERGED_AT[i] > alpha).length,
      loops: EDGES.filter((e) => e.kind !== NEGATIVE && e.alpha <= alpha && e.alpha + e.pers > alpha).length,
    }),
    [alpha],
  );

  const seek = (clientX: number) => {
    const box = track.current?.getBoundingClientRect();
    if (!box) return;
    setPlaying(false);
    setAlpha(Math.max(0, Math.min(1, (clientX - box.left) / box.width)) * ALPHA_MAX);
  };

  const toggle = () => {
    if (finished) setAlpha(0);
    setPlaying(finished || !playing);
  };

  const ticks = [0, 0.2, 0.4, 0.6, 0.8, 1.0, 1.2];
  const gutter = "w-24 shrink-0 pt-3.5 pr-3 text-right text-xs leading-tight font-medium";

  return (
    <div className="not-prose">
      <Plot draw={draw} label="The complex at the chosen filtration value, coloured by what each simplex does" className="rounded-md bg-zinc-50" />

      <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-zinc-700">
        <button onClick={toggle} className="rounded border border-zinc-300 px-2.5 py-0.5 text-sm hover:bg-zinc-100">
          {playing && !finished ? "❚❚ pause" : finished ? "↺ replay" : "▶ play"}
        </button>
        <span className="font-mono">α = {fmt(alpha)}</span>
        <span>
          {counts.points} of {N} points in
        </span>
        <span style={{ color: BLUE }}>
          <b>{counts.components}</b> component{counts.components === 1 ? "" : "s"}
        </span>
        <span style={{ color: RED }}>
          <b>{counts.loops}</b> loop{counts.loops === 1 ? "" : "s"}
        </span>
        <span className="ml-auto text-xs text-zinc-400">drag along the bars</span>
      </div>

      <div className="relative mt-3">
        <div className="pointer-events-none absolute inset-y-0 right-0 left-24">
          <div className="absolute inset-y-0 w-px bg-zinc-900" style={{ left: pct(alpha) }}>
            <div className="absolute -top-1 -left-1 h-[9px] w-[9px] rounded-full bg-zinc-900" />
          </div>
        </div>
        <div className="flex">
          <div className={gutter} style={{ color: BLUE }}>
            components
          </div>
          <Bars list={H0} alpha={alpha} color={BLUE} />
        </div>
        <div className="flex">
          <div className={gutter} style={{ color: RED }}>
            loops
          </div>
          <Bars list={H1} alpha={alpha} color={RED} />
        </div>
        <div
          ref={track}
          className="absolute inset-y-0 right-0 left-24 cursor-ew-resize touch-none"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            seek(e.clientX);
          }}
          onPointerMove={(e) => e.buttons === 1 && seek(e.clientX)}
        />
      </div>
      <div className="flex">
        <div className="w-24 shrink-0" />
        <div className="relative h-9 flex-1 border-t border-l border-zinc-300">
          {ticks.map((t) => (
            <span key={t} className="absolute top-1 -translate-x-1/2 font-mono text-[11px] text-zinc-500" style={{ left: pct(t) }}>
              {t.toFixed(1)}
            </span>
          ))}
          <span className="absolute top-5 right-0 text-[11px] text-zinc-500">filtration value α</span>
        </div>
      </div>
      <input
        type="range"
        aria-label="Filtration value"
        min={0}
        max={ALPHA_MAX}
        step={0.005}
        value={alpha}
        onChange={(e) => {
          setPlaying(false);
          setAlpha(+e.target.value);
        }}
        className="sr-only"
      />

      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-zinc-600">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: BLUE }} /> oldest point of a living component
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-5" style={{ background: BLUE }} /> negative edge
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-[3px] w-5" style={{ background: RED }} /> positive edge of a living loop
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-px w-5 bg-zinc-400" /> positive edge whose loop is filled
        </span>
        <span className="text-zinc-400">
          Not drawn: {HIDDEN.components} components and {HIDDEN.loops} loops that last less than {MIN_SHOWN}.
        </span>
      </div>
    </div>
  );
}
