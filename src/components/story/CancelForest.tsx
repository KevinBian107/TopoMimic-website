import { useCallback, useMemo, useState } from "react";
import Plot from "./Plot";
import { BLUE, DELTA, dots, drawFlow, EDGES, flow, fmt, GROUP, label, MUTED, N, NEGATIVE, P, type View } from "./core";

/** Slider position of the threshold the later figures use; the scale is quadratic around it. */
const HOME = 120;
const STEPS = 196;
/** Slider positions below zero show the state before any pair is cancelled. */
const BEFORE = -8;

// Most pairs have tiny persistence, so on a linear scale they would all cancel in the first few pixels.
const toDelta = (t: number) => (t < 0 ? -1 : DELTA * (t / HOME) ** 2);
const DELTA_MAX = toDelta(STEPS);

const PAIRS = EDGES.filter((e) => e.kind === NEGATIVE).length;
const NOTES: Record<string, { text: string; at: [number, number] }> = {
  A: { text: "peak of A", at: [-2.5, 0.5] },
  B: { text: "peak of B", at: [1.95, 0.8] },
  C: { text: "peak of C", at: [2.75, 1.7] },
};

/** Stage 3: cancel vertex-edge pairs in order of persistence and watch peaks flow into their neighbours. */
export default function CancelForest() {
  const [step, setStep] = useState(HOME);
  const delta = toDelta(step);
  const parent = useMemo(() => flow(delta), [delta]);
  const peaks = useMemo(() => Array.from(parent.keys()).filter((i) => parent[i] < 0), [parent]);
  const cancelled = N - peaks.length;

  const draw = useCallback(
    (v: View) => {
      dots(v, Array.from({ length: N }, (_, i) => i), 1.8, MUTED);
      drawFlow(v, parent, "#3f3f46", 1);
      dots(v, peaks, peaks.length > 40 ? 2.6 : 4.2, BLUE, "#fff");
      if (peaks.length <= 5)
        for (const i of peaks) {
          const note = NOTES[GROUP[i]];
          if (note) label(v, note.text, note.at[0], note.at[1], { color: BLUE, weight: 600, to: P[i] });
        }
    },
    [parent, peaks],
  );

  return (
    <div className="not-prose">
      <Plot draw={draw} label="Cancelled vertex-edge pairs drawn as arrows that flow to the surviving peaks" className="rounded-md bg-zinc-50" />
      <div className="mt-2 text-sm text-zinc-700">
        <span className="font-mono">{delta < 0 ? "before cancelling" : `δ = ${fmt(delta, 3)}`}</span>
        <span className="mx-2 text-zinc-300">|</span>
        {cancelled} of {PAIRS} pairs cancelled
        <span className="mx-2 text-zinc-300">|</span>
        <b className="whitespace-nowrap" style={{ color: BLUE }}>
          {peaks.length} peak{peaks.length === 1 ? "" : "s"} left
        </b>
      </div>
      <input type="range" aria-label="Persistence threshold" min={BEFORE} max={STEPS} value={step} onChange={(e) => setStep(+e.target.value)} className="mt-2 w-full accent-zinc-800" />
      <div className="relative h-5 text-[11px] text-zinc-500">
        <span className="absolute left-0">nothing cancelled</span>
        <button
          className="absolute -translate-x-1/2 whitespace-nowrap underline decoration-dotted underline-offset-2 hover:text-zinc-800"
          style={{ left: `${(100 * (HOME - BEFORE)) / (STEPS - BEFORE)}%` }}
          onClick={() => setStep(HOME)}
        >
          δ = {DELTA}, used below
        </button>
        <span className="absolute right-0">δ = {fmt(DELTA_MAX)}</span>
      </div>
    </div>
  );
}
