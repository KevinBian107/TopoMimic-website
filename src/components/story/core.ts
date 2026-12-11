import raw from "../../data/method_story.json";

/**
 * One toy cloud run through the real discrete-Morse backend
 * (demos/website/export_method_story.py in the TopoMIMIC repo). Vertices are indexed in
 * filtration order, so a lower index is a denser point.
 */

export const NEGATIVE = 0;

export interface Edge {
  u: number;
  v: number;
  alpha: number;
  kind: number;
  pers: number;
  /** For a negative edge, the vertex whose component it ends. */
  dies: number;
}

export interface Bar {
  dim: 0 | 1;
  birth: number;
  death: number;
  pers: number;
  vertex: number;
  edge: Edge | null;
}

export interface Seed {
  edge: Edge;
  paths: [number[], number[]];
}

export const P = raw.points as [number, number][];
export const W = raw.weight;
export const GROUP = raw.group;
export const N = P.length;
export const K = raw.k;
export const DELTA = raw.delta;
export const ALPHA_MAX = raw.alphaMax;
export const COUNTS = raw.counts;

export const EDGES: Edge[] = (raw.edges as number[][]).map(([u, v, alpha, kind, pers, dies]) => ({
  u,
  v,
  alpha,
  kind,
  pers: pers < 0 ? Infinity : pers,
  dies,
}));

const signedArea = (a: number, b: number, c: number) =>
  (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[c][0] - P[a][0]) * (P[b][1] - P[a][1]);

// One winding direction, so that a single fill of every triangle leaves no holes.
export const TRIS: [number, number, number, number][] = raw.triAlpha.map((alpha, t) => {
  const [a, b, c] = raw.tris.slice(3 * t, 3 * t + 3);
  return signedArea(a, b, c) < 0 ? [a, c, b, alpha] : [a, b, c, alpha];
});

/** Filtration value at which each vertex stops being the oldest point of its component. */
export const MERGED_AT: number[] = (() => {
  const out = new Array<number>(N).fill(Infinity);
  for (const e of EDGES) if (e.kind === NEGATIVE) out[e.dies] = e.alpha;
  return out;
})();

export const BARS: Bar[] = [
  { dim: 0, birth: W[0], death: Infinity, pers: Infinity, vertex: 0, edge: null },
  ...EDGES.map(
    (e): Bar =>
      e.kind === NEGATIVE
        ? { dim: 0, birth: W[e.dies], death: e.alpha, pers: e.pers, vertex: e.dies, edge: e }
        : { dim: 1, birth: e.alpha, death: e.alpha + e.pers, pers: e.pers, vertex: -1, edge: e },
  ),
];

const top = (dim: 0 | 1, rank: number) =>
  BARS.filter((b) => b.dim === dim && b.edge).sort((a, b) => b.pers - a.pers)[rank].edge as Edge;

/** The three edges that carry the story: the passes A to B and B to C, and the edge that closes the ring. */
export const PASS_C = top(0, 0);
export const PASS_B = top(0, 1);
export const RING = top(1, 0);

/** parent[v] is the next vertex on the way to the peak of v's tree, or -1 at a peak. */
export function flow(delta: number): Int32Array {
  const adj: number[][] = Array.from({ length: N }, () => []);
  for (const e of EDGES)
    if (e.kind === NEGATIVE && e.pers <= delta) {
      adj[e.u].push(e.v);
      adj[e.v].push(e.u);
    }
  const parent = new Int32Array(N).fill(-2);
  for (let root = 0; root < N; root++) {
    if (parent[root] !== -2) continue;
    parent[root] = -1;
    const queue = [root];
    for (let q = 0; q < queue.length; q++)
      for (const y of adj[queue[q]])
        if (parent[y] === -2) {
          parent[y] = queue[q];
          queue.push(y);
        }
  }
  return parent;
}

/** Same rule as the backend's ComputeGraphReconstruction.cpp. */
export function skeleton(delta: number): { parent: Int32Array; seeds: Seed[] } {
  const parent = flow(delta);
  const path = (s: number) => {
    const out = [s];
    while (parent[out[out.length - 1]] >= 0) out.push(parent[out[out.length - 1]]);
    return out;
  };
  const seeds = EDGES.filter((e) => e.pers > delta).map((edge): Seed => ({ edge, paths: [path(edge.u), path(edge.v)] }));
  return { parent, seeds };
}

