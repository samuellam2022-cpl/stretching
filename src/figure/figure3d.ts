/**
 * A whole figure in simple 3D, for stretches that the flat side view can't show (inner and
 * outer thigh: legs opening sideways, leaning sideways; the back, which needs a view from
 * behind). Any pose can be seen from any camera direction.
 *
 * World axes, in the figure's units (≈ cm): x = right in the picture, y = away from the
 * camera, z = up from the floor. The camera can turn (yaw: + = moves round to the left of the
 * picture) and rise (pitch). Points are projected straight on to the picture (no perspective)
 * and drawn with the same muscle shapes as the side view (anatomy.ts): the person stretching
 * is a soft grey figure with detailed target muscles, a partner a plain figure in its own colour.
 */
import { capsulePath, drawJobs, fanSvg, muscleSvg, type Job, type Level } from './anatomy';
import type { Anchor, Joints, MuscleLevel, Pt } from './engine';

export type V3 = [number, number, number];

/** Vector helpers, also used to write poses. */
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const sub = (a: V3, b: V3): V3 => add(a, b, -1);
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a: V3): V3 => mul(a, 1 / (Math.hypot(...a) || 1));
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const mix = (a: V3, b: V3, t: number): V3 => add(mul(a, 1 - t), b, t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const rad = (d: number) => (d * Math.PI) / 180;
const f1 = (n: number) => Math.round(n * 10) / 10;
/** v with its part along n removed, as a unit vector. */
const square = (v: V3, n: V3): V3 => unit(sub(v, mul(n, dot(v, n))));

type Side = 'R' | 'L';

/** A leg or arm: where the ankle/wrist goes, and which way the knee/elbow points. */
export interface Reach3 {
  to: V3;
  hint: V3;
  /** Direction of the toes / fingers. */
  end: V3;
}

export interface Pose3 {
  /** Middle of the pelvis. */
  pelvis: V3;
  /** Which way the body points (pelvis to head) and faces, at the pelvis and at the chest. */
  up: V3;
  front: V3;
  chestUp?: V3;
  /** Which way the chest faces, when it is turned from the pelvis (a twist); default: as `front`. */
  chestFront?: V3;
  /**
   * Shoulder blades, [right, left]: how far each slides forward round the ribs (protraction,
   * 0–1) and up (elevation, 0–1). They also turn upward on their own as the arm is raised.
   */
  protract?: [number, number];
  elevate?: [number, number];
  /** Direction of the neck and head; default: in line with the chest. */
  neck?: V3;
  face?: V3;
  legR: Reach3;
  legL: Reach3;
  armR: Reach3;
  armL: Reach3;
}

export interface Actor3 {
  role?: 'main' | 'partner';
  pose: (t: number, others: Body[]) => Pose3;
  /** Body parts drawn after all other figures, e.g. a hand that reaches in front. */
  inFront?: Part[];
}
type Part = 'armR' | 'armL' | 'legR' | 'legL' | 'trunk' | 'head';

export interface Scene3 {
  yaw: number;
  pitch: number;
  scale: number;
  /** Where the world's origin (on the floor) sits in the picture. */
  x: number;
  y: number;
  actors: Actor3[];
  /** Drawn on the floor / behind the figures. */
  back?: (at: (p: V3) => Pt) => string;
  /** Drawing order of the main figure's parts, back to front; default: by distance from the camera. */
  order?: Part[];
  /** Let the inner hamstrings show along the edge of the inner thigh, where they would just be hidden behind it. */
  hamstringEdge?: boolean;
  /** Which leg a muscle's number goes on, when both legs show it (default: left). */
  marks?: Record<string, Side>;
  /** Legs whose target muscles are highlighted (default both). */
  legs?: Side[];
  /**
   * One-sided stretch: only this side's trunk and arm muscles are targets; the other side's are
   * drawn plain. Default: the one leg in `legs`, if there is one.
   */
  targetSide?: Side;
}

/** Joints of a posed body. */
export interface Body {
  pelvis: V3;
  up: V3;
  front: V3;
  left: V3;
  trunk: (s: number) => { c: V3; up: V3; left: V3; front: V3 };
  neckBase: V3;
  head: V3;
  face: V3;
  hip: Record<Side, V3>;
  knee: Record<Side, V3>;
  ankle: Record<Side, V3>;
  toe: Record<Side, V3>;
  shoulder: Record<Side, V3>;
  elbow: Record<Side, V3>;
  wrist: Record<Side, V3>;
  hand: Record<Side, V3>;
  /** Shoulder-blade protraction and elevation (0–1). */
  scap: Record<Side, { p: number; e: number }>;
}

const LEN = { spine: 52, thigh: 43, shin: 41, upper: 30, fore: 26, hand: 8, foot: 14 };
const RAD = { thigh: [9.9, 6.4], shin: [6.5, 4.1], upper: [5.9, 4.4], fore: [4.4, 3.1] } as const;

/** Trunk: [distance along the spine 0–1, half-width, half-thickness]. */
const GIRTH: [number, number, number][] = [
  [-0.14, 10, 7],
  [0.03, 16, 10],
  [0.36, 12.6, 8.6],
  [0.7, 16, 11],
  [0.89, 15, 9],
  [1, 7, 6],
];
function girth(s: number): [number, number] {
  for (let i = 1; i < GIRTH.length; i++) {
    const [s0, w0, h0] = GIRTH[i - 1];
    const [s1, w1, h1] = GIRTH[i];
    if (s <= s1) {
      const k = Math.max(0, (s - s0) / (s1 - s0));
      const e = k * k * (3 - 2 * k);
      return [lerp(w0, w1, e), lerp(h0, h1, e)];
    }
  }
  return [7, 6];
}

/** Two-bone limb from S toward T, the middle joint pointing toward `hint`: [middle, end]. */
function bones(S: V3, T: V3, a: number, b: number, hint: V3): [V3, V3] {
  const to = sub(T, S);
  const dist = Math.max(Math.abs(a - b) + 0.1, Math.min(Math.hypot(...to), a + b - 0.05));
  const dir = unit(to);
  const k = (a * a - b * b + dist * dist) / (2 * dist);
  return [add(add(S, dir, k), square(hint, dir), Math.sqrt(Math.max(0, a * a - k * k))), add(S, dir, dist)];
}

export function solve(p: Pose3): Body {
  const up = unit(p.up);
  const front = square(p.front, up);
  const left = cross(up, front);
  const chestUp = unit(p.chestUp ?? up);
  const chestFront = p.chestFront ? unit(p.chestFront) : front;
  // The spine curves evenly from the pelvis' direction to the chest's.
  const N = 12;
  const pts: V3[] = [p.pelvis];
  for (let i = 0; i < N; i++) pts.push(add(pts[i], unit(mix(up, chestUp, Math.min(1, (i + 0.5) / (N * 0.75)))), LEN.spine / N));
  const trunk = (s: number) => {
    const x = Math.max(0, Math.min(1, s)) * N;
    const i = Math.min(N - 1, Math.floor(x));
    const wgt = Math.min(1, s / 0.75 < 0 ? 0 : s / 0.75);
    const d = unit(mix(up, chestUp, wgt));
    const c = s < 0 ? add(p.pelvis, up, s * LEN.spine) : mix(pts[i], pts[i + 1], x - i);
    // The chest can be turned from the pelvis; the twist is spread evenly up the spine.
    const f = square(mix(front, chestFront, wgt), d);
    return { c, up: d, front: f, left: cross(d, f) };
  };
  const top = trunk(1);
  const neckDir = unit(p.neck ?? top.up);
  const neckBase = top.c;
  const head = add(neckBase, neckDir, 19);
  const girdle = trunk(0.89);
  const sideSign = { R: -1, L: 1 } as const;
  const both = <T>(fn: (s: Side) => T): Record<Side, T> => ({ R: fn('R'), L: fn('L') });
  const hip = both((s) => add(p.pelvis, left, 8.5 * sideSign[s]));
  const scap = both((s) => {
    const i = s === 'R' ? 0 : 1;
    return { p: p.protract?.[i] ?? 0, e: p.elevate?.[i] ?? 0 };
  });
  // Protracted shoulder blades carry the shoulders forward; elevated ones lift them.
  const shoulder = both((s) => add(add(add(girdle.c, girdle.left, 16.5 * sideSign[s]), girdle.front, 3 * scap[s].p), girdle.up, 2.5 * scap[s].e));
  const leg = both((s) => bones(hip[s], p[`leg${s}`].to, LEN.thigh, LEN.shin, p[`leg${s}`].hint));
  const arm = both((s) => bones(shoulder[s], p[`arm${s}`].to, LEN.upper, LEN.fore, p[`arm${s}`].hint));
  return {
    pelvis: p.pelvis,
    up,
    front,
    left,
    trunk,
    neckBase,
    head,
    face: square(p.face ?? top.front, neckDir),
    hip,
    knee: both((s) => leg[s][0]),
    ankle: both((s) => leg[s][1]),
    toe: both((s) => add(leg[s][1], unit(p[`leg${s}`].end), LEN.foot)),
    shoulder,
    elbow: both((s) => arm[s][0]),
    wrist: both((s) => arm[s][1]),
    hand: both((s) => add(arm[s][1], unit(p[`arm${s}`].end), LEN.hand)),
    scap,
  };
}

// ---------- muscles ----------

/** Muscle groups and their muscles drawn here; a group's number goes on the first one. */
const GROUPS: Record<string, string[]> = {
  adductors: ['adductor-longus', 'adductor-magnus', 'gracilis', 'adductor-brevis', 'pectineus'],
  hamstrings: ['semimembranosus', 'semitendinosus'],
  quadriceps: ['rectus-femoris', 'vastus-lateralis', 'vastus-medialis'],
  'lateral-thigh': ['tfl', 'it-band'],
  gluteals: ['gluteus-medius', 'gluteus-minimus', 'gluteus-maximus'],
  obliques: ['external-oblique', 'internal-oblique'],
  'pectoralis-major': ['pec-sternocostal', 'pec-clavicular'],
  trapezius: ['middle-trapezius', 'lower-trapezius', 'upper-trapezius'],
};
const groupOf = (id: string) => Object.keys(GROUPS).find((g) => GROUPS[g].includes(id)) ?? '';

/** How squarely a neutral muscle must face the camera to be drawn (default: at all). The lats wrap
 *  round to the front of the arm: seen edge-on, only their arm end shows, poking out at the armpit. */
const NEUTRAL_MIN_FACING: Record<string, number> = { 'latissimus-dorsi': 0.35 };
/** Deep or small muscles that are drawn only when they are a target. */
const ONLY_IF_TARGET = new Set([
  'adductor-brevis', 'pectineus', 'sartorius', 'gluteus-minimus', 'quadratus-lumborum', 'semimembranosus', 'semitendinosus',
  'rhomboids', 'internal-oblique', 'teres-major', 'deltoid-posterior', 'triceps-brachii', 'gluteus-maximus', 'multifidus',
]);

/** Closed smooth curve through the points (Catmull-Rom as cubic Béziers). */
function smoothClosed(pts: Pt[]): string {
  const n = pts.length;
  const at = (i: number) => pts[(i + n) % n];
  let d = `M${f1(at(0).x)} ${f1(at(0).y)}`;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${f1(p1.x + (p2.x - p0.x) / 6)} ${f1(p1.y + (p2.y - p0.y) / 6)} ${f1(p2.x - (p3.x - p1.x) / 6)} ${f1(p2.y - (p3.y - p1.y) / 6)} ${f1(p2.x)} ${f1(p2.y)}`;
  }
  return d + 'Z';
}

export interface Frame3 {
  svg: string;
  joints: Joints[];
  anchors: Record<string, Anchor>;
}

export function renderScene3(scene: Scene3, t: number, levels: Record<string, MuscleLevel>): Frame3 {
  const cy = Math.cos(rad(scene.yaw));
  const sy = Math.sin(rad(scene.yaw));
  const cp = Math.cos(rad(scene.pitch));
  const sp = Math.sin(rad(scene.pitch));
  const K = scene.scale;
  const at = ([x, y, z]: V3): Pt => ({ x: scene.x + K * (x * cy - y * sy), y: scene.y - K * (z * cp + (x * sy + y * cy) * sp) });
  /** Unit vector from the figure toward the camera; distance grows away from it. */
  const toCam: V3 = [-sy * cp, -cy * cp, sp];
  const nearness = (p: V3) => dot(p, toCam);

  const levelOf = (id: string): Level => levels[id] ?? levels[groupOf(id)] ?? 'neutral';
  const anchors: Record<string, Anchor> = {};

  const bodies: Body[] = [];
  scene.actors.forEach((a) => bodies.push(solve(a.pose(t, bodies))));

  const drawBody = (actor: Actor3, B: Body): Record<Part, string> => {
    const main = actor.role !== 'partner';
    const skin = main ? 'anat-skin' : 'fig-p-skin';
    const base = main ? 'anat-base' : 'fig-p-skin';

    // ----- drawing helpers -----
    const capsule = (a: V3, b: V3, ra: number, rb: number, cls: string) => `<path class="${cls}" d="${capsulePath(at(a), at(b), ra * K, rb * K)}"/>`;
    const limb = (parts: [V3, V3, number, number, string][]) =>
      parts.map(([a, b, ra, rb]) => capsule(a, b, ra, rb, 'fig-o')).join('') + parts.map(([a, b, ra, rb, c]) => capsule(a, b, ra, rb, c)).join('');
    let layer = 0;
    const jobs: Job[] = [];
    /**
     * Should a muscle be drawn? `n` = which way its surface faces, so muscles on the far side are
     * left out. A target is drawn even then, unless it is one of a pair (`nOther` = how its twin
     * on the other side faces) and the twin faces the camera better.
     */
    const visible = (id: string, n: V3, nOther?: V3) => {
      const d = dot(unit(n), toCam);
      const m = id.replace(/^~/, '');
      if (levelOf(id) === 'neutral') return !ONLY_IF_TARGET.has(m) && d > (NEUTRAL_MIN_FACING[m] ?? 0);
      return !nOther || d > -0.15 || d >= dot(unit(nOther), toCam);
    };
    const muscle = (id: string, n: V3, path: V3[], w: number, belly: [number, number], peak = 0.45, nOther?: V3) => {
      if (visible(id, n, nOther)) jobs.push({ id, i: layer++, draw: (cls) => muscleSvg({ id, path: path.map(at), w: w * K, belly, peak }, cls) });
    };
    const fan = (id: string, n: V3, origin: V3[], insertion: V3[], nOther?: V3) => {
      if (visible(id, n, nOther)) jobs.push({ id, i: layer++, draw: (cls) => fanSvg({ id, origin: origin.map(at), insertion: insertion.map(at) }, cls) });
    };
    const flush = (neutralOnly = false, side?: Side) => {
      const found: Record<string, Anchor> = {};
      const s = main ? drawJobs(jobs, neutralOnly ? () => 'neutral' : levelOf, neutralOnly ? {} : found) : '';
      for (const id of Object.keys(found)) if (!side || !anchors[id] || (scene.marks?.[id] ?? 'L') === side) anchors[id] = found[id];
      jobs.length = 0;
      return s;
    };

    // ----- trunk and head -----
    const ring = (s: number) => {
      const f = B.trunk(s);
      const [w, h] = girth(s);
      return Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * 2 * Math.PI;
        return at(add(add(f.c, f.left, w * Math.sin(a)), f.front, h * Math.cos(a)));
      });
    };
    const slices: Pt[][] = [];
    for (let s = -0.14; s <= 1.001; s += 0.06) slices.push(ring(s));
    const hulls = slices.slice(1).map((r, i) => hull([...r, ...slices[i]]));
    const shape = (cls: string) => hulls.map((h) => `<path class="${cls}" d="${h.map((p, i) => `${i ? 'L' : 'M'}${f1(p.x)} ${f1(p.y)}`).join('')}Z"/>`).join('');
    /** Point on the trunk's surface: deg 0 = front, + = toward the person's left. */
    const T = (s: number, deg: number): V3 => {
      const f = B.trunk(s);
      const [w, h] = girth(s);
      return add(add(f.c, f.left, w * Math.sin(rad(deg))), f.front, h * Math.cos(rad(deg)));
    };
    const facing = (s: number, deg: number): V3 => {
      const f = B.trunk(s);
      return add(mul(f.left, Math.sin(rad(deg))), f.front, Math.cos(rad(deg)));
    };
    const targetSide: Side | undefined = scene.targetSide ?? (scene.legs?.length === 1 ? scene.legs[0] : undefined);
    const girdle = B.trunk(0.89);
    /** Shoulder-blade landmarks: they slide round the ribs (protraction), rise, and turn upward as the arm is raised. */
    const scapula = (side: Side) => {
      const k = side === 'R' ? -1 : 1;
      const { p, e } = B.scap[side];
      const armDir = unit(sub(B.elbow[side], B.shoulder[side]));
      const raise = Math.acos(Math.max(-1, Math.min(1, -dot(armDir, girdle.up)))) / Math.PI; // 0 hanging down, 1 overhead
      return {
        acromion: add(B.shoulder[side], girdle.up, 3),
        /** Top inner corner, root of the bony ridge (spine of the scapula), lower tip. */
        sup: T(0.92 + 0.04 * e, (158 - 26 * p) * k),
        root: T(0.82 + 0.04 * e, (154 - 26 * p - 6 * raise) * k),
        inf: T(0.6 + 0.08 * raise + 0.04 * e, (150 - 26 * p - 44 * raise) * k),
      };
    };
    /** Paired trunk muscles, one side at a time; on a one-sided stretch the other side is plain: its id
     *  becomes `~<muscle>`, never a target, but still known to the drawing rules in `visible`. */
    const sideJobs: { job: Job; side: Side }[] = [];
    const eachSide = (addSide: (k: number, side: Side, id: (m: string) => string | null) => void) => {
      for (const k of [-1, 1]) {
        const side: Side = k < 0 ? 'R' : 'L';
        const from = jobs.length;
        addSide(k, side, (m) => (targetSide && side !== targetSide ? (ONLY_IF_TARGET.has(m) ? null : `~${m}`) : m));
        for (const job of jobs.slice(from)) sideJobs.push({ job, side });
      }
    };
    /** A muscle on the trunk whose surface faces (s, deg); `deg` is for the left side, mirrored by k. */
    const m3 = (id: string | null, k: number, s: number, deg: number, path: V3[], w: number, belly: [number, number], peak = 0.45) => {
      if (id !== null) muscle(id, facing(s, deg * k), path, w, belly, peak, targetSide ? undefined : facing(s, -deg * k));
    };
    const f3 = (id: string | null, k: number, s: number, deg: number, origin: V3[], insertion: V3[]) => {
      if (id !== null) fan(id, facing(s, deg * k), origin, insertion, targetSide ? undefined : facing(s, -deg * k));
    };
    /** Front-inner side of the upper arm, where the lats and teres major end. */
    const armIns = (side: Side, f: number) => add(mix(B.shoulder[side], B.elbow[side], f), girdle.front, 1.5);

    // Deep layer: quadratus lumborum, internal oblique, rhomboids, erector spinae.
    eachSide((k, side, id) => {
      const sc = scapula(side);
      // Quadratus lumborum: deep, from the top of the hip bone to the lowest rib.
      m3(id('quadratus-lumborum'), k, 0.3, 120, [T(0.2, 86 * k), T(0.32, 88 * k), T(0.46, 80 * k)], 3.4, [0.02, 0.98], 0.45);
      // Internal oblique: from the top of the hip bone up and forward to the lower ribs.
      f3(id('internal-oblique'), k, 0.3, 74, [T(0.07, 108 * k), T(0.05, 80 * k), T(0.06, 52 * k)], [T(0.5, 104 * k), T(0.46, 76 * k), T(0.36, 42 * k)]);
      // Rhomboids: from the spine (base of the neck to the upper back) to the inner edge of the shoulder blade.
      f3(id('rhomboids'), k, 0.8, 165, [T(0.98, 178 * k), T(0.72, 178 * k)], [sc.sup, sc.inf]);
      // Erector spinae: a column each side of the spine, from the back of the pelvis to the neck.
      m3(id('erector-spinae'), k, 0.4, 170, [T(0.02, 170 * k), T(0.22, 166 * k), T(0.5, 167 * k), T(0.8, 170 * k), T(0.99, 174 * k)], 2.4, [0.04, 0.96], 0.4);
      // Multifidus: deep, right against the spine, thickest in the lower back. Drawn over the erector
      // spinae's inner edge (only when it is a target) so that it can be seen at all.
      m3(id('multifidus'), k, 0.2, 177, [T(-0.06, 178 * k), T(0.12, 176 * k), T(0.32, 176.5 * k), T(0.56, 178 * k)], 1.7, [0.05, 0.95], 0.3);
    });
    // Thoracolumbar fascia: a sheet of fascia, not muscle, over the low back – drawn pale, only when tagged.
    if (main && levelOf('thoracolumbar-fascia') !== 'neutral') {
      const sheet = [T(0.5, 180), T(0.32, 146), T(0.08, 136), T(-0.13, 180), T(0.08, -136), T(0.32, -146)].map(at);
      const track = Array.from({ length: 11 }, (_, i) => at(T(lerp(0.4, -0.04, i / 10), 180)));
      jobs.push({ id: 'thoracolumbar-fascia', i: layer++, draw: () => ({ svg: `<path class="anat-fascia-sheet" d="${smoothClosed(sheet)}"/>`, anchor: { ...track[5], track } }) });
    }
    // Superficial layer.
    const pecSplit = levelOf('pec-sternocostal') !== 'neutral' || levelOf('pec-clavicular') !== 'neutral';
    eachSide((k, side, id) => {
      const sc = scapula(side);
      const S = B.shoulder[side];
      const armPt = mix(S, B.elbow[side], 0.2);
      // External oblique: from the lower ribs, round the side to the back edge (where the lats overlap
      // it), down and forward to the top of the hip bone and the front of the belly.
      f3(id('external-oblique'), k, 0.4, 68, [T(0.6, 96 * k), T(0.56, 70 * k), T(0.48, 36 * k)], [T(0.12, 100 * k), T(0.1, 70 * k), T(0.08, 34 * k)]);
      // Teres major: from the lower tip of the shoulder blade to the front of the upper arm.
      m3(id('teres-major'), k, 0.62, 125, [sc.inf, mix(sc.inf, armIns(side, 0.2), 0.5), armIns(side, 0.2)], 2.6, [0.06, 0.86]);
      // Latissimus dorsi: from the mid spine, and lower down through the thoracolumbar fascia (so its
      // muscle starts out to the side) and the top of the pelvis, to the front of the upper arm.
      f3(id('latissimus-dorsi'), k, 0.45, 132, [T(0.64, 178 * k), T(0.4, 172 * k), T(0.12, 150 * k), T(0.02, 132 * k)], [armIns(side, 0.27), armIns(side, 0.15)]);
      m3(id('rectus-abdominis'), k, 0.3, 0, [T(0.02, 14 * k), T(0.25, 18 * k), T(0.45, 18 * k), T(0.6, 16 * k)], 3, [0.03, 0.97], 0.55);
      // Pectoralis major: drawn in its two parts only when one of them is a target; as plain context it
      // is one fan, since the two parts pinch where they meet and cross the shoulder in a front view.
      if (pecSplit) {
        const pecMid = add(mix(armPt, S, 0.5), B.front, 4.5);
        f3(id('pec-sternocostal'), k, 0.68, 12, [T(0.58, 10 * k), T(0.67, 5 * k), T(0.77, 5 * k)], [add(armPt, B.front, 4), pecMid]);
        f3(id('pec-clavicular'), k, 0.82, 14, [T(0.77, 5 * k), T(0.88, 14 * k)], [pecMid, add(add(S, B.front, 5), B.up, 2)]);
      } else {
        f3(id('pec-sternocostal'), k, 0.75, 10, [T(0.58, 10 * k), T(0.73, 5 * k), T(0.88, 14 * k)], [add(armPt, B.front, 4), add(S, B.front, 5), add(add(S, B.front, 5), B.up, 2)]);
      }
      // Trapezius in three parts: lower (from the lower spine up to the root of the shoulder-blade
      // ridge), middle (across from the upper spine to the ridge and the shoulder), upper (neck to shoulder).
      f3(id('lower-trapezius'), k, 0.62, 170, [T(0.79, 178 * k), T(0.6, 178 * k), T(0.44, 178 * k)], [add(sc.root, girdle.up, 1), add(sc.root, girdle.up, -1.5)]);
      f3(id('middle-trapezius'), k, 0.86, 165, [T(1, 176 * k), T(0.8, 178 * k)], [sc.acromion, sc.root]);
      const top = B.trunk(1);
      const neckHi = add(add(mix(B.neckBase, B.head, 0.42), top.front, -4.5), top.left, 1.5 * k);
      f3(id('upper-trapezius'), k, 0.95, 160, [neckHi, T(1, 174 * k)], [sc.acromion, mix(sc.acromion, sc.root, 0.4)]);
    });
    // Where a muscle is drawn on both sides, its number goes on the side named in `marks` (default
    // left): the side drawn last carries it, so swap the two sides' order when the right is wanted.
    for (const r of sideJobs) {
      if (r.side !== 'R' || scene.marks?.[r.job.id] !== 'R') continue;
      const l = sideJobs.find((x) => x.side === 'L' && x.job.id === r.job.id);
      if (l) [r.job.i, l.job.i] = [l.job.i, r.job.i];
    }
    const trunk = shape('fig-o') + shape(base) + flush();

    const hc = at(B.head);
    const up2 = at(add(B.head, unit(sub(B.head, B.neckBase)), 1));
    const tiltDeg = (Math.atan2(up2.y - hc.y, up2.x - hc.x) * 180) / Math.PI;
    const skull = (cls: string) => `<ellipse class="${cls}" cx="${f1(hc.x)}" cy="${f1(hc.y)}" rx="${f1(10.8 * K)}" ry="${f1(9.2 * K)}" transform="rotate(${f1(Number.isFinite(tiltDeg) ? tiltDeg : -90)} ${f1(hc.x)} ${f1(hc.y)})"/>`;
    const nose = dot(B.face, toCam) > -0.2 ? capsule(add(add(B.head, B.face, 8.6), unit(sub(B.head, B.neckBase)), -1), add(add(B.head, B.face, 11.5), unit(sub(B.head, B.neckBase)), -2.5), 1.4, 1.1, main ? 'anat-edge-skin' : 'fig-p-skin far') : '';
    const head = limb([[add(B.neckBase, B.trunk(1).up, -3), add(B.neckBase, unit(sub(B.head, B.neckBase)), 10), 4.8, 4.8, base]]) + skull('fig-o') + skull(skin) + nose;

    // ----- arms -----
    /**
     * Which way the back of an upper arm faces: away from the way the forearm folds; for a straight
     * arm, behind the trunk's front (or above it, when the arm reaches forward). And its outer side.
     */
    const armSides = (s: Side): { post: V3; lateral: V3 } => {
      const S = B.shoulder[s];
      const E = B.elbow[s];
      const d = unit(sub(E, S));
      const v = unit(sub(B.wrist[s], E));
      const fold = sub(v, mul(d, dot(v, d)));
      const behind = sub(mul(girdle.front, -1), mul(d, dot(mul(girdle.front, -1), d)));
      const post = Math.hypot(...fold) > 0.2 ? mul(unit(fold), -1) : Math.hypot(...behind) > 0.3 ? unit(behind) : square(girdle.up, d);
      return { post, lateral: square(sub(mix(S, E, 0.4), girdle.c), d) };
    };
    const arm = (s: Side): string => {
      const S = B.shoulder[s];
      const E = B.elbow[s];
      const W = B.wrist[s];
      const d = unit(sub(E, S));
      const n = square(toCam, d);
      const out = cross(d, n);
      const armTarget = !targetSide || s === targetSide;
      if (main) {
        muscle('', n, [mix(S, E, 0.1), add(mix(S, E, 0.5), out, 2), E], 2.7, [0.1, 0.85]);
        muscle('', n, [mix(S, E, 0.15), add(mix(S, E, 0.55), out, -2), E], 2.7, [0.1, 0.85]);
        muscle('', n, [E, add(mix(E, W, 0.35), out, 1), W], 2.6, [0.04, 0.65], 0.35);
        const { post, lateral } = armSides(s);
        // On a one-sided stretch the other arm is no target, so it never takes the muscle's place.
        const twin = targetSide ? undefined : armSides(s === 'R' ? 'L' : 'R');
        const sc = scapula(s);
        // Triceps: down the back of the upper arm to the point of the elbow.
        muscle('triceps-brachii', post, [add(mix(S, E, 0.14), post, 4.2), add(mix(S, E, 0.5), post, 4.6), add(E, post, 2.2)], 2.6, [0.06, 0.72], 0.45, twin?.post);
        // Posterior deltoid: from the shoulder-blade ridge over the back of the shoulder to the outer upper arm.
        muscle('deltoid-posterior', add(post, lateral), [mix(sc.acromion, sc.root, 0.5), add(add(S, girdle.front, -4.5), girdle.up, 1), add(mix(S, E, 0.42), lateral, 4)], 3, [0.05, 0.9], 0.4, twin && add(twin.post, twin.lateral));
      }
      const svg =
        limb([[S, E, ...RAD.upper, base], [E, W, ...RAD.fore, base], [W, B.hand[s], 3.1, 2.5, skin]] as [V3, V3, number, number, string][]) + flush(!armTarget, s);
      return svg;
    };

    // ----- legs -----
    const leg = (s: Side): string => {
      const k = s === 'R' ? -1 : 1;
      const H = B.hip[s];
      const Kn = B.knee[s];
      const A = B.ankle[s];
      const d = unit(sub(Kn, H));
      const v = unit(sub(A, Kn));
      // Front of the thigh: away from the way the shin folds; for a straight knee, from the toes.
      const toes = unit(sub(B.toe[s], A));
      const foldV = sub(v, mul(d, dot(v, d)));
      const a = Math.hypot(...foldV) > 0.25 ? mul(unit(foldV), -1) : square(add(toes, B.front, 0.3), d);
      // Inner side of the thigh.
      const m = mul(cross(d, a), k);
      const aS = square(Math.hypot(...foldV) > 0.25 ? add(a, d, 1) : a, v);
      const mS = square(m, v);
      const th = (f: number, mm: number, aa: number): V3 => {
        const r = lerp(...RAD.thigh, f);
        return add(add(add(H, d, LEN.thigh * f), m, mm * r), a, aa * r);
      };
      const sh = (f: number, mm: number, aa: number): V3 => {
        const r = lerp(...RAD.shin, f);
        return add(add(add(Kn, v, LEN.shin * f), mS, mm * r), aS, aa * r);
      };
      const pel = (f: number, u: number, side: number): V3 => add(add(add(B.pelvis, B.front, f), B.up, u), B.left, side * k);
      const N = (mm: number, aa: number): V3 => add(mul(m, mm), a, aa);
      const target = !scene.legs || scene.legs.includes(s);

      const patella = add(add(Kn, a, 5.4), d, -1);
      const sitBone = pel(-4, -6.5, 5.5);
      const pubis = pel(6, -3.5, 2.5);
      const pes = add(add(Kn, v, 6.5), mS, 4.2);
      const asis = pel(7, 9, 11.5);
      const crestSide = pel(1, 12, 13.5);
      const trochanter = add(H, m, -8.5);

      const hamEdge = scene.hamstringEdge ? 0.65 : 0;
      const all: (() => void)[] = [
        // Front and outside of the thigh
        () => muscle('vastus-lateralis', N(-0.8, 0.4), [th(0.06, -0.75, 0.25), th(0.45, -0.75, 0.5), th(0.8, -0.45, 0.75), patella], 4.4, [0.05, 0.9]),
        () => muscle('vastus-medialis', N(0.6, 0.8), [th(0.4, 0.35, 0.8), th(0.76, 0.6, 0.75), patella], 2.8, [0.08, 0.88], 0.6),
        () => muscle('rectus-femoris', N(0, 1), [pel(6, 5, 9), th(0.35, -0.1, 0.97), th(0.7, 0, 0.97), patella], 3.4, [0.08, 0.84]),
        () => muscle('sartorius', N(0.2, 0.9), [asis, th(0.3, 0.1, 1), th(0.65, 0.75, 0.6), add(Kn, m, 6), pes], 1.6, [0.04, 0.85]),
        // Inner thigh, deep to superficial
        () => muscle('semimembranosus', N(0.8, -0.5), [sitBone, th(0.35, 0.82 + hamEdge, -0.6), th(0.75, 0.85 + hamEdge, -0.5), add(add(Kn, v, 3), mS, 4)], 2.8, [0.16, 0.88], 0.6),
        () => muscle('semitendinosus', N(0.5, -0.9), [sitBone, th(0.3, 0.5 + hamEdge, -0.85), th(0.65, 0.6 + hamEdge, -0.75), pes], 2.6, [0.06, 0.6]),
        () => muscle('adductor-magnus', N(1, -0.1), [pel(0, -6.5, 4), th(0.3, 0.9, -0.15), th(0.65, 0.92, -0.05), add(add(Kn, d, -3), m, 5.2)], 4.2, [0.03, 0.76], 0.38),
        () => muscle('adductor-brevis', N(0.8, 0.5), [pel(5.5, -3, 2.5), th(0.16, 0.6, 0.45), th(0.34, 0.45, 0.45)], 2.4, [0.04, 0.92]),
        () => muscle('gracilis', N(1, 0.2), [pel(4, -6, 2), th(0.4, 1, 0.22), th(0.85, 0.98, 0.1), add(add(Kn, v, 2), mS, 5.2), pes], 1.9, [0.05, 0.74], 0.4),
        () => muscle('adductor-longus', N(0.7, 0.7), [pubis, th(0.3, 0.72, 0.6), th(0.58, 0.5, 0.65)], 3, [0.05, 0.88]),
        () => muscle('pectineus', N(0.4, 0.9), [pel(6.5, 0, 4), th(0.12, 0.35, 0.85), th(0.24, 0.2, 0.75)], 2.2, [0.03, 0.94]),
        // Outer hip
        () => fan('gluteus-minimus', N(-1, 0.1), [pel(4, 7.5, 12), pel(0, 9, 13), pel(-3, 8, 12.5)], [add(trochanter, a, 2.5), trochanter, add(trochanter, a, -1)]),
        () => fan('gluteus-medius', N(-1, 0), [pel(5, 11, 12.5), crestSide, pel(-5, 11, 12)], [add(trochanter, a, 2), add(trochanter, d, 1), add(trochanter, a, -2.5)]),
        // Gluteus maximus: from the back of the pelvis and the sacrum to the back of the upper thigh bone.
        () => fan('gluteus-maximus', N(-0.5, -0.9), [pel(-6, 10, 6), pel(-9, 2, 3), pel(-6, -7, 1)], [th(0.16, -0.85, -0.45), th(0.24, -0.8, -0.6), th(0.32, -0.65, -0.75)]),
        () => muscle('tfl', N(-0.7, 0.7), [asis, th(0.06, -0.88, 0.6), th(0.34, -0.95, 0.35)], 3.4, [0.03, 0.94], 0.5),
        // Lower leg
        () => muscle('tibialis-anterior', N(-0.3, 1), [sh(0.04, -0.4, 0.6), sh(0.35, -0.4, 0.75), sh(0.95, 0, 0.6)], 2.3, [0.04, 0.75], 0.35),
        () => muscle('gastrocnemius', N(0.6, -0.7), [sh(0, 0.5, -0.5), sh(0.3, 0.65, -0.65), sh(0.6, 0.4, -0.5), sh(1, 0, -0.7)], 3.4, [0.04, 0.62], 0.4),
        () => muscle('', N(-0.8, -0.4), [sh(0, -0.6, -0.2), sh(0.3, -0.75, -0.4), sh(0.9, -0.3, -0.4)], 3, [0.04, 0.7], 0.4),
      ];
      all.forEach((f) => f());

      const foot = add(A, unit(add(v, toes, -0.5)), 3);
      const body = limb([[H, Kn, ...RAD.thigh, base], [Kn, A, ...RAD.shin, base], [foot, B.toe[s], 3.9, 2.7, skin]] as [V3, V3, number, number, string][]);
      // IT band: a sheet of fascia, not muscle – a plain pale strip of constant length from just
      // below the TFL to the outer shin. It never bulges, thins or stretches.
      let band = '';
      if (main && (dot(N(-1, 0.1), toCam) > 0 || levelOf('it-band') !== 'neutral') && target) {
        const line = [th(0.26, -0.98, 0.3), th(0.6, -1, 0.15), th(0.94, -1, 0.1), add(add(Kn, v, 3), mS, -5)];
        if (levelOf('it-band') !== 'neutral') {
          const strip = (cls: string, w: number) => `<path class="${cls}" style="stroke-width:${f1(w)}" d="${line.map(at).map((p, i) => `${i ? 'L' : 'M'}${f1(p.x)} ${f1(p.y)}`).join('')}"/>`;
          band = strip('anat-fascia-edge', 3.6 * K + 1) + strip('anat-fascia', 3.6 * K);
          const track = Array.from({ length: 11 }, (_, i) => at(mix(line[0], line[2], i / 10)));
          anchors['it-band'] = { ...track[5], track };
        }
      }
      return body + (target ? flush(false, s) : flush(true)) + band;
    };

    const part: Record<Part, string> = { trunk, head, armR: arm('R'), armL: arm('L'), legR: leg('R'), legL: leg('L') };
    if (main) for (const k of Object.keys(part) as Part[]) part[k] = `<g class="fig-mannequin"><g class="anat">${part[k]}</g></g>`;
    else for (const k of Object.keys(part) as Part[]) part[k] = `<g class="fig-mannequin fig-mannequin-p">${part[k]}</g>`;
    return part;
  };

  const depthOf = (B: Body, p: Part): number =>
    nearness(
      p === 'trunk' ? B.trunk(0.4).c
      : p === 'head' ? B.head
      : p.startsWith('arm') ? mix(B.shoulder[p[3] as Side], B.wrist[p[3] as Side], 0.5)
      : mix(B.hip[p[3] as Side], B.ankle[p[3] as Side], 0.5),
    );
  const ALL: Part[] = ['legR', 'legL', 'trunk', 'head', 'armR', 'armL'];
  // Figures back to front; within a figure, parts back to front.
  const order = scene.actors.map((_, i) => i).sort((a, b) => nearness(bodies[a].pelvis) - nearness(bodies[b].pelvis));
  let svg = scene.back?.(at) ?? '';
  let onTop = '';
  for (const i of order) {
    const a = scene.actors[i];
    const drawn = drawBody(a, bodies[i]);
    const parts = (a.role !== 'partner' && scene.order) || [...ALL].sort((p, q) => depthOf(bodies[i], p) - depthOf(bodies[i], q));
    for (const p of parts) if (a.inFront?.includes(p)) onTop += drawn[p]; else svg += drawn[p];
  }
  svg += onTop;

  // A whole group's label points at one of its muscles.
  for (const [g, ids] of Object.entries(GROUPS)) {
    const shown = ids.find((id) => anchors[id]);
    if (levels[g] && shown) anchors[g] = anchors[shown];
  }

  const joints = bodies.map((B) => {
    const j: Joints = { pelvis: at(B.pelvis), head: at(B.head), neckBase: at(B.neckBase) };
    for (const s of ['R', 'L'] as Side[]) {
      for (const k of ['hip', 'knee', 'ankle', 'toe', 'shoulder', 'elbow', 'wrist', 'hand'] as const) j[k + s] = at(B[k][s]);
    }
    return j;
  });
  return { svg, joints, anchors };
}

/** Convex hull (Andrew's monotone chain). */
function hull(pts: Pt[]): Pt[] {
  const p = [...pts].sort((a, b) => a.x - b.x || a.y - b.y);
  const turn = (o: Pt, a: Pt, b: Pt) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (list: Pt[]) => {
    const out: Pt[] = [];
    for (const q of list) {
      while (out.length >= 2 && turn(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop();
      out.push(q);
    }
    return out.slice(0, -1);
  };
  return [...half(p), ...half(p.reverse())];
}
