import BarNote from "./BarNote";
import Plot from "./Plot";
import { BARS, BLUE, DELTA, dots, FAINT, GROUP, label, loopEdges, N, P, PASS_B, PASS_C, RED, RING, segments, skeleton, skeletonEdges, type Bar, type View } from "./core";

const MIN_SHOWN = 0.01;
const AXIS_MAX = 0.8;
/** Notes of bars longer than this sit on the bar, so the bar end stays visible at every width. */
const NOTE_STOP = 0.45;

const { parent, seeds } = skeleton(DELTA);
const EDGES = skeletonEdges(seeds);
const ON_LOOP = loopEdges(EDGES);
const PEAKS = Array.from(parent.keys()).filter((i) => parent[i] < 0);
// The stray point furthest to the lower right, clear of every other label.
const STRAY = GROUP.flatMap((g, i) => (g === "stray" ? [i] : [])).reduce((a, b) => (P[b][0] - P[b][1] > P[a][0] - P[a][1] ? b : a));

function drawReading(v: View): void {
  dots(v, Array.from({ length: N }, (_, i) => i), 2, FAINT);
  segments(v, EDGES.filter((_, i) => !ON_LOOP.has(i)), BLUE, 3);
  segments(v, EDGES.filter((_, i) => ON_LOOP.has(i)), RED, 3);
  dots(v, PEAKS, 4.4, "#18181b", "#fff");

  if (v.narrow) {
    label(v, "a held\nbehavior", -2.45, 1.3, { weight: 600, to: [-1.75, 0.2] });
    label(v, "another held\nbehavior", 1.9, -1.0, { weight: 600, to: [1.55, 0.0] });
    label(v, "a loop: the two\nways differ", -0.1, 0.0, { color: RED, weight: 600 });
    label(v, "strays\ndrop out", 3.3, -0.35, { color: "#71717a", to: P[STRAY] });
  } else {
    label(v, "dense region:\na behavior the animal holds", -2.2, 1.12, { weight: 600, to: [-1.75, 0.2] });
    label(v, "another held behavior", 2.25, -0.78, { weight: 600, to: [1.55, 0.0] });
    label(v, "a loop: the two ways differ", -0.1, 0.12, { color: RED, weight: 600 });
    label(v, "stray frames lie on\nno ridge and drop out", 3.0, -0.38, { color: "#71717a", to: P[STRAY] });
  }
  label(v, "one way across", -0.25, 1.62, { color: RED });
  label(v, "another way back", -0.2, -1.38, { color: RED });
  label(v, "a corridor to\na third region", 2.0, 1.42, { color: BLUE, weight: 600, to: [2.42, 0.86] });
}

interface Row extends Bar {
  note?: string;
}

const note = (b: Bar, firstCancelled: boolean): string | undefined => {
  if (!b.edge) return "region A: never dies";
  if (b.edge === PASS_C) return "bump C";
  if (b.edge === PASS_B) return "region B";
  if (b.edge === RING) return "the ring";
  if (firstCancelled) return "shorter than δ: cancelled";
};

const rows = (dim: 0 | 1): Row[] =>
  BARS.filter((b) => b.dim === dim && b.pers >= MIN_SHOWN)
    .sort((a, b) => b.pers - a.pers)
    .map((b, i, all) => ({ ...b, note: note(b, b.pers <= DELTA && (i === 0 || all[i - 1].pers > DELTA)) }));

const pct = (x: number) => `${(100 * Math.min(x, AXIS_MAX)) / AXIS_MAX}%`;

function Lifetimes({ title, list, color }: { title: string; list: Row[]; color: string }) {
  return (
    <div className="flex">
      <div className="w-24 shrink-0 pt-1 pr-3 text-right text-xs leading-tight font-medium" style={{ color }}>
        {title}
      </div>
      <div className="flex-1 border-l border-zinc-300 py-1">
        {list.map((b, i) => {
          const kept = b.pers > DELTA;
          return (
            <div key={i} className="relative" style={{ height: kept ? 16 : 5 }}>
              <div className="absolute top-1/2 left-0 -translate-y-1/2 rounded-r-full" style={{ width: pct(b.pers), height: kept ? 4 : 2.5, background: kept ? color : "#d4d4d8" }} />
              {b.note && <BarNote at={pct(kept ? Math.min(b.pers, NOTE_STOP) : DELTA)} text={b.note} className={kept ? undefined : "top-0 ml-1 text-zinc-400"} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Stage 5: the skeleton read as behavior, beside the lifetimes that decided what it keeps. */
export default function SkeletonReading() {
  const ticks = [0, 0.2, 0.4, 0.6, 0.8];
  return (
    <div className="not-prose">
      <Plot draw={drawReading} label="The toy skeleton with its loop and its corridor labelled" className="rounded-md bg-zinc-50" />
      <div className="relative mt-4">
        <Lifetimes title="components" list={rows(0)} color={BLUE} />
        <Lifetimes title="loops" list={rows(1)} color={RED} />
        <div className="pointer-events-none absolute inset-y-0 right-0 left-24">
          <div className="absolute inset-y-0 border-l border-dashed border-zinc-900" style={{ left: pct(DELTA) }}>
            <span className="absolute -top-4 -translate-x-1/2 text-[11px] whitespace-nowrap text-zinc-900">δ = {DELTA}</span>
          </div>
        </div>
      </div>
      <div className="flex">
        <div className="w-24 shrink-0" />
        <div className="relative h-9 flex-1 border-t border-l border-zinc-300">
          {ticks.map((t) => (
            <span key={t} className="absolute top-1 -translate-x-1/2 font-mono text-[11px] text-zinc-500" style={{ left: pct(t) }}>
              {t.toFixed(1)}
            </span>
          ))}
          <span className="absolute top-5 right-0 text-[11px] text-zinc-500">persistence (death minus birth)</span>
        </div>
      </div>
    </div>
  );
}
