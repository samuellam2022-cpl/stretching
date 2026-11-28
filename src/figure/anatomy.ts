/**
 * Anatomical ("écorché") drawing of the stretched leg, seen from the side (lateral view).
 *
 * Instead of a trouser leg with a coloured patch, the near leg is drawn as
 * bones and individual muscles. Every muscle runs from its real origin to its
 * real insertion, so when a joint moves the muscle visibly lengthens (and gets
 * a little thinner, as a stretched muscle does):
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
 *  - Gluteus maximus runs from the back of the pelvis/sacrum to the upper femur.
 *
 * Simplified and not to scale. Sources for origins/insertions: StatPearls
 * "Anatomy, Bony Pelvis and Lower Limb, Thigh Posterior Compartment",
 * Kenhub "Posterior thigh muscles", Gray's Anatomy (1918).
 *
 * Units are the figure's units (≈ cm; the thigh is 43 long).
 */
import type { MuscleLevel, Pt } from './engine';

export interface LegFrames {
  /** Hip joint (= pelvis joint in side view). */
  hip: Pt;
  /** Unit vector from the pelvis up the spine. */
  up: Pt;
  /** Unit vector pointing the way the torso faces. */
  fwd: Pt;
  knee: Pt;
  ankle: Pt;
  heel: Pt;
  toe: Pt;
  /** Thigh radius at hip / knee, shin radius at knee / ankle. */
  thighR: [number, number];
  shinR: [number, number];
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
  'it-band',
]);

const HAMSTRING_PARTS = ['biceps-femoris', 'semitendinosus', 'semimembranosus'];
/** Muscles that, when highlighted, are shown with this anatomical leg. */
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

// ---------- landmarks ----------

interface Marks {
  [k: string]: Pt;
}

/** Bony landmarks and points on the limb surfaces, from the frames. */
function landmarks(fr: LegFrames) {
  const { hip, up, fwd, knee, ankle } = fr;
  const u = unit(sub(knee, hip)); // along the thigh
  const nT = frontOf(u, 1); // front of the thigh
  const v = unit(sub(ankle, knee)); // along the shin
  const nS = frontOf(v, 1); // front of the shin
  const P = (o: Pt, a: Pt, ka: number, b: Pt, kb: number) => add(add(o, a, ka), b, kb);
  const rT = (f: number) => lerp(fr.thighR[0], fr.thighR[1], f);
  const rS = (f: number) => lerp(fr.shinR[0], fr.shinR[1], f);
  /** Point in the thigh: f along hip→knee, k across (+1 = front surface, −1 = back surface). */
  const thigh = (f: number, k: number) => add(lerpPt(hip, knee, f), nT, k * rT(f));
  const shin = (f: number, k: number) => add(lerpPt(knee, ankle, f), nS, k * rS(f));
  const m: Marks = {
    // Pelvis
    sitBone: P(hip, fwd, -4.6, up, -6.2), // ischial tuberosity
    aiis: P(hip, fwd, 4.2, up, 4.4), // anterior inferior iliac spine (rectus femoris)
    asis: P(hip, fwd, 6.4, up, 8.6),
    crest: P(hip, fwd, 0.5, up, 13.2),
    psis: P(hip, fwd, -6.4, up, 10.2),
    sacrum: P(hip, fwd, -8.6, up, 4.5),
    coccyx: P(hip, fwd, -8.2, up, -1.2),
    // Femur
    trochanter: P(hip, u, 2.2, nT, -1.4),
    lineaAspera: thigh(0.42, -0.25),
    condyleBack: P(knee, u, -3.2, nT, -2.6),
    patella: P(knee, u, -1.4, nT, 5.2),
    // Shin
    tibTuberosity: P(knee, v, 5, nS, 3.6),
    fibHead: P(knee, v, 3.2, nS, -2.6),
    gerdy: P(knee, v, 2.2, nS, 2), // lateral tibia: IT band insertion
    // Pes anserinus is on the INNER shin; from the outside it disappears behind the tibia.
    pesAnserinus: P(knee, v, 6.5, nS, -0.2),
    smInsert: P(knee, v, 2.8, nS, -0.6),
    achilles: add(fr.heel, unit(sub(ankle, fr.heel)), 1.2),
  };
  return { m, u, nT, v, nS, thigh, shin };
}

