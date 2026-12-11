import { useCallback } from "react";
import Plot from "./Plot";
import { dots, drawComplex, GROUP, INK, K, label, N, P, segments, W, type View } from "./core";

const SNAPSHOTS: { alpha: number; note: string }[] = [
  { alpha: 0.2, note: "The dense regions enter first." },
  { alpha: 0.4, note: "The routes follow and close a ring." },
  { alpha: 1.1, note: "Late, long triangles fill the ring in." },
];

const nearest = (i: number) =>
  Array.from({ length: N }, (_, j) => j)
    .filter((j) => j !== i)
    .sort((a, b) => Math.hypot(P[a][0] - P[i][0], P[a][1] - P[i][1]) - Math.hypot(P[b][0] - P[i][0], P[b][1] - P[i][1]))
    .slice(0, K);

const members = (group: string) => GROUP.flatMap((g, i) => (g === group ? [i] : []));

// A dense point, a point on a route and the most isolated stray, each drawn with its k nearest neighbours.
const DENSE = 0;
const ON_ROUTE = members("bottom")[Math.floor(members("bottom").length / 2)];
const STRAY = members("stray").reduce((a, b) => (P[b][0] < P[a][0] ? b : a));
const EXAMPLES = [DENSE, ON_ROUTE, STRAY];

const shade = (i: number) => {
  const t = Math.min(1, Math.pow(i / N, 0.8));
  const c = Math.round(24 + t * 170);
  return `rgb(${c},${c},${c + 4})`;
};

function drawCloud(v: View): void {
  for (const i of EXAMPLES) segments(v, nearest(i).map((j) => [i, j] as const), "#f59e0b", 1.4);
  for (let i = N - 1; i >= 0; i--) dots(v, [i], 3, shade(i));
  dots(v, EXAMPLES, 3.8, "#f59e0b", INK);

  label(v, "region A", -1.6, 0.86, { weight: 600 });
  label(v, "region B", 1.75, -0.78, { weight: 600 });
  label(v, "bump C", 3.3, 0.72, { weight: 600 });
  label(v, "route 1", -0.35, 1.62);
  label(v, "route 2", -0.75, -1.36);
  label(v, "spur", 2.75, 0.4, { to: [2.42, 0.78] });
  const tell = (wide: string, short: string) => (v.narrow ? short : wide);
  label(v, tell("neighbours close:\ndense", "dense"), -0.55, -0.12, { color: "#b45309", to: P[DENSE] });
  label(v, tell("neighbours farther:\nsparse", "sparse"), 1.05, -1.28, { color: "#b45309", to: P[ON_ROUTE] });
  label(v, tell("a stray point:\nsparser still", "sparsest"), P[STRAY][0] + 0.42, P[STRAY][1] + 0.5, { color: "#b45309", to: P[STRAY] });
}

function Snapshot({ alpha, note }: { alpha: number; note: string }) {
  const draw = useCallback((v: View) => drawComplex(v, alpha), [alpha]);
  return (
    <div>
      <Plot draw={draw} label={`The complex at filtration value ${alpha}`} className="rounded-md bg-zinc-50" />
      <p className="mt-1.5 text-sm leading-snug text-zinc-600">
        <span className="font-mono text-zinc-900">α = {alpha.toFixed(1)}</span> {note}
      </p>
    </div>
  );
}

/** Stage 1: the toy cloud with its k-NN density, and three moments of its filtration. */
export default function FiltrationPanels() {
  const entered = (alpha: number) => W.filter((w) => w <= alpha).length;
  return (
    <div className="not-prose">
      <Plot draw={drawCloud} label="The toy cloud, shaded by k-nearest-neighbour density" className="rounded-md bg-zinc-50" />
      <p className="mt-1.5 text-sm leading-snug text-zinc-600">
        The cloud, darker where it is denser. Orange spokes join three example points to their {K} nearest neighbours.
      </p>
      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        {SNAPSHOTS.map((s) => (
          <Snapshot key={s.alpha} {...s} />
        ))}
      </div>
      <p className="sr-only">
        Points entered at each value: {SNAPSHOTS.map((s) => `${entered(s.alpha)} of ${N} at ${s.alpha}`).join(", ")}.
      </p>
    </div>
  );
}
