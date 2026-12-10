/**
 * Anatomical ("écorché") drawing of the whole figure, seen from the side (lateral view).
 *
 * Used for the hamstring stretch demos. The body is a soft grey figure with only a
 * hint of each muscle's shape; the target muscles alone get full detail (fibres,
 * tendons, outlines) in red (primary) or orange (secondary).
 *
 * Every muscle runs from its real origin to its real insertion, so when a joint
 * moves the muscle visibly lengthens (and gets a little thinner, as a stretched
 * muscle does):
 *
 *  - Hamstrings start on the ischial tuberosity (sit bone) on the PELVIS and end
 *    below the knee on the SHIN. Flexing the hip or straightening the knee pulls
 *    the two ends apart, so they stretch in a straight-leg raise or a forward fold.
 *      · Biceps femoris – lateral; long head from the sit bone, short head from the
 *        back of the femur (linea aspera); both end on the head of the fibula.
 *      · Semitendinosus – medial; belly in the upper half, long tendon ending on the
 *        inner shin (pes anserinus).
 *      · Semimembranosus – medial and deeper; ends on the back of the inner tibia.
 *  - Gastrocnemius starts just ABOVE the knee (femoral condyles) and ends on the
 *    heel (Achilles tendon), so it is stretched by a straight knee + foot pulled up.
 *  - Quadriceps end on the kneecap and, through its tendon, on the front of the shin, so
 *    bending the knee stretches all of them.
 *      · Rectus femoris – starts on the PELVIS (above the hip joint), so it is also
 *        stretched by taking the thigh back or tucking the tailbone.
 *      · Vastus lateralis – the outer quad; starts on the femur, so only the knee matters.
 *  - Hip flexors (psoas major from the lower spine, iliacus from inside the pelvis) end at
 *    the top of the femur. They are deep, so they are drawn only when they are a target.
 *  - Gluteus maximus runs from the back of the pelvis/sacrum to the upper femur.
 *
 * Simplified and not to scale. Sources for origins/insertions: StatPearls
 * "Anatomy, Bony Pelvis and Lower Limb, Thigh Posterior Compartment",
 * Kenhub "Posterior thigh muscles", Gray's Anatomy (1918).
 *
 * Units are the figure's units (≈ cm; the thigh is 43 long).
 */
import type { Anchor, MuscleLevel, Pt } from './engine';

/** Everything the anatomy layer needs from the engine's built figure. */
export interface FigureGeom {
  joints: Record<string, Pt>;
  spine: { pts: Pt[]; dirs: Pt[]; front: number[]; back: number[] };
  /** Radii [start, end] of each segment type. */
  r: { thigh: [number, number]; shin: [number, number]; upperArm: [number, number]; forearm: [number, number] };
  /** Outline paths from the engine, reused as the deep-tissue base. */
  torsoD: string;
  neckD: string;
  /** Head silhouette (skull + nose) as ready-made SVG with class "anat-skin". */
  headSvg: string;
  handD: { R: string; L: string };
  footD: { R: string; L: string };
}

export interface AnatomyParts {
  legR: string;
  legL: string;
  armR: string;
  armL: string;
  torso: string;
  head: string;
  /** Centre of each highlighted muscle, by muscle id (and "hamstrings" for the group). */
  anchors: Record<string, Anchor>;
}

/** Muscles this layer draws itself; ordinary overlays are skipped for them. */
export const ANATOMY_MUSCLES = new Set([
  'hamstrings',
  'biceps-femoris',
  'semitendinosus',
  'semimembranosus',
  'gastrocnemius',
  'soleus',
  'gluteus-maximus',
  'quadriceps',
  'rectus-femoris',
  'vastus-lateralis',
  'vastus-medialis',
  'vastus-intermedius',
  'hip-flexors',
  'iliacus',
  'psoas-major',
  'tibialis-anterior',
  'it-band',
  'erector-spinae',
  'latissimus-dorsi',
  'pectoralis-major',
  'abdominals',
  'obliques',
  'upper-trapezius',
  'anterior-deltoid',
  'posterior-deltoid',
  'biceps',
  'triceps',
  'forearm-flexors',
]);

const HAMSTRING_PARTS = ['biceps-femoris', 'semitendinosus', 'semimembranosus'];
/**
 * Muscle groups and their muscles drawn here: a group's tag colours them all. The group's
 * own number goes on the first one, which is the easiest to see from the side.
 */
