import type { Anchor, Pt } from './engine';
import { arrowSvg, DEFAULT_W, frame, sceneViewBox, usesAnatomy, type Scene, type SceneMuscles } from './scene';

/** Full cycle length: start → end → start. */
const CYCLE_MS = 3000;

/** 0 → 1 → 0 over one cycle, pausing briefly at each end, with smooth easing. */
export function cycleT(ms: number): number {
  const u = (ms % CYCLE_MS) / CYCLE_MS;
  const ease = (x: number) => (1 - Math.cos(Math.PI * x)) / 2;
  if (u < 0.1) return 0;
  if (u < 0.5) return ease((u - 0.1) / 0.4);
  if (u < 0.6) return 1;
  return 1 - ease((u - 0.6) / 0.4);
}

/** One whole breath for "flow" scenes: 0 → 1 → 0. */
const FLOW_CYCLE_MS = 7000;

/** Timing for "flow" scenes: a slow, even swing between the two positions, never stopping. */
export function flowT(ms: number): number {
  return (1 - Math.cos((2 * Math.PI * (ms % FLOW_CYCLE_MS)) / FLOW_CYCLE_MS)) / 2;
}

/** Stretch-and-hold loop: rest → slow ease into the stretch → long hold with breathing → slow ease out. */
const HOLD_CYCLE_MS = 11000;
const REST_MS = 700;
const IN_MS = 2600;
const OUT_MS = 2400;
const BREATH_MS = 3200;
/** How far the pose eases back on each out-breath (fraction of the whole movement). */
const BREATH_DEPTH = 0.045;

/**
 * Timing for "hold" scenes: 0 at rest, eases slowly to 1, then stays near 1 for most
 * of the loop – easing back a little and in again with each breath – and finally
 * eases slowly back to 0. No repetitive pumping.
 */
export function holdT(ms: number): number {
  const u = ms % HOLD_CYCLE_MS;
  const ease = (x: number) => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, x)))) / 2;
  const holdStart = REST_MS + IN_MS;
  const holdEnd = HOLD_CYCLE_MS - OUT_MS;
  if (u < REST_MS) return 0;
  if (u < holdStart) return ease((u - REST_MS) / IN_MS);
  if (u < holdEnd) {
    // Whole number of breaths so the hold starts and ends exactly at 1.
    const n = Math.max(1, Math.round((holdEnd - holdStart) / BREATH_MS));
    const phase = ((u - holdStart) / (holdEnd - holdStart)) * n;
    return 1 - BREATH_DEPTH * (1 - Math.cos(2 * Math.PI * phase)) * 0.5;
  }
  return 1 - ease((u - holdEnd) / OUT_MS);
}

/** Length of each part of the contract–relax (PNF) loop, in ms. The push is the real 6 seconds. */
const PNF = { rest: 600, raise: 3000, push: 6000, relax: 2000, higher: 2600, hold: 4800, lower: 2400 };
const PNF_CYCLE_MS = Object.values(PNF).reduce((a, b) => a + b, 0);
/** t at the first point of stretch; t = 1 is a little further. */
const PNF_FIRST = 0.8;

/** What the animation shows at one instant. */
export interface Moment {
  t: number;
  /** How hard the stretched muscle is contracting (0–1). */
  effort: number;
  /** Index into scene.phases; −1 = no caption. */
  phase: number;
}

/** Contract–relax: raise → push (the leg does NOT move, only the effort changes) → relax → a little higher, hold → lower. */
export function pnfAt(ms: number): Moment {
  let u = ms % PNF_CYCLE_MS;
  const ease = (x: number) => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, x)))) / 2;
  if (u < PNF.rest) return { t: 0, effort: 0, phase: 0 };
  if ((u -= PNF.rest) < PNF.raise) return { t: PNF_FIRST * ease(u / PNF.raise), effort: 0, phase: 0 };
  if ((u -= PNF.raise) < PNF.push) return { t: PNF_FIRST, effort: ease(u / 900) * ease((PNF.push - u) / 900), phase: 1 };
  if ((u -= PNF.push) < PNF.relax) return { t: PNF_FIRST, effort: 0, phase: 2 };
  if ((u -= PNF.relax) < PNF.higher) return { t: PNF_FIRST + (1 - PNF_FIRST) * ease(u / PNF.higher), effort: 0, phase: 3 };
  if ((u -= PNF.higher) < PNF.hold) return { t: 1 - 0.03 * (1 - Math.cos((4 * Math.PI * u) / PNF.hold)) * 0.5, effort: 0, phase: 3 };
  return { t: 1 - ease((u - PNF.hold) / PNF.lower), effort: 0, phase: -1 };
}

export interface DemoLabel {
  /** Muscle id. */
  id: string;
  level: 'primary' | 'secondary' | 'fascia';
  /** Name in the current language, and in the other language. */
  title: string;
  sub: string;
  /** "Primary" / "主要" etc. */
  levelText: string;
}