// ---------- muscle shapes ----------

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

interface MuscleSpec {
  /** Muscle id used for colour and labels. */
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

interface DrawnMuscle {
  svg: string;
  anchor: Pt;
}

function muscleSvg(spec: MuscleSpec, cls: string): DrawnMuscle {
  const mid = sampleCurve(spec.path, SAMPLES);
  const L = polyLength(mid);
  // A stretched muscle gets longer and thinner (roughly constant volume).
  const thin = spec.rest ? Math.max(0.68, Math.min(1.12, Math.sqrt(spec.rest / L))) : 1;
  const w = spec.w * thin;
  const left: Pt[] = [];
  const right: Pt[] = [];
  const normals: Pt[] = [];
  mid.forEach((p, i) => {
    const a = mid[Math.max(0, i - 1)];
    const b = mid[Math.min(mid.length - 1, i + 1)];
    const t = unit(sub(b, a));
    const n = { x: -t.y, y: t.x };
    normals.push(n);
    const hw = widthAt(i / SAMPLES, spec, w);
    left.push(add(p, n, hw));
    right.push(add(p, n, -hw));
  });
  const outline = [...left, ...right.reverse()];
  const d = outline.map((p, i) => `${i ? 'L' : 'M'}${f1(p.x)} ${f1(p.y)}`).join('') + 'Z';

  // Fibres: lines along the belly, following the muscle's direction.
  const [ba, bb] = spec.belly;
  const i0 = Math.ceil(ba * SAMPLES) + 1;
  const i1 = Math.floor(bb * SAMPLES) - 1;
  let fibres = '';
  if (i1 > i0 + 2) {
    for (const k of [-0.62, -0.22, 0.22, 0.62]) {
      const pts: Pt[] = [];
      for (let i = i0; i <= i1; i++) pts.push(add(mid[i], normals[i], k * widthAt(i / SAMPLES, spec, w)));
      fibres += `<path class="anat-fibre" d="${pts.map((p, i) => `${i ? 'L' : 'M'}${f1(p.x)} ${f1(p.y)}`).join('')}"/>`;
    }
  }

  // Tendons: the thin ends, drawn in a pale tendon colour on top.
  const tendon = (from: number, to: number) => {
    const a = Math.round(from * SAMPLES);
    const b = Math.round(to * SAMPLES);
    if (b - a < 1) return '';
    const pts = mid.slice(a, b + 1);
    return `<path class="anat-tendon" d="${pts.map((p, i) => `${i ? 'L' : 'M'}${f1(p.x)} ${f1(p.y)}`).join('')}"/>`;
  };
  const anchorI = Math.round(((ba + bb) / 2) * SAMPLES);
  return {
    svg: `<g class="${cls}"><path class="anat-belly" d="${d}"/>${fibres}</g>` + tendon(0, ba) + tendon(bb, 1),
    anchor: mid[anchorI],
  };
}

interface Fan {
  id: string;
  /** Points along the attachment on the pelvis, and the matching points on the femur. */
  origin: Pt[];
  insertion: Pt[];
}

/** A flat fan-shaped muscle: fibres run from each origin point to the matching insertion point. */
function fanSvg(fan: Fan, cls: string): DrawnMuscle {
  const o = sampleCurve(fan.origin, 12);
  const ins = sampleCurve(fan.insertion, 12);
  // Outline: along the origin, down the lower border, back along the insertion, up the upper border.
  // The borders bulge a little outward, like a muscle belly.
  const border = (a: Pt, b: Pt, bulge: number): Pt[] => {
    const mid = lerpPt(a, b, 0.5);
    const n = frontOf(unit(sub(b, a)), 1);
    return sampleCurve([a, add(mid, n, bulge), b], 8).slice(1, -1);
  };
  const outline = [...o, ...border(o[o.length - 1], ins[ins.length - 1], -1.6), ...[...ins].reverse(), ...border(ins[0], o[0], -1.2)];
  const d = smoothClosed(outline);
  let fibres = '';
  for (let k = 1; k < 12; k += 2) {
    const a = lerpPt(o[k], ins[k], 0.08);
    const b = lerpPt(o[k], ins[k], 0.92);
    fibres += `<path class="anat-fibre" d="M${f1(a.x)} ${f1(a.y)}L${f1(b.x)} ${f1(b.y)}"/>`;
  }
  // The thick tendinous insertion into the IT band / femur.
  const tendon = `<path class="anat-tendon" d="${ins.map((p, i) => `${i ? 'L' : 'M'}${f1(p.x)} ${f1(p.y)}`).join('')}"/>`;
  return { svg: `<g class="${cls}"><path class="anat-belly" d="${d}"/>${fibres}</g>${tendon}`, anchor: lerpPt(o[6], ins[6], 0.5) };
}

// ---------- the leg ----------

/** Neutral standing frames, used to measure each muscle's resting length. */
function neutralFrames(fr: LegFrames): LegFrames {
  const hip = { x: 0, y: 0 };
  const knee = { x: 0, y: len(sub(fr.knee, fr.hip)) };
  const ankle = { x: 0, y: knee.y + len(sub(fr.ankle, fr.knee)) };
  return {
    ...fr,
    hip,
    up: { x: 0, y: -1 },
    fwd: { x: 1, y: 0 },
    knee,
    ankle,
    heel: { x: -2.5, y: ankle.y + 3 },
    toe: { x: 13, y: ankle.y + 4 },
  };
}

/** Gluteus maximus: a flat fan from the back of the pelvis and sacrum to the upper femur / IT band. */
function gluteFan(fr: LegFrames): Fan {
  const { m, thigh } = landmarks(fr);
  const { hip, up, fwd } = fr;
  return {
    id: 'gluteus-maximus',
    // Origin edge: back of the ilium down the sacrum to the coccyx.
    origin: [add(add(hip, fwd, -3.6), up, 11.4), m.sacrum, m.coccyx],
    // Insertion edge: IT band over the trochanter down to the gluteal tuberosity.
    insertion: [add(m.trochanter, up, 3), thigh(0.14, -0.15), thigh(0.26, -0.7)],
  };
}

function specs(fr: LegFrames): MuscleSpec[] {
  const { m, thigh, shin } = landmarks(fr);
  return [
    // Front of the thigh (context, neutral unless highlighted)
    { id: 'quadriceps', path: [m.trochanter, thigh(0.35, 0.3), thigh(0.75, 0.55), m.patella], w: 5.4, belly: [0.06, 0.9], peak: 0.45 },
    { id: 'quadriceps', path: [m.aiis, thigh(0.3, 0.72), thigh(0.7, 0.7), m.patella, m.tibTuberosity], w: 3.6, belly: [0.08, 0.72], peak: 0.45 },
    // Hamstrings, deep to superficial
    { id: 'semimembranosus', path: [m.sitBone, thigh(0.3, -0.92), thigh(0.72, -0.95), m.smInsert], w: 3.2, belly: [0.22, 0.86], peak: 0.6 },
    { id: 'semitendinosus', path: [m.sitBone, thigh(0.28, -0.8), thigh(0.66, -0.82), shin(0.06, -0.45), m.pesAnserinus], w: 3.3, belly: [0.08, 0.55], peak: 0.4 },
    { id: 'biceps-femoris', path: [m.lineaAspera, thigh(0.66, -0.4), thigh(0.9, -0.5), m.fibHead], w: 2.6, belly: [0.08, 0.8], peak: 0.55 },
    { id: 'biceps-femoris', path: [m.sitBone, thigh(0.3, -0.55), thigh(0.68, -0.55), m.fibHead], w: 4, belly: [0.08, 0.82], peak: 0.45 },
    // IT band (fascia) on the outside of the thigh
    { id: 'it-band', path: [m.crest, thigh(0.15, 0.05), thigh(0.6, 0.08), m.gerdy], w: 1.3, belly: [0, 1], peak: 0.5 },
    // Back of the lower leg
    { id: 'soleus', path: [m.fibHead, shin(0.3, -0.9), shin(0.62, -0.75), m.achilles], w: 2.8, belly: [0.12, 0.72], peak: 0.55 },
    { id: 'gastrocnemius', path: [m.condyleBack, shin(0.14, -1.1), shin(0.4, -1), shin(0.72, -0.6), m.achilles], w: 4.9, belly: [0.06, 0.6], peak: 0.38 },
    // Front of the lower leg (context)
    { id: 'tibialis-anterior', path: [m.gerdy, shin(0.3, 0.75), shin(0.8, 0.65), lerpPt(fr.ankle, fr.toe, 0.45)], w: 2.4, belly: [0.08, 0.7], peak: 0.4 },
  ];
}

export interface AnatomyResult {
  svg: string;
  /** Centre of each muscle drawn, by muscle id (and "hamstrings" for the group). */
  anchors: Record<string, Pt>;
}

/**
 * Draw the leg. `levels` gives primary/secondary for highlighted muscle ids;
 * "hamstrings" covers all three hamstring muscles.
 */
export function anatomyLeg(fr: LegFrames, levels: Record<string, MuscleLevel>): AnatomyResult {
  const { m, nT } = landmarks(fr);
  const rest = new Map<number, number>();
  specs(neutralFrames(fr)).forEach((s, i) => rest.set(i, polyLength(sampleCurve(s.path, SAMPLES))));

  const levelOf = (id: string): MuscleLevel | 'neutral' => {
    if (levels[id]) return levels[id];
    if (HAMSTRING_PARTS.includes(id) && levels.hamstrings) return levels.hamstrings;
    return 'neutral';
  };

  // Base: the limb's deep tissue, so gaps between muscles read as depth.
  const thighShape = capsulePath(fr.hip, fr.knee, fr.thighR[0], fr.thighR[1]);
  const shinShape = capsulePath(fr.knee, fr.ankle, fr.shinR[0], fr.shinR[1]);
  const footShape = capsulePath(fr.heel, fr.toe, 3.9, 2.4);
  let svg = `<path class="anat-base" d="${thighShape}"/><path class="anat-base" d="${shinShape}"/><path class="anat-foot" d="${footShape}"/>`;

  // Pelvis (ilium + ischium), faint, so the sit bone – where the hamstrings start – can be seen.
  const pelvis = smoothClosed([m.asis, m.crest, m.psis, m.sacrum, m.coccyx, m.sitBone, add(fr.hip, nT, 1.5), m.aiis]);
  svg += `<path class="anat-pelvis" d="${pelvis}"/>`;
  svg += `<circle class="anat-bone-line" cx="${f1(fr.hip.x)}" cy="${f1(fr.hip.y)}" r="2.6"/>`;

  const anchors: Record<string, Pt> = {};
  // Every muscle as a drawing job; neutral muscles first, then secondary, then primary,
  // so highlighted ones sit on top. Within a level, list order = deep to superficial.
  const order = (id: string) => ({ neutral: 0, secondary: 1, primary: 2 })[levelOf(id)];
  const jobs: { id: string; i: number; draw: (cls: string) => DrawnMuscle }[] = [
    { id: 'gluteus-maximus', i: -1, draw: (cls) => fanSvg(gluteFan(fr), cls) },
    ...specs(fr).map((s, i) => ({ id: s.id, i, draw: (cls: string) => muscleSvg({ ...s, rest: rest.get(i) }, cls) })),
  ];
  jobs.sort((a, b) => order(a.id) - order(b.id) || a.i - b.i);
  for (const job of jobs) {
    const lv = levelOf(job.id);
    const r = job.draw(`anat-m anat-${lv}`);
    svg += r.svg;
    if (lv !== 'neutral' && !anchors[job.id]) anchors[job.id] = r.anchor;
  }
  // Bony landmarks on top: sit bone (hamstring origin), kneecap, head of the fibula (biceps femoris insertion).
  svg += `<circle class="anat-bone" cx="${f1(m.sitBone.x)}" cy="${f1(m.sitBone.y)}" r="1.5"/>`;
  svg += `<ellipse class="anat-bone" cx="${f1(m.patella.x)}" cy="${f1(m.patella.y)}" rx="1.8" ry="2.4"/>`;
  svg += `<circle class="anat-bone" cx="${f1(m.fibHead.x)}" cy="${f1(m.fibHead.y)}" r="1"/>`;

  // The group label points at the biceps femoris (the hamstring seen from the side).
  if (levels.hamstrings) anchors.hamstrings = anchors['biceps-femoris'] ?? anchors.semitendinosus;
  return { svg: `<g class="anat">${svg}</g>`, anchors };
}

// ---------- small shape helpers (same maths as the engine's) ----------

function capsulePath(a: Pt, b: Pt, ra: number, rb: number): string {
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