const GROUPS: Record<string, string[]> = {
  hamstrings: HAMSTRING_PARTS,
  quadriceps: ['vastus-lateralis', 'rectus-femoris'],
  'hip-flexors': ['psoas-major', 'iliacus'],
};
const groupOf = (id: string) => Object.keys(GROUPS).find((g) => GROUPS[g].includes(id));
/** Muscles that, when highlighted, switch a demo to this anatomical style. */
export const ANATOMY_TRIGGERS = new Set(['hamstrings', ...HAMSTRING_PARTS]);

// ---------- vector helpers ----------

const add = (p: Pt, v: Pt, k = 1): Pt => ({ x: p.x + v.x * k, y: p.y + v.y * k });
const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
const len = (v: Pt) => Math.hypot(v.x, v.y);
const unit = (v: Pt): Pt => {
  const l = len(v) || 1;
  return { x: v.x / l, y: v.y / l };
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpPt = (a: Pt, b: Pt, t: number): Pt => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
/** Same convention as the engine: the "front" of a limb pointing along d. */
const frontOf = (d: Pt, sign: number): Pt => ({ x: d.y * sign, y: -d.x * sign });
const f1 = (n: number) => Math.round(n * 10) / 10;
const poly = (pts: Pt[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${f1(p.x)} ${f1(p.y)}`).join('');
/** Light comes from the upper left; shading falls on the opposite side. */
const LIGHT = unit({ x: -0.45, y: -1 });

// ---------- curves ----------

/** Catmull-Rom sample of an open curve through pts. */
function sampleCurve(pts: Pt[], n: number): Pt[] {
  const out: Pt[] = [];
  const segs = pts.length - 1;
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * segs;
    const k = Math.min(segs - 1, Math.floor(s));
    const t = s - k;
    const p0 = pts[Math.max(0, k - 1)];
    const p1 = pts[k];
    const p2 = pts[k + 1];
    const p3 = pts[Math.min(pts.length - 1, k + 2)];
    const t2 = t * t;
    const t3 = t2 * t;
    const c = (a: number, b: number, c2: number, d: number) =>
      0.5 * (2 * b + (-a + c2) * t + (2 * a - 5 * b + 4 * c2 - d) * t2 + (-a + 3 * b - 3 * c2 + d) * t3);
    out.push({ x: c(p0.x, p1.x, p2.x, p3.x), y: c(p0.y, p1.y, p2.y, p3.y) });
  }
  return out;
}

function polyLength(pts: Pt[]): number {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += len(sub(pts[i], pts[i - 1]));
  return l;
}

function smoothClosed(pts: Pt[]): string {
  const n = pts.length;
  let d = `M${f1(pts[0].x)} ${f1(pts[0].y)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += `C${f1(c1.x)} ${f1(c1.y)} ${f1(c2.x)} ${f1(c2.y)} ${f1(p2.x)} ${f1(p2.y)}`;
  }
  return d + 'Z';
}

export function capsulePath(a: Pt, b: Pt, ra: number, rb: number): string {
  const d = sub(b, a);
  const l = len(d) || 0.001;
  const ux = d.x / l;
  const uy = d.y / l;
  const s = Math.max(-1, Math.min(1, (ra - rb) / l));
  const c = Math.sqrt(1 - s * s);
  const n1 = { x: -uy * c + ux * s, y: ux * c + uy * s };
  const n2 = { x: uy * c + ux * s, y: -ux * c + uy * s };
  const a1 = add(a, n1, ra);
  const b1 = add(b, n1, rb);
  const b2 = add(b, n2, rb);
  const a2 = add(a, n2, ra);
  return (
    `M${f1(a1.x)} ${f1(a1.y)}L${f1(b1.x)} ${f1(b1.y)}` +
    `A${f1(rb)} ${f1(rb)} 0 0 0 ${f1(b2.x)} ${f1(b2.y)}` +
    `L${f1(a2.x)} ${f1(a2.y)}` +
    `A${f1(ra)} ${f1(ra)} 0 1 0 ${f1(a1.x)} ${f1(a1.y)}Z`
  );
}

// ---------- muscle shapes ----------

export interface MuscleSpec {
  /** Muscle id used for colour and labels ("" = context muscle without an id). */
  id: string;
  /** Origin → via points → insertion. */
  path: Pt[];
  /** Half-width of the belly. */
  w: number;
  /** Where the fleshy belly starts and ends along the path (0–1); the rest is tendon. */
  belly: [number, number];
  /** Where the belly is widest (0–1 within the belly). */
  peak?: number;
  /** Path length in the neutral standing pose, to show lengthening. */
  rest?: number;
  /** Draw lines across the belly (e.g. the "six-pack" of the rectus abdominis). */
  bands?: number[];
}

export interface Fan {
  id: string;
  /** Points along the origin, and the matching points along the insertion. */
  origin: Pt[];
  insertion: Pt[];
  /** Draw the insertion as a tendon line. */
  tendon?: boolean;
}

export interface Drawn {
  svg: string;
  anchor: Anchor;
}

const SAMPLES = 36;

/** Width profile along the muscle: thin tendon, then a smooth fusiform belly. */
function widthAt(t: number, spec: MuscleSpec, w: number): number {
  const [a, b] = spec.belly;
  const tendon = 0.55;
  if (t <= a || t >= b) return tendon;
  const x = (t - a) / (b - a);
  const pk = spec.peak ?? 0.5;
  const s = x < pk ? x / pk : (1 - x) / (1 - pk);
  return tendon + (w - tendon) * Math.pow(Math.sin((s * Math.PI) / 2), 0.8);
}

/** A highlighted muscle's anchor: its middle, plus the whole line so a marker can slide along it. */
const trackAnchor = (track: Pt[]): Anchor => ({ ...track[Math.floor(track.length / 2)], track });
const isPlain = (cls: string) => cls.includes('anat-neutral');
const plainSvg = (cls: string, d: string, shade: string) => `<g class="${cls}"><path class="anat-belly" d="${d}"/><path class="anat-shade" d="${shade}"/></g>`;

export function muscleSvg(spec: MuscleSpec, cls: string): Drawn {
  const mid = sampleCurve(spec.path, SAMPLES);
  const L = polyLength(mid);
  // A stretched muscle gets longer and thinner (roughly constant volume).
  const thin = spec.rest ? Math.max(0.68, Math.min(1.12, Math.sqrt(spec.rest / L))) : 1;
  const w = spec.w * thin;
  const left: Pt[] = [];
  const right: Pt[] = [];
  const normals: Pt[] = [];
  let lightDot = 0;
  mid.forEach((p, i) => {
    const a = mid[Math.max(0, i - 1)];
    const b = mid[Math.min(mid.length - 1, i + 1)];
    const t = unit(sub(b, a));
    const n = { x: -t.y, y: t.x };
    normals.push(n);
    lightDot += n.x * LIGHT.x + n.y * LIGHT.y;
    const hw = widthAt(i / SAMPLES, spec, w);
    left.push(add(p, n, hw));
    right.push(add(p, n, -hw));
  });
  const d = poly([...left, ...[...right].reverse()]) + 'Z';

  const [ba, bb] = spec.belly;
  const i0 = Math.max(0, Math.ceil(ba * SAMPLES));
  const i1 = Math.min(SAMPLES, Math.floor(bb * SAMPLES));
  // Shading: the half of the belly facing away from the light, and a highlight on the lit edge.
  const litLeft = lightDot > 0;
  const shadeEdge = (litLeft ? right : left).slice(i0, i1 + 1);
  const litEdge = (litLeft ? left : right).slice(i0 + 1, i1);
  const shade = poly([...mid.slice(i0, i1 + 1).map((p, k) => lerpPt(p, shadeEdge[k], 0.15)), ...[...shadeEdge].reverse()]) + 'Z';
  const anchor = trackAnchor(mid.slice(i0, i1 + 1));
  // Muscles that aren't a target stay plain: a soft shape, no lines.
  if (isPlain(cls)) return { svg: plainSvg(cls, d, shade), anchor };

  // Fibres: lines along the belly, following the muscle's direction.
  let fibres = '';
  if (i1 > i0 + 4) {
    for (const k of [-0.6, -0.2, 0.2, 0.6]) {
      const pts: Pt[] = [];
      for (let i = i0 + 2; i <= i1 - 2; i++) pts.push(add(mid[i], normals[i], k * widthAt(i / SAMPLES, spec, w)));
      fibres += `<path class="anat-fibre" d="${poly(pts)}"/>`;
    }
  }
  // Cross bands (tendinous intersections).
  for (const f of spec.bands ?? []) {
    const i = Math.round(f * SAMPLES);
    const hw = widthAt(f, spec, w) * 0.92;
    fibres += `<path class="anat-band" d="${poly([add(mid[i], normals[i], hw), add(mid[i], normals[i], -hw)])}"/>`;
  }

  // Tendons: the thin ends, drawn in a pale tendon colour on top.
  const tendon = (from: number, to: number) => {
    const a = Math.round(from * SAMPLES);
    const b = Math.round(to * SAMPLES);
    return b - a < 1 ? '' : `<path class="anat-tendon" d="${poly(mid.slice(a, b + 1))}"/>`;
  };
  return {
    svg:
      `<g class="${cls}"><path class="anat-belly" d="${d}"/><path class="anat-shade" d="${shade}"/>${fibres}` +
      (litEdge.length > 1 ? `<path class="anat-lit" d="${poly(litEdge)}"/>` : '') +
      `<path class="anat-edge" d="${d}"/></g>` +
      tendon(0, ba) +
      tendon(bb, 1),
    anchor,
  };
}

/** A flat fan-shaped muscle: fibres run from each origin point to the matching insertion point. */
export function fanSvg(fan: Fan, cls: string): Drawn {
  const N = 12;
  const o = sampleCurve(fan.origin, N);
  const ins = sampleCurve(fan.insertion, N);
  // The two free borders bulge a little outward, like a muscle belly.
  const border = (a: Pt, b: Pt, bulge: number): Pt[] => {
    const mid = lerpPt(a, b, 0.5);
    const n = frontOf(unit(sub(b, a)), 1);
    return sampleCurve([a, add(mid, n, bulge), b], 8).slice(1, -1);
  };
  const outline = [...o, ...border(o[N], ins[N], -1.4), ...[...ins].reverse(), ...border(ins[0], o[0], -1.1)];
  const d = smoothClosed(outline);
  // Shade the half of the fan that is lower on screen (away from the light).
  const lowerFirst = (o[0].y + ins[0].y) > (o[N].y + ins[N].y);
  const half = lowerFirst ? [0, N / 2] : [N / 2, N];
  const hs = o.slice(half[0], half[1] + 1);
  const hi = ins.slice(half[0], half[1] + 1);
  const shade = smoothClosed([...hs, ...[...hi].reverse()]);
  const anchor = trackAnchor(Array.from({ length: 11 }, (_, i) => lerpPt(o[N / 2], ins[N / 2], 0.1 + 0.08 * i)));
  if (isPlain(cls)) return { svg: plainSvg(cls, d, shade), anchor };
  let fibres = '';
  for (let k = 1; k < N; k += 2) {
    fibres += `<path class="anat-fibre" d="${poly([lerpPt(o[k], ins[k], 0.06), lerpPt(o[k], ins[k], 0.94)])}"/>`;
  }
  const tendon = fan.tendon ? `<path class="anat-tendon" d="${poly(ins)}"/>` : '';
  return {
    svg: `<g class="${cls}"><path class="anat-belly" d="${d}"/><path class="anat-shade" d="${shade}"/>${fibres}<path class="anat-edge" d="${d}"/></g>${tendon}`,
    anchor,
  };
}

// ---------- levels and drawing order ----------

export type Level = MuscleLevel | 'neutral';

export interface Job {
  id: string;
  /** Anatomical layer: lower = deeper. */
  i: number;
  draw: (cls: string) => Drawn;
}

/** Draw jobs: neutral muscles first, then secondary, then primary, so highlighted ones sit on top. */
export function drawJobs(jobs: Job[], levelOf: (id: string) => Level, anchors: Record<string, Anchor>): string {
  const order = (id: string) => ({ neutral: 0, secondary: 1, primary: 2 })[levelOf(id)];
  let svg = '';
  for (const job of [...jobs].sort((a, b) => order(a.id) - order(b.id) || a.i - b.i)) {
    const lv = levelOf(job.id);
    const r = job.draw(`anat-m anat-${lv}`);
    svg += r.svg;
    // A muscle with several parts is marked on the topmost (last drawn) one.
    if (lv !== 'neutral') anchors[job.id] = r.anchor;
  }
  return svg;
}

// ---------- the leg ----------

interface LegFrames {
  hip: Pt;
  up: Pt;
  fwd: Pt;
  knee: Pt;
  ankle: Pt;
  heel: Pt;
  toe: Pt;
  thighR: [number, number];
  shinR: [number, number];
}

/** Bony landmarks and points on the limb surfaces, from the frames. */
function legMarks(fr: LegFrames) {
  const { hip, up, fwd, knee, ankle } = fr;
  const u = unit(sub(knee, hip));
  const nT = frontOf(u, 1);
  const v = unit(sub(ankle, knee));
  const nS = frontOf(v, 1);
  const P = (o: Pt, a: Pt, ka: number, b: Pt, kb: number) => add(add(o, a, ka), b, kb);
  const rT = (f: number) => lerp(fr.thighR[0], fr.thighR[1], f);
  const rS = (f: number) => lerp(fr.shinR[0], fr.shinR[1], f);
  /** Point in the thigh: f along hip→knee, k across (+1 = front surface, −1 = back surface). */
  const thigh = (f: number, k: number) => add(lerpPt(hip, knee, f), nT, k * rT(f));
  const shin = (f: number, k: number) => add(lerpPt(knee, ankle, f), nS, k * rS(f));
  const m = {
    sitBone: P(hip, fwd, -4.6, up, -6.2), // ischial tuberosity
    aiis: P(hip, fwd, 4.2, up, 4.4),
    asis: P(hip, fwd, 6.4, up, 8.6),
    crest: P(hip, fwd, 0.5, up, 13.2),
    psis: P(hip, fwd, -6.4, up, 10.2),
    sacrum: P(hip, fwd, -8.6, up, 4.5),
    coccyx: P(hip, fwd, -8.2, up, -1.2),
    trochanter: P(hip, u, 2.2, nT, -1.4),
    lineaAspera: thigh(0.42, -0.25),
    condyleBack: P(knee, u, -3.2, nT, -2.6),
    patella: P(knee, u, -1.4, nT, 5.2),
    tibTuberosity: P(knee, v, 5, nS, 3.6),
    fibHead: P(knee, v, 3.2, nS, -2.6),
    gerdy: P(knee, v, 2.2, nS, 2),
    // Pes anserinus is on the INNER shin; from the outside it disappears behind the tibia.
    pesAnserinus: P(knee, v, 6.5, nS, -0.2),
    smInsert: P(knee, v, 2.8, nS, -0.6),
    achilles: add(fr.heel, unit(sub(ankle, fr.heel)), 1.2),
  };
  return { m, nT, thigh, shin };
}

function legSpecs(fr: LegFrames): MuscleSpec[] {
  const { m, thigh, shin } = legMarks(fr);
  return [
    // Front of the thigh
    { id: 'vastus-lateralis', path: [m.trochanter, thigh(0.35, 0.3), thigh(0.75, 0.55), m.patella], w: 5.6, belly: [0.06, 0.9], peak: 0.45 },
    { id: 'rectus-femoris', path: [m.aiis, thigh(0.3, 0.72), thigh(0.7, 0.7), m.patella, m.tibTuberosity], w: 3.7, belly: [0.08, 0.72], peak: 0.45 },
    // Hamstrings, deep to superficial
    { id: 'semimembranosus', path: [m.sitBone, thigh(0.3, -0.92), thigh(0.72, -0.95), m.smInsert], w: 3.2, belly: [0.22, 0.86], peak: 0.6 },
    { id: 'semitendinosus', path: [m.sitBone, thigh(0.28, -0.8), thigh(0.66, -0.82), shin(0.06, -0.45), m.pesAnserinus], w: 3.3, belly: [0.08, 0.55], peak: 0.4 },
    { id: 'biceps-femoris', path: [m.lineaAspera, thigh(0.66, -0.4), thigh(0.9, -0.5), m.fibHead], w: 2.6, belly: [0.08, 0.8], peak: 0.55 },
    { id: 'biceps-femoris', path: [m.sitBone, thigh(0.3, -0.55), thigh(0.68, -0.55), m.fibHead], w: 4.1, belly: [0.08, 0.82], peak: 0.45 },
    // IT band (fascia) on the outside of the thigh
    { id: 'it-band', path: [m.crest, thigh(0.15, 0.05), thigh(0.6, 0.08), m.gerdy], w: 1.3, belly: [0, 1], peak: 0.5 },
    // Back of the lower leg
    { id: 'soleus', path: [m.fibHead, shin(0.3, -0.9), shin(0.62, -0.75), m.achilles], w: 2.8, belly: [0.12, 0.72], peak: 0.55 },
    { id: 'gastrocnemius', path: [m.condyleBack, shin(0.14, -1.1), shin(0.4, -1), shin(0.72, -0.6), m.achilles], w: 4.9, belly: [0.06, 0.6], peak: 0.38 },
    // Front of the lower leg
    { id: 'tibialis-anterior', path: [m.gerdy, shin(0.3, 0.75), shin(0.8, 0.65), lerpPt(fr.ankle, fr.toe, 0.45)], w: 2.4, belly: [0.08, 0.7], peak: 0.4 },
  ];
}

/** Hip flexors: from the lower spine (psoas) and the inside of the pelvis (iliacus) to the top of the femur. */
function hipFlexors(fr: LegFrames): MuscleSpec[] {
  const { thigh } = legMarks(fr);
  const P = (up: number, fwd: number) => add(add(fr.hip, fr.up, up), fr.fwd, fwd);
  // Over the front rim of the pelvis, then back to the lesser trochanter.
  const rim = P(2.5, 5);
  const end = thigh(0.17, 0.05);
  return [
    { id: 'iliacus', path: [P(11.5, 2.5), P(7, 5), rim, end], w: 2.8, belly: [0.02, 0.82], peak: 0.4 },
    { id: 'psoas-major', path: [P(23, -2), P(13, 2), rim, end], w: 2.6, belly: [0.04, 0.86], peak: 0.5 },
  ];
}

/** Gluteus maximus: a flat fan from the back of the pelvis and sacrum to the upper femur / IT band. */
function gluteFan(fr: LegFrames): Fan {
  const { m, thigh } = legMarks(fr);
  const { hip, up, fwd } = fr;
  return {
    id: 'gluteus-maximus',
    origin: [add(add(hip, fwd, -3.6), up, 11.4), m.sacrum, m.coccyx],
    insertion: [add(m.trochanter, up, 3), thigh(0.14, -0.15), thigh(0.26, -0.7)],
    tendon: true,
  };
}

/** Neutral standing frames, used to measure each muscle's resting length. */
function neutralFrames(fr: LegFrames): LegFrames {
  const hip = { x: 0, y: 0 };
  const knee = { x: 0, y: len(sub(fr.knee, fr.hip)) };
  const ankle = { x: 0, y: knee.y + len(sub(fr.ankle, fr.knee)) };
  return { ...fr, hip, up: { x: 0, y: -1 }, fwd: { x: 1, y: 0 }, knee, ankle, heel: { x: -2.5, y: ankle.y + 3 }, toe: { x: 13, y: ankle.y + 4 } };
}

function drawLeg(fr: LegFrames, footD: string, levelOf: (id: string) => Level, anchors: Record<string, Anchor>, near: boolean, effort = 0): string {
  const rest = legSpecs(neutralFrames(fr)).map((s) => polyLength(sampleCurve(s.path, SAMPLES)));
  let svg =
    `<path class="anat-base" d="${capsulePath(fr.hip, fr.knee, fr.thighR[0], fr.thighR[1])}"/>` +
    `<path class="anat-base" d="${capsulePath(fr.knee, fr.ankle, fr.shinR[0], fr.shinR[1])}"/>` +
    `<path class="anat-skin" d="${footD}"/>`;
  const jobs: Job[] = legSpecs(fr).map((s, i) => ({ id: s.id, i, draw: (cls: string) => muscleSvg({ ...s, w: s.w * (HAMSTRING_PARTS.includes(s.id) ? 1 + 0.22 * effort : 1), rest: rest[i] }, cls) }));
  if (near) {
    // The deep hip flexors are only shown when they are a target.
    hipFlexors(fr).forEach((s, i) => {
      if (levelOf(s.id) !== 'neutral') jobs.push({ id: s.id, i: 20 + i, draw: (cls) => muscleSvg(s, cls) });
    });
    jobs.push({ id: 'gluteus-maximus', i: -1, draw: (cls) => fanSvg(gluteFan(fr), cls) });
  }
  svg += drawJobs(jobs, levelOf, anchors);
  return svg;
}

// ---------- the arm ----------

function drawArm(g: FigureGeom, side: 'R' | 'L', up: Pt, fwd: Pt, levelOf: (id: string) => Level, anchors: Record<string, Anchor>): string {
  const j = g.joints;
  const S = j[`shoulder${side}`];
  const E = j[`elbow${side}`];
  const W = j[`wrist${side}`];
  const u = unit(sub(E, S));
  const nU = frontOf(u, 1);
  const v = unit(sub(W, E));
  const nF = frontOf(v, 1);
  const rU = (f: number) => lerp(g.r.upperArm[0], g.r.upperArm[1], f);
  const rF = (f: number) => lerp(g.r.forearm[0], g.r.forearm[1], f);
  const ua = (f: number, k: number) => add(lerpPt(S, E, f), nU, k * rU(f));
  const fa = (f: number, k: number) => add(lerpPt(E, W, f), nF, k * rF(f));
  const acromion = add(S, up, 3.2);
  let svg =
    `<path class="anat-base" d="${capsulePath(S, E, g.r.upperArm[0], g.r.upperArm[1])}"/>` +
    `<path class="anat-base" d="${capsulePath(E, W, g.r.forearm[0], g.r.forearm[1])}"/>` +
    `<path class="anat-skin" d="${g.handD[side]}"/>`;
  const specs: MuscleSpec[] = [
    { id: 'triceps', path: [add(add(S, fwd, -2.6), up, -1), ua(0.35, -0.62), ua(0.78, -0.55), add(E, u, 1.2)], w: 3.4, belly: [0.12, 0.8], peak: 0.45 },
    { id: 'biceps', path: [add(add(S, fwd, 1.8), up, 1), ua(0.42, 0.55), ua(0.82, 0.55), fa(0.12, 0.35)], w: 3.2, belly: [0.22, 0.82], peak: 0.55 },
    { id: 'forearm-flexors', path: [add(E, nU, -1.5), fa(0.3, -0.45), fa(0.75, -0.3), W], w: 2.7, belly: [0.04, 0.62], peak: 0.35 },
    { id: '', path: [ua(0.8, 0.35), fa(0.25, 0.5), fa(0.7, 0.35), W], w: 2.5, belly: [0.05, 0.6], peak: 0.35 },
  ];
  const deltoid: Fan = {
    id: 'anterior-deltoid',
    origin: [add(acromion, fwd, 4), acromion, add(acromion, fwd, -4)],
    insertion: [ua(0.4, 0.35), ua(0.46, 0), ua(0.4, -0.35)],
  };
  const jobs: Job[] = [
    ...specs.map((s, i) => ({ id: s.id, i, draw: (cls: string) => muscleSvg(s, cls) })),
    { id: 'anterior-deltoid', i: 9, draw: (cls: string) => fanSvg(deltoid, cls) },
  ];
  svg += drawJobs(jobs, levelOf, anchors);
  return svg;
}

// ---------- the torso ----------

function drawTorso(g: FigureGeom, up: Pt, fwd: Pt, levelOf: (id: string) => Level, anchors: Record<string, Anchor>): string {
  const { pts, dirs, front, back } = g.spine;
  const n = pts.length - 1;
  /** Point on the trunk: f along the spine (0 = pelvis, 1 = neck), k across (+1 = front surface, −1 = back). */
  const T = (f: number, k: number): Pt => {
    const x = Math.max(0, Math.min(1, f)) * n;
    const i = Math.min(n - 1, Math.floor(x));
    const t = x - i;
    const p = lerpPt(pts[i], pts[i + 1], t);
    const w = k >= 0 ? lerp(front[i], front[i + 1], t) : lerp(back[i], back[i + 1], t);
    return add(p, frontOf(dirs[i], -1), k * w);
  };
  const j = g.joints;
  const S = j.shoulderR;
  const E = j.elbowR;
  const ua = (f: number, k: number) => add(lerpPt(S, E, f), frontOf(unit(sub(E, S)), 1), k * lerp(g.r.upperArm[0], g.r.upperArm[1], f));
  let svg = `<path class="anat-base" d="${g.torsoD}"/>`;
  const specs: MuscleSpec[] = [
    { id: 'erector-spinae', path: [T(0.02, -0.72), T(0.3, -0.8), T(0.62, -0.78), T(0.92, -0.62)], w: 2.8, belly: [0.04, 0.96], peak: 0.35 },
    { id: 'abdominals', path: [T(0.06, 0.82), T(0.3, 0.9), T(0.5, 0.92), T(0.66, 0.86)], w: 2.5, belly: [0.04, 0.98], peak: 0.6, bands: [0.3, 0.5, 0.7] },
  ];
  const fans: Fan[] = [
    // External oblique: from the lower ribs down and forward to the iliac crest and abdominal sheath.
    { id: 'obliques', origin: [T(0.66, 0.35), T(0.58, 0), T(0.48, -0.4)], insertion: [T(0.16, 0.8), T(0.12, 0.35), T(0.16, -0.15)] },
    // Latissimus dorsi: from the lower back up to the front of the upper arm (armpit).
    { id: 'latissimus-dorsi', origin: [T(0.16, -0.95), T(0.34, -0.98), T(0.56, -0.96)], insertion: [ua(0.2, -0.2), ua(0.18, -0.05), ua(0.16, 0.15)] },
    // Pectoralis major: from the sternum and collarbone to the front of the upper arm.
    { id: 'pectoralis-major', origin: [T(0.64, 0.9), T(0.78, 0.92), T(0.93, 0.7)], insertion: [ua(0.22, 0.45), ua(0.18, 0.4), ua(0.12, 0.35)], tendon: true },
    // Upper trapezius: from the back of the neck to the shoulder.
    { id: 'upper-trapezius', origin: [lerpPt(j.neckBase, j.neckTop, 0.85), T(1, -0.7), T(0.84, -0.9)], insertion: [add(S, fwd, 1.2), add(add(S, up, 2.4), fwd, -0.8), add(add(S, up, 1), fwd, -3.2)] },
  ];
  const jobs: Job[] = [
    ...specs.map((s, i) => ({ id: s.id, i, draw: (cls: string) => muscleSvg(s, cls) })),
    ...fans.map((f, i) => ({ id: f.id, i: 10 + i, draw: (cls: string) => fanSvg(f, cls) })),
  ];
  svg += drawJobs(jobs, levelOf, anchors);
  return svg;
}

// ---------- head and neck ----------

function drawHead(g: FigureGeom, up: Pt, fwd: Pt): string {
  const j = g.joints;
  // Sternocleidomastoid: from behind the ear down and forward to the top of the sternum.
  const mastoid = add(add(j.head, fwd, -3), lerpPt(up, unit(sub(j.head, j.neckTop)), 0.5), -4.5);
  const sternum = add(add(j.neckBase, fwd, 5), up, -1);
  const scm = muscleSvg({ id: '', path: [mastoid, lerpPt(mastoid, sternum, 0.5), sternum], w: 1.6, belly: [0.12, 0.85] }, 'anat-m anat-neutral');
  const headDir = unit(sub(j.head, j.neckTop));
  const headFront = frontOf(headDir, -1);
  // Soft shadow along the back and underside of the skull (a crescent): no face details,
  // so the head reads as a plain sculpted form like the rest of the figure.
  const H = (a: number, u: number) => add(add(j.head, headFront, a), headDir, u);
  const shade = smoothClosed([H(-10.4, 2), H(-9.6, -4.5), H(-5, -8.6), H(1, -9.2), H(-2, -6.8), H(-6.6, -3.6), H(-8.4, 2.4)]);
  return `<path class="anat-base" d="${g.neckD}"/>` + scm.svg + g.headSvg + `<path class="anat-head-shade" d="${shade}"/>`;
}

// ---------- the whole figure ----------

/**
 * Draw every part of a side-view figure. `levels` gives primary/secondary for
 * highlighted muscle ids ("hamstrings" covers all three hamstring muscles) and
 * applies to the near (right) side; the far side is always neutral. `effort` (0–1) makes the near
 * hamstrings bulge, for stretches in which they contract.
 */
export function anatomyFigure(g: FigureGeom, levels: Record<string, MuscleLevel>, effort = 0): AnatomyParts {
  const up = g.spine.dirs[0];
  const fwd = frontOf(up, -1);
  const topUp = g.spine.dirs[g.spine.dirs.length - 1];
  const topFwd = frontOf(topUp, -1);
  const near = (id: string): Level => {
    if (levels[id]) return levels[id];
    return levels[groupOf(id) ?? ''] ?? 'neutral';
  };
  const far = (): Level => 'neutral';
  const anchors: Record<string, Anchor> = {};
  const j = g.joints;
  const leg = (side: 'R' | 'L'): LegFrames => ({
    hip: j[`hip${side}`],
    up,
    fwd,
    knee: j[`knee${side}`],
    ankle: j[`ankle${side}`],
    heel: j[`heel${side}`],
    toe: j[`toe${side}`],
    thighR: g.r.thigh,
    shinR: g.r.shin,
  });
  const out: AnatomyParts = {
    legR: `<g class="anat">${drawLeg(leg('R'), g.footD.R, near, anchors, true, effort)}</g>`,
    legL: `<g class="anat anat-far">${drawLeg(leg('L'), g.footD.L, far, {}, false)}</g>`,
    armR: `<g class="anat">${drawArm(g, 'R', topUp, topFwd, near, anchors)}</g>`,
    armL: `<g class="anat anat-far">${drawArm(g, 'L', topUp, topFwd, far, {})}</g>`,
    torso: `<g class="anat">${drawTorso(g, topUp, topFwd, near, anchors)}</g>`,
    head: `<g class="anat">${drawHead(g, topUp, topFwd)}</g>`,
    anchors,
  };
  // A group's label points at one of its muscles.
  for (const [group, ids] of Object.entries(GROUPS)) {
    const shown = ids.find((id) => anchors[id]);
    if (levels[group] && shown) anchors[group] = anchors[shown];
  }
  return out;
}