/** Everything needed to draw one stretch demo. */
export interface Demo {
  scene: Scene;
  muscles: SceneMuscles;
  labels: DemoLabel[];
  /** Caption for the movement arrow, in the current language. */
  arrowText: string;
  /** Captions of scene.phases, in the current language. */
  phaseText?: string[];
  /** Names of the equipment, in the order of scene.gear (zh and en together). */
  gearText?: string[];
  /** Accessible description. */
  aria: string;
}

const ROW_H = 30;
const BOX_H = 25;
/** Room for the number at the start of a label. */
const BADGE = 13;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const r1 = (n: number) => Math.round(n * 10) / 10;
/** Rough text width: CJK glyphs are square, Latin ones a little over half as wide. */
const textW = (s: string, size: number) => [...s].reduce((w, ch) => w + (ch.charCodeAt(0) > 0x2e7f ? size : size * 0.56), 0);

interface Box extends DemoLabel {
  /** Number shown on the label and on its muscle (anatomy style). */
  n?: number;
  x: number;
  y: number;
  w: number;
}

/** Put label boxes in rows above the picture, each as close as possible to its muscle. */
function layoutLabels(demo: Demo, anchors: Record<string, Pt>, w: number, top: number): { boxes: Box[]; band: number } {
  const items = demo.labels
    .filter((l) => anchors[l.id])
    .map((l) => ({
      ...l,
      ax: anchors[l.id].x,
      // textW overestimates long Latin names, so never let a box get wider than the picture.
      w: Math.min(w - 6, Math.max(textW(l.title, 9.5) + textW(l.levelText, 6.5) + 14, textW(l.sub, 7.2)) + 10),
    }))
    .sort((a, b) => a.ax - b.ax);
  if (!items.length) return { boxes: [], band: 0 };
  const total = items.reduce((sum, i) => sum + i.w + 4, 0);
  const wanted = Math.max(1, Math.ceil(total / (w - 6)));
  let lines = Array.from({ length: wanted }, (_, r) => items.filter((_, i) => i % wanted === r));
  const width = (line: typeof items) => line.reduce((sum, i) => sum + i.w + 4, -4);
  const fits = (line: typeof items) => width(line) <= w - 6;
  if (!lines.every(fits)) {
    // Too wide together: regroup, widest first, each into the emptiest row with room for it.
    lines = [];
    for (const it of [...items].sort((a, b) => b.w - a.w)) {
      const line = lines.filter((l) => fits([...l, it])).sort((a, b) => width(a) - width(b))[0];
      if (line) line.push(it);
      else lines.push([it]);
    }
    for (const l of lines) l.sort((a, b) => a.ax - b.ax);
  }
  const rows = lines.length;
  const boxes: Box[] = [];
  for (let r = 0; r < rows; r++) {
    const row = lines[r];
    // Start centred on the muscle, then push apart and keep inside the picture.
    const want = row.map((i) => i.ax - i.w / 2);
    const xs = [...want];
    const spread = () => {
      for (let i = 0; i < row.length; i++) xs[i] = Math.max(i ? xs[i - 1] + row[i - 1].w + 4 : 3, xs[i]);
      for (let i = row.length - 1; i >= 0; i--) xs[i] = Math.min(i < row.length - 1 ? xs[i + 1] - row[i].w - 4 : w - 3 - row[i].w, xs[i]);
    };
    spread();
    // Pushing boxes apart drifts the group to the right; slide it back so it sits over its muscles.
    const drift = xs.reduce((sum, x, i) => sum + (x - want[i]), 0) / row.length;
    for (let i = 0; i < row.length; i++) xs[i] -= drift;
    spread();
    row.forEach((it, i) => boxes.push({ ...it, x: xs[i], y: top - (rows - r) * ROW_H + 2 }));
  }
  return { boxes, band: rows * ROW_H + 2 };
}

/** Anatomy style: numbered labels in rows above the picture, in order (no lines to the muscles). */
function layoutNumbered(demo: Demo, anchors: Record<string, Anchor>, w: number, top: number): { boxes: Box[]; band: number } {
  const rows: Omit<Box, 'x' | 'y'>[][] = [];
  const width = (row: { w: number }[]) => row.reduce((sum, b) => sum + b.w + 4, -4);
  demo.labels
    .filter((l) => anchors[l.id])
    .forEach((l, i) => {
      const box = { ...l, n: i + 1, w: Math.min(w - 6, Math.max(textW(l.title, 9.5) + textW(l.levelText, 6.5) + 14, textW(l.sub, 7.2)) + BADGE + 10) };
      const row = rows[rows.length - 1];
      if (row && width([...row, box]) <= w - 6) row.push(box);
      else rows.push([box]);
    });
  const boxes = rows.flatMap((row, r) => {
    let x = (w - width(row)) / 2;
    return row.map((b) => {
      const placed = { ...b, x, y: top - (rows.length - r) * ROW_H + 2 };
      x += b.w + 4;
      return placed;
    });
  });
  return { boxes, band: rows.length ? rows.length * ROW_H + 2 : 0 };
}