export function skeletonEdges(seeds: Seed[]): [number, number][] {
  const seen = new Map<number, [number, number]>();
  const add = (a: number, b: number) => seen.set(Math.min(a, b) * N + Math.max(a, b), [a, b]);
  for (const s of seeds) {
    add(s.edge.u, s.edge.v);
    for (const p of s.paths) for (let i = 1; i < p.length; i++) add(p[i - 1], p[i]);
  }
  return [...seen.values()];
}

/** Edges of the skeleton that lie on a loop: what is left after peeling off every dangling branch. */
export function loopEdges(edges: [number, number][]): Set<number> {
  const deg = new Map<number, number>();
  const alive = new Set(edges.map((_, i) => i));
  for (const [a, b] of edges) {
    deg.set(a, (deg.get(a) ?? 0) + 1);
    deg.set(b, (deg.get(b) ?? 0) + 1);
  }
  for (let changed = true; changed; ) {
    changed = false;
    for (const i of alive) {
      const [a, b] = edges[i];
      if (deg.get(a) === 1 || deg.get(b) === 1) {
        alive.delete(i);
        deg.set(a, (deg.get(a) ?? 0) - 1);
        deg.set(b, (deg.get(b) ?? 0) - 1);
        changed = true;
      }
    }
  }
  return alive;
}

export const INK = "#18181b";
export const BLUE = "#1f78b4";
export const RED = "#d62728";
export const MUTED = "#a1a1aa";
export const FAINT = "#d4d4d8";

export const BOX = { x0: -2.9, x1: 3.75, y0: -1.5, y1: 1.95 };
export const ASPECT = (BOX.x1 - BOX.x0) / (BOX.y1 - BOX.y0);

export interface View {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  /** Pixels per data unit. */
  s: number;
  /** Phone width: figures switch to shorter labels. */
  narrow: boolean;
  x: (i: number) => number;
  y: (i: number) => number;
  wx: (x: number) => number;
  wy: (y: number) => number;
  font: (px: number, weight?: number) => string;
}

export function makeView(ctx: CanvasRenderingContext2D, w: number, h: number, family: string): View {
  const s = w / (BOX.x1 - BOX.x0);
  const wx = (x: number) => (x - BOX.x0) * s;
  const wy = (y: number) => (BOX.y1 - y) * s;
  return { ctx, w, h, s, narrow: w < 520, wx, wy, x: (i) => wx(P[i][0]), y: (i) => wy(P[i][1]), font: (px, weight = 400) => `${weight} ${px}px ${family}` };
}

