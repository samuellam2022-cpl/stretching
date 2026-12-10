/**
 * Side-lying quad stretch seen from in FRONT of the person, about 45° above the floor.
 *
 * The person lies on their left side facing the camera, head to the right. From here the mat
 * and floor show that they are lying down, the front of the top (right) thigh faces the
 * camera, and the shin can be seen folding back behind it, toward the buttock.
 *
 * Simple 3D, in the figure's units (≈ cm): x = toward the head (right in the picture),
 * y = away from the camera (behind the person's back), z = up from the floor. Points are
 * projected straight on to the picture and drawn with the same muscle shapes as the other
 * views (anatomy.ts).
 */
import { capsulePath, drawJobs, fanSvg, muscleSvg, type Job, type Level } from './anatomy';
import type { Anchor, Joints, MuscleLevel, Pt } from './engine';

type V = [number, number, number];

export interface SideLyingSpec {
  /** Where the pelvis (on the floor) sits in the picture. */
  x: number;
  y: number;
}

/** Muscles drawn in this view, with the group tag that also colours them. */
const GROUP_OF: Record<string, string> = {
  'vastus-lateralis': 'quadriceps',
  'vastus-medialis': 'quadriceps',
  'rectus-femoris': 'quadriceps',
  'psoas-major': 'hip-flexors',
  iliacus: 'hip-flexors',
};

const SCALE = 1.5;
/** Camera height above the floor, and a slight turn so the mat reads as a floor. */
const PITCH = 45;
const YAW = 3;