const numberSvg = (b: Box, x: number, y: number): string =>
  `<g class="demo-num demo-num-${b.level}"><circle cx="${r1(x)}" cy="${r1(y)}" r="5.4"/><text x="${r1(x)}" y="${r1(y + 2.8)}" text-anchor="middle">${b.n}</text></g>`;

/** Point at fraction f along a muscle's belly. */
const along = (a: Anchor, f: number): Pt => a.track?.[Math.round(f * (a.track.length - 1))] ?? a;

/**
 * Choose where along each muscle its number goes: the middle if possible, otherwise further up or
 * down so that neighbouring numbers don't touch, at the start and at the end of the movement.
 */
function chooseSpots(demo: Demo, boxes: Box[]): Record<string, number> {
  const ends = [0, 1].map((t) => frame(demo.scene, t, demo.muscles).anchors);
  const out: Record<string, number> = {};
  const gap = (id: string, f: number): number =>
    Math.min(
      99,
      ...ends.flatMap((an) =>
        Object.entries(out).map(([other, g]) => {
          const p = along(an[id], f);
          const q = along(an[other], g);
          return Math.hypot(p.x - q.x, p.y - q.y);
        }),
      ),
    );
  for (const { id } of boxes) {
    const fixed = demo.scene.spots?.[id]?.[0];
    const options = fixed !== undefined ? [fixed] : [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82];
    out[id] = options.find((f) => gap(id, f) >= 13) ?? options.reduce((a, b) => (gap(id, b) > gap(id, a) ? b : a));
  }
  return out;
}

/** The numbers on the muscles. */
const markers = (demo: Demo, boxes: Box[], anchors: Record<string, Anchor>, spots: Record<string, number>): string =>
  boxes
    .map((b) => {
      if (!anchors[b.id]) return '';
      const p = along(anchors[b.id], spots[b.id] ?? 0.5);
      const [, dx, dy] = demo.scene.spots?.[b.id] ?? [0, 0, 0];
      const tick =
        dx || dy
          ? `<g class="demo-tick demo-num-${b.level}"><path d="M${r1(p.x)} ${r1(p.y)}l${dx} ${dy}"/><circle cx="${r1(p.x)}" cy="${r1(p.y)}" r="1.5"/></g>`
          : '';
      return tick + numberSvg(b, p.x + dx, p.y + dy);
    })
    .join('');

function boxSvg(b: Box): string {
  const tx = b.x + 5 + (b.n ? BADGE : 0);
  const pillW = textW(b.levelText, 6.5) + 6;
  return (
    `<g class="demo-label demo-label-${b.level}">` +
    `<rect class="demo-label-box" x="${r1(b.x)}" y="${r1(b.y)}" width="${r1(b.w)}" height="${BOX_H}" rx="5"/>` +
    `<text class="demo-label-title" x="${r1(tx)}" y="${r1(b.y + 11)}">${esc(b.title)}</text>` +
    `<rect class="demo-label-pill" x="${r1(b.x + b.w - pillW - 4)}" y="${r1(b.y + 3.5)}" width="${r1(pillW)}" height="9.5" rx="4.75"/>` +
    `<text class="demo-label-level" x="${r1(b.x + b.w - pillW / 2 - 4)}" y="${r1(b.y + 10.6)}" text-anchor="middle">${esc(b.levelText)}</text>` +
    `<text class="demo-label-sub" x="${r1(tx)}" y="${r1(b.y + 20.5)}">${esc(b.sub)}</text>` +
    (b.n ? numberSvg(b, b.x + 10, b.y + BOX_H / 2) : '') +
    `</g>`
  );
}

/** Small name tags on the equipment in the picture. */
const gearSvg = (demo: Demo): string =>
  (demo.scene.gear ?? [])
    .map(([x, y], i) => {
      const text = demo.gearText?.[i];
      if (!text) return '';
      const w = textW(text, 7) + 10;
      return `<g class="demo-gear"><rect x="${r1(x - w / 2)}" y="${r1(y - 6)}" width="${r1(w)}" height="12" rx="3"/><text x="${r1(x)}" y="${r1(y + 2.5)}" text-anchor="middle">${esc(text)}</text></g>`;
    })
    .join('');