export function segments(v: View, pairs: Iterable<readonly [number, number]>, color: string, width: number): void {
  const { ctx } = v;
  ctx.beginPath();
  for (const [a, b] of pairs) {
    ctx.moveTo(v.x(a), v.y(a));
    ctx.lineTo(v.x(b), v.y(b));
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.stroke();
}

export function dots(v: View, idx: Iterable<number>, r: number, fill: string, ring?: string): void {
  const { ctx } = v;
  ctx.beginPath();
  for (const i of idx) {
    ctx.moveTo(v.x(i) + r, v.y(i));
    ctx.arc(v.x(i), v.y(i), r, 0, 2 * Math.PI);
  }
  ctx.fillStyle = fill;
  ctx.fill();
  if (ring) {
    ctx.strokeStyle = ring;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

interface LabelOptions {
  color?: string;
  size?: number;
  weight?: number;
  /** Data point the label refers to, joined to it by a thin leader line. */
  to?: [number, number];
}

/** Text centred at data coordinates, on a white halo so it stays legible over the drawing, nudged to stay inside the canvas. */
export function label(v: View, text: string, x: number, y: number, o: LabelOptions = {}): void {
  const { ctx } = v;
  const size = o.size ?? Math.max(11, Math.min(14, v.w / 62));
  const lines = text.split("\n");
  ctx.font = v.font(size, o.weight ?? 500);
  const half = Math.max(...lines.map((t) => ctx.measureText(t).width)) / 2 + 4;
  const px = Math.min(Math.max(v.wx(x), half), v.w - half);
  const py = Math.min(Math.max(v.wy(y), size * (1.25 * (lines.length - 1) + 1) + 2), v.h - 5);
  if (o.to) {
    const tx = v.wx(o.to[0]);
    const ty = v.wy(o.to[1]);
    const d = Math.hypot(tx - px, ty - py);
    const gap = size * 0.9;
    if (d > gap + 4) {
      ctx.beginPath();
      ctx.moveTo(px + ((tx - px) * gap) / d, py + ((ty - py) * gap) / d - size * 0.3);
      ctx.lineTo(tx - ((tx - px) * 5) / d, ty - ((ty - py) * 5) / d);
      ctx.strokeStyle = o.color ?? "#52525b";
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.lineJoin = "round";
  lines.forEach((t, i) => {
    const ly = py + (i - (lines.length - 1)) * size * 1.25;
    ctx.strokeStyle = "rgba(255,255,255,0.92)";
    ctx.lineWidth = 3.5;
    ctx.strokeText(t, px, ly);
    ctx.fillStyle = o.color ?? "#3f3f46";
    ctx.fillText(t, px, ly);
  });
}

interface ComplexOptions {
  /** Colour simplices by what they do to the homology instead of drawing them all alike. */
  roles?: boolean;
}

/** The complex at filtration value alpha: filled triangles, edges, then vertices. */
export function drawComplex(v: View, alpha: number, o: ComplexOptions = {}): void {
  const { ctx } = v;
  ctx.beginPath();
  for (const [a, b, c, at] of TRIS) {
    if (at > alpha) break;
    ctx.moveTo(v.x(a), v.y(a));
    ctx.lineTo(v.x(b), v.y(b));
    ctx.lineTo(v.x(c), v.y(c));
    ctx.closePath();
  }
  ctx.fillStyle = "rgba(113,113,122,0.2)";
  ctx.fill();

  const entered = EDGES.filter((e) => e.alpha <= alpha);
  const ends = (e: Edge) => [e.u, e.v] as const;
  if (!o.roles) {
    segments(v, entered.map(ends), "rgba(39,39,42,0.5)", 0.6);
  } else {
    const alive = (e: Edge) => e.kind !== NEGATIVE && e.alpha + e.pers > alpha;
    segments(v, entered.filter((e) => e.kind !== NEGATIVE && !alive(e)).map(ends), "rgba(39,39,42,0.3)", 0.6);
    segments(v, entered.filter((e) => e.kind === NEGATIVE).map(ends), BLUE, 1.2);
    segments(v, entered.filter(alive).map(ends), RED, 2.4);
  }

  const all = Array.from({ length: N }, (_, i) => i);
  dots(v, all.filter((i) => W[i] > alpha), 1.6, FAINT);
  dots(v, all.filter((i) => W[i] <= alpha), 2, INK);
  if (o.roles) dots(v, all.filter((i) => W[i] <= alpha && MERGED_AT[i] > alpha), 3.6, BLUE, "#fff");
}

/** The flow of a cancelled forest: one arrow per cancelled pair, pointing to the peak. */
export function drawFlow(v: View, parent: Int32Array, color: string, width: number, heads = true): void {
  const { ctx } = v;
  const pairs: [number, number][] = [];
  parent.forEach((p, i) => p >= 0 && pairs.push([i, p]));
  segments(v, pairs, color, width);
  if (!heads) return;
  ctx.beginPath();
  for (const [a, b] of pairs) {
    const dx = v.x(b) - v.x(a);
    const dy = v.y(b) - v.y(a);
    const d = Math.hypot(dx, dy);
    if (d < 9) continue;
    const mx = v.x(a) + dx * 0.62;
    const my = v.y(a) + dy * 0.62;
    const ux = (dx / d) * 4;
    const uy = (dy / d) * 4;
    ctx.moveTo(mx - ux - uy * 0.7, my - uy + ux * 0.7);
    ctx.lineTo(mx, my);
    ctx.lineTo(mx - ux + uy * 0.7, my - uy - ux * 0.7);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.stroke();
}

export const fmt = (x: number, digits = 2) => x.toFixed(digits);