const rad = (d: number) => (d * Math.PI) / 180;
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const sub = (a: V, b: V): V => add(a, b, -1);
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V): V => mul(a, 1 / (Math.hypot(...a) || 1));
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a: V, b: V, t: number): V => add(mul(a, 1 - t), b, t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const f1 = (n: number) => Math.round(n * 10) / 10;

/** Trunk at distance x from the pelvis: [x, half-width (side to side), half-thickness (front to back)]. */
const GIRTH: [number, number, number][] = [
  [-7, 11, 7],
  [2, 16, 10],
  [19, 13, 9],
  [36, 16, 11],
  [46, 15, 9],
  [51, 8, 6],
];
function girth(x: number): [number, number] {
  for (let i = 1; i < GIRTH.length; i++) {
    const [x0, w0, h0] = GIRTH[i - 1];
    const [x1, w1, h1] = GIRTH[i];
    if (x <= x1) {
      const k = Math.max(0, (x - x0) / (x1 - x0));
      const s = k * k * (3 - 2 * k);
      return [lerp(w0, w1, s), lerp(h0, h1, s)];
    }
  }
  return [8, 6];
}
/** Height of the middle of the trunk: level from hips to shoulders, so the spine is straight. */
const TRUNK_Z = 19;
/** Point on the trunk's surface: deg 0 = front (facing the camera), + = toward the upper (right) side. */
function trunk(x: number, deg: number): V {
  const [w, h] = girth(x);
  return [x, -h * Math.cos(rad(deg)), TRUNK_Z + w * Math.sin(rad(deg))];
}

/** Elbow of a straight-ish arm from S toward target T, bending toward `hint`; returns [elbow, wrist]. */
function reach(S: V, T: V, upper: number, fore: number, hint: V): [V, V] {
  const to = sub(T, S);
  const dist = Math.min(Math.hypot(...to), upper + fore - 0.6);
  const dir = unit(to);
  const a = (upper * upper - fore * fore + dist * dist) / (2 * dist);
  const up = unit(sub(hint, mul(dir, dot(hint, dir))));
  return [add(add(S, dir, a), up, Math.sqrt(Math.max(0, upper * upper - a * a))), add(S, dir, dist)];
}

export interface SideLyingFrame {
  svg: string;
  joints: Joints;
  anchors: Record<string, Anchor>;
}

export function sideLyingView(spec: SideLyingSpec, t: number, levels: Record<string, MuscleLevel>): SideLyingFrame {
  const cy = Math.cos(rad(YAW));
  const sy = Math.sin(rad(YAW));
  const cp = Math.cos(rad(PITCH));
  const sp = Math.sin(rad(PITCH));
  const at = ([x, y, z]: V): Pt => ({
    x: spec.x + SCALE * (x * cy - y * sy),
    y: spec.y - SCALE * (z * cp + (x * sy + y * cy) * sp),
  });
  const levelOf = (id: string): Level => levels[id] ?? levels[GROUP_OF[id]] ?? 'neutral';
  const anchors: Record<string, Anchor> = {};

  // ---------- drawing helpers ----------
  const path = (pts: V[], cls: string) =>
    `<path class="${cls}" d="${pts.map(at).map((p, i) => `${i ? 'L' : 'M'}${f1(p.x)} ${f1(p.y)}`).join('')}Z"/>`;
  const capsule = (a: V, b: V, ra: number, rb: number, cls: string) =>
    `<path class="${cls}" d="${capsulePath(at(a), at(b), ra * SCALE, rb * SCALE)}"/>`;
  /** Limb segments with a background-coloured outline that separates them from what is behind. */
  const limb = (parts: [V, V, number, number, string][]) =>
    parts.map(([a, b, ra, rb]) => capsule(a, b, ra, rb, 'fig-o')).join('') +
    parts.map(([a, b, ra, rb, cls]) => capsule(a, b, ra, rb, cls)).join('');
  let layer = 0;
  const muscle = (id: string, pts: V[], w: number, belly: [number, number], peak = 0.45): Job => ({
    id,
    i: layer++,
    draw: (cls) => muscleSvg({ id, path: pts.map(at), w: w * SCALE, belly, peak }, cls),
  });
  const fan = (id: string, origin: V[], insertion: V[]): Job => ({
    id,
    i: layer++,
    draw: (cls) => fanSvg({ id, origin: origin.map(at), insertion: insertion.map(at) }, cls),
  });

  // ---------- floor: a mat, and the body's shadow on it ----------
  const rect = (x0: number, x1: number, y0: number, y1: number, z: number): V[] => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]];
  const shadow = at([2, 3, 0]);
  const ground =
    path([[-98, -34, 0], [101, -34, 0], [101, -34, -3], [-98, -34, -3]], 'prop-dark') +
    path(rect(-98, 101, -34, 42, 0), 'mat-solid') +
    `<ellipse class="anat-shade" cx="${f1(shadow.x)}" cy="${f1(shadow.y)}" rx="${f1(92 * SCALE)}" ry="${f1(17 * SCALE)}" transform="rotate(${-f1((Math.atan2(sy * sp, cy) * 180) / Math.PI)} ${f1(shadow.x)} ${f1(shadow.y)})"/>`;

  // ---------- the top (right) leg: hip straight, knee folding back ----------
  const hipR: V = [0, 0, 27]; // straight above the lower hip: the pelvis stays stacked
  const back = lerp(0, 0.13, t); // the thigh draws back a touch as the heel comes in
  const u = unit([-1, back, -0.14]); // along the thigh; the knee rests on the lower knee
  const lat = unit(sub([0, 0, 1], mul(u, u[2]))); // outer side of the thigh: up
  const post = cross(u, lat)[1] > 0 ? cross(u, lat) : mul(cross(u, lat), -1); // back of the thigh: away from the camera
  const ant = mul(post, -1);
  const bend = rad(lerp(112, 150, t));
  const v = unit(add(mul(u, Math.cos(bend)), post, Math.sin(bend))); // along the shin
  const shinFront = unit(add(mul(u, Math.sin(bend)), post, -Math.cos(bend)));
  const knee = add(hipR, u, 43);
  const ankle = add(knee, v, 41);
  const heel = add(add(ankle, v, 2.5), shinFront, -2.5);
  const toes = add(ankle, unit(add(v, shinFront, 0.8)), 14);
  const th = (f: number, l: number, a: number): V => {
    const r = lerp(9.9, 6.4, f);
    return add(add(add(hipR, u, 43 * f), lat, l * r), ant, a * r);
  };
  const sh = (f: number, l: number, a: number): V => {
    const r = lerp(6.5, 4.1, f);
    return add(add(add(knee, v, 41 * f), lat, l * r), shinFront, a * r);
  };
  const patella = add(add(knee, ant, 5), u, 1);

  const shinR =
    limb([[knee, ankle, 6.5, 4.1, 'anat-base'], [heel, toes, 3.9, 2.6, 'anat-skin']]) +
    drawJobs(
      [
        muscle('tibialis-anterior', [sh(0.05, 0.4, 0.5), sh(0.35, 0.4, 0.7), sh(0.95, 0.2, 0.6)], 2.4, [0.05, 0.75], 0.35),
        muscle('gastrocnemius', [sh(0, 0.5, -0.5), sh(0.3, 0.6, -0.7), sh(0.65, 0.4, -0.5), sh(1, 0, -0.6)], 3.6, [0.04, 0.65], 0.4),
      ],
      levelOf,
      anchors,
    );

  // Hip flexors are deep, so they are drawn only when they are a target: from the lower spine and
  // the inside of the pelvis, over its front rim, to the top of the thigh bone.
  const rim = add(add(hipR, ant, 7), [1, 0, 0], 3);
  const flexorEnd = th(0.17, -0.25, 0.7);
  const flexors = [
    muscle('iliacus', [trunk(12, 48), trunk(7, 38), rim, flexorEnd], 2.8, [0.02, 0.82], 0.4),
    muscle('psoas-major', [trunk(25, 10), trunk(14, 18), rim, flexorEnd], 2.6, [0.04, 0.86], 0.5),
  ].filter((job) => levelOf(job.id) !== 'neutral');

  const thighJobs = [
    muscle('', [th(0.02, -0.7, 0.3), th(0.4, -0.75, 0.4), th(0.85, -0.6, 0.2)], 3.4, [0.04, 0.85]),
    muscle('vastus-medialis', [th(0.3, -0.35, 0.8), th(0.72, -0.6, 0.75), patella], 3, [0.06, 0.88], 0.62),
    muscle('vastus-lateralis', [th(0.05, 0.75, 0.2), th(0.4, 0.68, 0.65), th(0.78, 0.5, 0.75), patella], 4.4, [0.05, 0.9]),
    muscle('rectus-femoris', [add(add(hipR, ant, 6.5), [1, 0, 0], 4.5), th(0.3, 0.1, 0.98), th(0.7, 0.02, 0.98), patella, sh(0.12, 0, 0.75)], 3.6, [0.08, 0.72]),
    ...flexors,
  ];
  const thighR = limb([[hipR, knee, 9.9, 6.4, 'anat-base']]) + drawJobs(thighJobs, levelOf, anchors);

  // ---------- the lower (left) leg: straight along the mat ----------
  const hipL: V = [0, 0, 10];
  const kneeL: V = [-43, -2, 8];
  const ankleL: V = [-84, 0, 6];
  const lt = (f: number, z: number): V => add(mix(hipL, kneeL, f), [0, -0.7 * lerp(9.9, 6.4, f), z * lerp(9.9, 6.4, f)]);
  const ls = (f: number, z: number): V => add(mix(kneeL, ankleL, f), [0, -0.7 * lerp(6.5, 4.1, f), z * lerp(6.5, 4.1, f)]);
  const legL =
    '<g class="anat-far">' +
    limb([[hipL, kneeL, 9.9, 6.4, 'anat-base'], [kneeL, ankleL, 6.5, 4.1, 'anat-base'], [[-86, 2, 4.5], [-90, -12, 5], 3.9, 2.6, 'anat-skin']]) +
    drawJobs(
      [
        muscle('', [lt(0.1, -0.2), lt(0.5, -0.1), lt(0.95, 0)], 4, [0.04, 0.9]),
        muscle('', [ls(0.05, 0.2), ls(0.35, 0.3), ls(0.95, 0.2)], 2.6, [0.04, 0.75], 0.35),
      ],
      () => 'neutral',
      {},
    ) +
    '</g>';

  // ---------- trunk and head ----------
  // Outline of the trunk: the highest and lowest point, on the picture, of slices along it.
  const top: Pt[] = [];
  const bottom: Pt[] = [];
  for (let x = -7; x <= 51; x += 2) {
    const ring: Pt[] = [];
    for (let deg = 0; deg < 360; deg += 10) ring.push(at(trunk(x, deg)));
    ring.sort((a, b) => a.y - b.y);
    top.push(ring[0]);
    bottom.unshift(ring[ring.length - 1]);
  }
  const trunkShape = (cls: string) => `<path class="${cls}" d="${[...top, ...bottom].map((p, i) => `${i ? 'L' : 'M'}${f1(p.x)} ${f1(p.y)}`).join('')}Z"/>`;
  const shoulderR: V = [44, 1, 34];
  const shoulderL: V = [45, -3, 8];
  const trunkJobs: Job[] = [
    muscle('abdominals', [trunk(0, -14), trunk(12, -15), trunk(22, -15), trunk(31, -14)], 3.2, [0.03, 0.97], 0.55),
    muscle('abdominals', [trunk(0, 14), trunk(12, 15), trunk(22, 15), trunk(31, 14)], 3.2, [0.03, 0.97], 0.55),
    fan('obliques', [trunk(31, 30), trunk(30, 52), trunk(28, 75)], [trunk(5, 30), trunk(7, 52), trunk(9, 78)]),
    fan('pectoralis-major', [trunk(31, 8), trunk(38, 3), trunk(45, 6)], [add(shoulderR, [-5, -5, -1]), add(shoulderR, [-3, -6, -1]), add(shoulderR, [0, -6, -1])]),
    fan('pectoralis-major', [trunk(31, -8), trunk(38, -3), trunk(45, -6)], [add(shoulderL, [-5, -4, 3]), add(shoulderL, [-3, -5, 2]), add(shoulderL, [0, -5, 2])]),
  ];
  const torso = trunkShape('fig-o') + trunkShape('anat-base') + drawJobs(trunkJobs, levelOf, anchors);

  const headC: V = [69, -1, 20];
  const hc = at(headC);
  const skull = (cls: string) =>
    `<ellipse class="${cls}" cx="${f1(hc.x)}" cy="${f1(hc.y)}" rx="${f1(10.8 * SCALE)}" ry="${f1(9.4 * SCALE)}"/>`;
  const head =
    limb([[[48, 0, 19], [60, 0, 20], 4.8, 4.8, 'anat-base']]) + skull('fig-o') + skull('anat-skin') + capsule([67.5, -9, 20], [66.5, -12.5, 20], 1.5, 1.2, 'anat-edge-skin');

  // ---------- arms ----------
  const arm = (S: V, E: V, W: V, H: V, jobs: Job[]) =>
    limb([[S, E, 5.9, 4.4, 'anat-base'], [E, W, 4.4, 3.1, 'anat-base'], [W, H, 3.1, 2.6, 'anat-skin']]) + drawJobs(jobs, levelOf, anchors);
  // Lower arm: along the mat under the head, forearm toward the camera.
  const eL: V = [72, -6, 5];
  const wL: V = [88, -25, 4];
  const armL = `<g class="anat-far">${arm(shoulderL, eL, wL, [93, -32, 4], [
    muscle('', [mix(shoulderL, eL, 0.1), add(mix(shoulderL, eL, 0.5), [0, -1, 1]), eL], 2.8, [0.1, 0.85]),
    muscle('', [eL, add(mix(eL, wL, 0.35), [0, 0, 1]), wL], 2.4, [0.04, 0.65], 0.35),
  ])}</g>`;
  // Upper arm: reaching back along the body to hold the ankle.
  const [eR, wR] = reach(shoulderR, add(ankle, v, -2), 30, 26, [0, 0.4, 1]);
  const hR = add(wR, unit(sub(add(ankle, v, 1), wR)), 6);
  const armR = arm(shoulderR, eR, wR, hR, [
    muscle('triceps', [mix(shoulderR, eR, 0.12), add(mix(shoulderR, eR, 0.5), [0, 1.5, 1.5]), eR], 2.8, [0.08, 0.85]),
    muscle('biceps', [mix(shoulderR, eR, 0.15), add(mix(shoulderR, eR, 0.55), [0, -2.5, -0.5]), eR], 2.8, [0.1, 0.85]),
    muscle('forearm-flexors', [eR, add(mix(eR, wR, 0.35), [0, -0.5, 0.5]), wR], 2.6, [0.04, 0.65], 0.35),
    fan('anterior-deltoid', [add(shoulderR, [3, -5, 1]), add(shoulderR, [5, -1, 3]), add(shoulderR, [4, 3, 3])], [
      add(mix(shoulderR, eR, 0.42), [0, -2.5, 0]),
      add(mix(shoulderR, eR, 0.48), [0, 0, 1]),
      add(mix(shoulderR, eR, 0.42), [0, 2, 1]),
    ]),
  ]);

  // A label for a whole group points at its first drawn muscle.
  for (const [id, group] of Object.entries(GROUP_OF)) if (levels[group] && anchors[id]) anchors[group] ??= anchors[id];

  const svg = `${ground}<g class="fig-mannequin"><g class="anat">${shinR}${armL}${legL}${torso}${head}${armR}${thighR}</g></g>`;
  return { svg, anchors, joints: { hipR: at(hipR), kneeR: at(knee), ankleR: at(ankle), heelR: at(heel), toeR: at(toes), head: hc } };
}