const leaders = (boxes: Box[], anchors: Record<string, Pt>): string =>
  boxes
    .map((b) => {
      const a = anchors[b.id];
      if (!a) return '';
      const x = Math.max(b.x + 6, Math.min(b.x + b.w - 6, a.x));
      return (
        `<path class="demo-leader demo-leader-${b.level}" d="M${r1(x)} ${r1(b.y + BOX_H)}L${r1(a.x)} ${r1(a.y)}"/>` +
        `<circle class="demo-leader-dot demo-leader-${b.level}" cx="${r1(a.x)}" cy="${r1(a.y)}" r="2"/>`
      );
    })
    .join('');

interface Prepared {
  open: string;
  /** What ties the labels to the muscles in one frame: numbers (anatomy style) or leader lines. */
  pointers: (anchors: Record<string, Anchor>) => string;
  staticSvg: string;
  /** Top of the picture, just below the labels. */
  top: number;
}

/** Numbered caption of the current phase, in the top left corner of the picture. */
function phaseSvg(demo: Demo, phase: number, top: number): string {
  const text = demo.phaseText?.[phase];
  return text ? `<text class="demo-arrow-text" x="8" y="${r1(top + 16)}">${phase + 1}. ${esc(text)}</text>` : '';
}

function prepare(demo: Demo): Prepared {
  const w = demo.scene.w ?? DEFAULT_W;
  const vb = sceneViewBox(demo.scene);
  const numbered = usesAnatomy(demo.scene, demo.muscles);
  const { boxes, band } = (numbered ? layoutNumbered : layoutLabels)(demo, frame(demo.scene, 1, demo.muscles).anchors, w, vb.y);
  const spots = numbered ? chooseSpots(demo, boxes) : {};
  return {
    open: `<svg class="demo-svg" viewBox="0 ${vb.y - band} ${w} ${vb.h + band}" role="img" aria-label="${esc(demo.aria)}">`,
    pointers: (anchors) => (numbered ? markers(demo, boxes, anchors, spots) : leaders(boxes, anchors)),
    staticSvg: gearSvg(demo) + arrowSvg(demo.scene, esc(demo.arrowText)) + boxes.map(boxSvg).join(''),
    top: vb.y,
  };
}

const lastPhaseOf = (demo: Demo): number => (demo.phaseText?.length ?? 0) - 1;

/** A complete, static SVG of the demo at time t (used by the dev gallery). */
export function svgFor(demo: Demo, t: number): string {
  const pre = prepare(demo);
  const fr = frame(demo.scene, t, demo.muscles);
  return `${pre.open}<g>${fr.svg}</g><g>${pre.pointers(fr.anchors)}</g>${pre.staticSvg}${phaseSvg(demo, lastPhaseOf(demo), pre.top)}</svg>`;
}

/**
 * Show the demo in el. Animates between start and end poses, or shows the end
 * pose only when the phone's "Reduce Motion" setting is on.
 * Returns a function that stops the animation.
 */
export function mountDemo(el: HTMLElement, demo: Demo): () => void {
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pre = prepare(demo);
  el.innerHTML = `${pre.open}<g data-frame></g><g data-leaders></g>${pre.staticSvg}<g data-phase></g></svg>`;
  const frameG = el.querySelector<SVGGElement>('[data-frame]')!;
  const leaderG = el.querySelector<SVGGElement>('[data-leaders]')!;
  const phaseG = el.querySelector<SVGGElement>('[data-phase]')!;
  let raf = 0;
  let last = -1;
  let lastEffort = 0;
  let lastPhase = -1;
  let start = 0;

  const paint = ({ t, effort, phase }: Moment) => {
    const fr = frame(demo.scene, t, demo.muscles, effort);
    frameG.innerHTML = fr.svg;
    leaderG.innerHTML = pre.pointers(fr.anchors);
    if (phase !== lastPhase) phaseG.innerHTML = phaseSvg(demo, phase, pre.top);
    last = t;
    lastEffort = effort;
    lastPhase = phase;
  };

  const simple = demo.scene.timing === 'hold' ? holdT : demo.scene.timing === 'flow' ? flowT : cycleT;
  const timing = demo.scene.timing === 'pnf' ? pnfAt : (ms: number): Moment => ({ t: simple(ms), effort: 0, phase: -1 });
  const loop = (now: number) => {
    if (!start) start = now;
    const m = timing(now - start);
    if (Math.abs(m.t - last) > 0.003 || Math.abs(m.effort - lastEffort) > 0.02 || m.phase !== lastPhase) paint(m);
    raf = requestAnimationFrame(loop);
  };

  const apply = () => {
    cancelAnimationFrame(raf);
    if (mq.matches) {
      paint({ t: 1, effort: 0, phase: lastPhaseOf(demo) });
      el.dataset.motion = 'reduced';
    } else {
      el.dataset.motion = 'on';
      start = 0;
      last = -1;
      raf = requestAnimationFrame(loop);
    }
  };
  apply();
  mq.addEventListener('change', apply);

  return () => {
    cancelAnimationFrame(raf);
    mq.removeEventListener('change', apply);
  };
}
