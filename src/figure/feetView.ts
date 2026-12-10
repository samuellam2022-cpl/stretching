/**
 * Lying hamstring stretches seen from the FEET end, slightly above.
 *
 * With the person on their back and one leg straight up, the back of that thigh faces the
 * feet, so this is the view that shows the hamstrings while the leg moves left or right
 * (the side view can't show that). The camera is also turned a little (`yaw`) toward the
 * outer or the inner side of the raised leg.
 *
 * Simple 3D: x = the person's LEFT, y = toward the head, z = up from the floor, in the
 * figure's units (≈ cm). Points are projected straight on to the picture, then drawn with the
 * same muscle shapes as the side view (anatomy.ts). The raised leg is the RIGHT leg, so from
 * the feet its outer (lateral) side is on the left of the picture.
 */
import { capsulePath, drawJobs, fanSvg, muscleSvg, type Job, type Level } from './anatomy';
import type { Joints, MuscleLevel, Pt } from './engine';

type V = [number, number, number];

export interface FeetViewSpec {
  /** Final sideways tilt of the raised leg in degrees: + = across to the left, − = out to the right. */
  tilt: number;
  /** Final turn of the toes in degrees: + = inward (left), − = outward. */
  turn: number;
  /** Camera turn in degrees: + = toward the person's right (outer side of the leg), − = toward the inner side. */
  yaw: number;
  /** Which hand holds the strap. */
  hand: 'R' | 'L';
  /** Where the pelvis sits in the picture. */
  x: number;
  y: number;
}

/** Muscles drawn in this view, with the group tag that also colours them. */
const GROUP_OF: Record<string, string> = {
  'biceps-femoris': 'hamstrings',
  semitendinosus: 'hamstrings',
  semimembranosus: 'hamstrings',
  gracilis: 'adductors',
  'adductor-magnus': 'adductors',
  'it-band': 'lateral-thigh',
};

const SCALE = 1.3;
/** How far above the floor the camera looks down from, in degrees. */
const PITCH = 26;
/** Hip flexion of the raised leg. */
const FLEX = 84;

const rad = (d: number) => (d * Math.PI) / 180;
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const mix = (a: V, b: V, t: number): V => add(mul(a, 1 - t), b, t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const f1 = (n: number) => Math.round(n * 10) / 10;

/** Trunk at distance y from the pelvis: [y, half-width, half-thickness]. */
const GIRTH: [number, number, number][] = [
  [-7, 11, 7],
  [2, 16, 10],
  [19, 13, 9],
  [36, 16.5, 11],
  [46, 15, 9],
  [51, 8, 6],
];
function girth(y: number): [number, number] {
  for (let i = 1; i < GIRTH.length; i++) {
    const [y0, w0, h0] = GIRTH[i - 1];
    const [y1, w1, h1] = GIRTH[i];
    if (y <= y1) {
      const k = (y - y0) / (y1 - y0);
      const s = k * k * (3 - 2 * k);
      return [lerp(w0, w1, s), lerp(h0, h1, s)];
    }
  }
  return [8, 6];
}
/** Point on the trunk's surface: deg 0 = front (facing the ceiling), + = toward the person's left. */
function trunk(y: number, deg: number): V {
  const [w, h] = girth(y);
  return [w * Math.sin(rad(deg)), y, h + h * Math.cos(rad(deg))];
}

export interface FeetFrame {
  svg: string;
  joints: Joints;
  anchors: Record<string, Pt>;
}

export function feetView(spec: FeetViewSpec, t: number, levels: Record<string, MuscleLevel>): FeetFrame {
  const cy = Math.cos(rad(spec.yaw));
  const sy = Math.sin(rad(spec.yaw));
  const cp = Math.cos(rad(PITCH));
  const sp = Math.sin(rad(PITCH));
  const at = ([x, y, z]: V): Pt => ({
    x: spec.x + SCALE * (x * cy - y * sy),
    y: spec.y - SCALE * (z * cp + (x * sy + y * cy) * sp),
  });

  const levelOf = (id: string): Level => levels[id] ?? levels[GROUP_OF[id]] ?? 'neutral';
  const anchors: Record<string, Pt> = {};

  // ---------- drawing helpers ----------
  const capsule = (a: V, b: V, ra: number, rb: number, cls: string) =>
    `<path class="${cls}" d="${capsulePath(at(a), at(b), ra * SCALE, rb * SCALE)}"/>`;
  /** Limb segments with a background-coloured outline that separates them from what is behind. */
  const limb = (parts: [V, V, number, number, string][]) =>
    parts.map(([a, b, ra, rb]) => capsule(a, b, ra, rb, 'fig-o')).join('') +
    parts.map(([a, b, ra, rb, cls]) => capsule(a, b, ra, rb, cls)).join('');
  let layer = 0;
  const muscle = (id: string, path: V[], w: number, belly: [number, number], peak = 0.45, bands?: number[]): Job => ({
    id,
    i: layer++,
    draw: (cls) => muscleSvg({ id, path: path.map(at), w: w * SCALE, belly, peak, bands }, cls),
  });
  const fan = (id: string, origin: V[], insertion: V[]): Job => ({
    id,
    i: layer++,
    draw: (cls) => fanSvg({ id, origin: origin.map(at), insertion: insertion.map(at) }, cls),
  });
  const bone = (p: V, r: number) => `<circle class="anat-bone" cx="${f1(at(p).x)}" cy="${f1(at(p).y)}" r="${f1(r * SCALE)}"/>`;

  // ---------- head and trunk (lying flat, back on the floor) ----------
  const hc = at([0, 70, 11]);
  const skull = (cls: string) =>
    `<ellipse class="${cls}" cx="${f1(hc.x)}" cy="${f1(hc.y)}" rx="${f1(9.4 * SCALE)}" ry="${f1(10.6 * SCALE)}"/>`;
  const head =
    limb([[[0, 48, 11], [0, 62, 11], 4.8, 4.8, 'anat-base']]) + skull('fig-o') + skull('anat-skin') + capsule([0, 70, 20], [0, 68, 23.5], 1.5, 1.2, 'anat-skin');

  const slices = (cls: string, grow: number) => {
    let s = '';
    for (let y = 51; y >= -7; y -= 2) {
      const [w, h] = girth(y);
      const c = at([0, y, h]);
      s += `<ellipse class="${cls}" cx="${f1(c.x)}" cy="${f1(c.y)}" rx="${f1((w * cy + grow) * SCALE)}" ry="${f1((h * cp + grow) * SCALE)}"/>`;
    }
    return s;
  };
  const shoulder = (s: number): V => [16.5 * s, 44, 11];
  const trunkJobs: Job[] = [];
  for (const s of [-1, 1]) {
    trunkJobs.push(
      fan('obliques', [trunk(30, 75 * s), trunk(26, 55 * s), trunk(24, 38 * s)], [trunk(6, 80 * s), trunk(4, 60 * s), trunk(3, 36 * s)]),
      fan('pectoralis-major', [trunk(29, 10 * s), trunk(37, 5 * s), trunk(45, 14 * s)], [add(shoulder(s), [-s, -6, 6]), add(shoulder(s), [0, -4, 6]), add(shoulder(s), [0, -1, 6])]),
      muscle('abdominals', [trunk(-1, 10 * s), trunk(10, 15 * s), trunk(20, 18 * s), trunk(30, 17 * s)], 3, [0.03, 0.97], 0.55, [0.35, 0.55, 0.75]),
    );
  }
  const torso = slices('fig-o', 0.4) + slices('anat-base', 0) + drawJobs(trunkJobs, levelOf, anchors);

  // ---------- arms: one holds the strap, the other rests on the floor ----------
  const armOf = (s: 1 | -1, holding: boolean) => {
    const S = shoulder(s);
    // The strap hand follows the leg a little; on the raised leg's own side it stays outside the leg.
    const own = s < 0;
    const k = own ? t : 0.6 * t;
    const E: V = holding ? mix([(own ? 32 : 26) * s, 26, 7], [(own ? 43 : 33) * s, 34, 7], k) : [23 * s, 18, 7];
    const W: V = holding ? mix([(own ? 36 : 25) * s, 12, 27], [(own ? 56 : 37) * s, 18, 24], k) : [27 * s, -4, 5];
    const H: V = holding ? add(W, [0, -2, 7]) : [28 * s, -13, 4];
    const u = (f: number, dx: number, dz: number): V => add(mix(S, E, f), [dx * s, 0, dz]);
    const v = (f: number, dx: number, dz: number): V => add(mix(E, W, f), [dx * s, 0, dz]);
    const jobs = [
      muscle('triceps', [u(0.1, 2, -2), u(0.5, 4, -1), u(1, 1, 0)], 2.4, [0.1, 0.85]),
      muscle('biceps', [u(0.05, 0, 3), u(0.5, -0.5, 3.5), u(0.9, 0, 2), v(0.12, 0, 1.5)], 2.8, [0.15, 0.85], 0.55),
      muscle('forearm-flexors', [v(0, -1.5, 0), v(0.35, -1.8, 1), v(1, 0, 0)], 2.2, [0.04, 0.65], 0.35),
      muscle('', [v(0, 1.5, 0.5), v(0.35, 2, 1), v(1, 0.5, 0)], 2, [0.04, 0.65], 0.35),
      fan('anterior-deltoid', [add(S, [-4 * s, 2, 5]), add(S, [0, 4, 5]), add(S, [4.5 * s, 1, 2])], [u(0.4, -2, 3), u(0.46, 0.5, 3), u(0.4, 3, 1)]),
    ];
    const svg =
      limb([[S, E, 5.9, 4.4, 'anat-base'], [E, W, 4.4, 3.1, 'anat-base'], [W, H, 3.1, 2.4, 'anat-skin']]) + drawJobs(jobs, levelOf, anchors);
    return { hand: H, svg };
  };
  const holding = armOf(spec.hand === 'L' ? 1 : -1, true);
  const resting = armOf(spec.hand === 'L' ? -1 : 1, false);

  // ---------- the other (left) leg: straight, flat on the floor, pointing at the camera ----------
  const hipL: V = [8.5, 0, 10];
  const kneeL: V = [13, -43, 8];
  const ankleL: V = [18, -84, 6];
  const lt = (f: number, dx: number, up: number): V => add(mix(hipL, kneeL, f), [dx * lerp(9.9, 6.4, f), 0, up * lerp(9.9, 6.4, f)]);
  const ls = (f: number, dx: number, up: number): V => add(mix(kneeL, ankleL, f), [dx * lerp(6.5, 4.1, f), 0, up * lerp(6.5, 4.1, f)]);
  const legL =
    '<g class="anat-far">' +
    limb([[hipL, kneeL, 9.9, 6.4, 'anat-base'], [kneeL, ankleL, 6.5, 4.1, 'anat-base']]) +
    drawJobs(
      [
        muscle('', [lt(-0.05, 0.7, 0.2), lt(0.45, 0.7, 0.3), lt(0.95, 0.35, 0.6)], 5, [0.03, 0.92]),
        muscle('', [lt(0, -0.6, 0.2), lt(0.5, -0.65, 0.35), lt(0.95, -0.35, 0.6)], 5, [0.04, 0.95], 0.5),
        muscle('', [lt(-0.1, 0.1, 0.5), lt(0.45, 0.05, 0.85), lt(1, 0, 0.8)], 4.2, [0.04, 0.86]),
        muscle('', [ls(0.05, -0.6, 0.2), ls(0.35, -0.75, 0.2), ls(0.95, -0.3, 0.2)], 2.6, [0.04, 0.6], 0.35),
        muscle('', [ls(0.08, 0.4, 0.6), ls(0.35, 0.5, 0.6), ls(0.95, 0, 0.7)], 2.3, [0.04, 0.7], 0.35),
      ],
      () => 'neutral',
      {},
    ) +
    bone(lt(1, 0, 0.95), 2.2) +
    limb([[[18, -86, 4.2], [20, -87, 17], 4, 3.2, 'anat-skin']]) +
    '</g>';

  // ---------- the raised (right) leg ----------
  const tilt = rad(spec.tilt * t);
  const turn = rad(spec.turn * t);
  const flex = rad(FLEX);
  const tip = (v: V): V => [v[0] * Math.cos(tilt) + v[2] * Math.sin(tilt), v[1], v[2] * Math.cos(tilt) - v[0] * Math.sin(tilt)];
  // Along the leg; its front (toward the head when the leg is up); its inner side.
  const d = tip([0, -Math.cos(flex), Math.sin(flex)]);
  const ant0 = tip([0, Math.sin(flex), Math.cos(flex)]);
  const med0 = tip([1, 0, 0]);
  const ant = add(mul(ant0, Math.cos(turn)), med0, Math.sin(turn));
  const med = add(mul(med0, Math.cos(turn)), ant0, -Math.sin(turn));

  const hip: V = [-8.5, 0, 11];
  const knee = add(hip, d, 43);
  const ankle = add(hip, d, 84);
  /** Offset from the bone: m = toward the inner side (− = outer), p = toward the back of the leg. */
  const off = (c: V, m: number, p: number): V => add(add(c, med, m), ant, -p);
  const th = (f: number, m: number, p: number) => off(add(hip, d, 43 * f), m * lerp(9.9, 6.4, f), p * lerp(9.9, 6.4, f));
  const sh = (f: number, m: number, p: number) => off(add(knee, d, 41 * f), m * lerp(6.5, 4.1, f), p * lerp(6.5, 4.1, f));
  const below = (k: number, m: number, p: number) => off(add(knee, d, k), m, p);

  // On the pelvis, so they stay put while the leg moves.
  const sitBone = add(hip, [2.5, -6.5, -4]);
  const pubis = add(hip, [7.5, -5, 1]);
  const fibHead = below(3, -5, 2);
  const pes = below(7, 4, -0.5); // pes anserinus, inner shin
  const heel = off(add(ankle, d, 3), 0, 3.5);
  const ball = off(add(ankle, d, 5), 0, -12);
  const toes = off(add(ankle, d, 4.5), 0, -15);

  const legJobs: Job[] = [
    // Outer and inner quadriceps showing at the edges
    muscle('quadriceps', [th(0.05, -0.8, 0), th(0.5, -0.85, -0.1), below(-2, -3.5, -2)], 3.6, [0.05, 0.9]),
    muscle('quadriceps', [th(0.35, 0.75, -0.2), th(0.75, 0.8, -0.1), below(-1, 4, -2)], 2.8, [0.1, 0.9], 0.65),
    // Buttock: from the sacrum and pelvis to the outer, upper thigh bone and IT band
    fan('gluteus-maximus', [add(hip, [-6, 8, -4]), add(hip, [1, -3, -9.5]), add(hip, [7, -6, -7])], [th(0.16, -0.95, 0.2), th(0.26, -0.6, 0.75), th(0.22, 0, 0.95)]),
    // Inner thigh
    muscle('adductor-magnus', [add(sitBone, [2.5, 1, 1]), th(0.25, 0.62, 0.6), th(0.6, 0.78, 0.42), below(-3, 5, 1)], 4.4, [0.03, 0.75], 0.4),
    muscle('gracilis', [pubis, th(0.35, 0.95, 0.2), th(0.8, 0.95, 0.25), below(1, 5.4, 1.5), pes], 2, [0.05, 0.7], 0.4),
    // Hamstrings, deep to superficial
    muscle('semimembranosus', [sitBone, th(0.3, 0.3, 0.85), th(0.7, 0.55, 0.75), below(2.5, 4, 2)], 3.7, [0.18, 0.88], 0.6),
    muscle('biceps-femoris', [th(0.42, -0.35, 0.5), th(0.7, -0.65, 0.6), fibHead], 2.6, [0.08, 0.85], 0.55),
    muscle('semitendinosus', [sitBone, th(0.3, 0.12, 0.95), th(0.66, 0.35, 0.92), below(1, 4.8, 2.5), pes], 3, [0.06, 0.6], 0.42),
    muscle('biceps-femoris', [sitBone, th(0.3, -0.28, 0.9), th(0.7, -0.55, 0.8), fibHead], 3.9, [0.06, 0.85], 0.48),
    // Outer thigh: from the crest of the hip bone, down the side of the thigh, to the outer shin
    muscle('it-band', [add(hip, [-6, 10, 1]), th(0.2, -0.98, -0.02), th(0.7, -0.95, 0.12), below(2.5, -4.6, -1)], 1.5, [0.02, 0.98], 0.4),
    // Outer shin, then calf
    muscle('', [fibHead, sh(0.4, -0.85, 0.1), sh(0.95, -0.7, 0.3)], 2.2, [0.04, 0.75], 0.4),
    muscle('soleus', [sh(0.15, 0, 0.5), sh(0.55, 0, 0.7), heel], 5, [0.05, 0.8], 0.5),
    muscle('gastrocnemius', [below(-2.5, -2.2, 3.5), sh(0.2, -0.5, 0.85), sh(0.42, -0.4, 0.85), sh(0.7, 0, 0.8), heel], 3, [0.05, 0.58], 0.4),
    muscle('gastrocnemius', [below(-2.5, 2.2, 3.5), sh(0.22, 0.5, 0.85), sh(0.46, 0.4, 0.85), sh(0.72, 0, 0.8), heel], 3.1, [0.05, 0.62], 0.42),
  ];
  const legR =
    limb([[hip, knee, 9.9, 6.4, 'anat-base'], [knee, ankle, 6.5, 4.1, 'anat-base'], [toes, heel, 3.4, 3.9, 'anat-skin']]) +
    drawJobs(legJobs, levelOf, anchors) +
    bone(sitBone, 1.4) +
    bone(fibHead, 1);

  // A label for a whole group points at one of its muscles.
  for (const [id, group] of Object.entries(GROUP_OF)) if (levels[group] && anchors[id]) anchors[group] ??= anchors[id];

  // ---------- strap: round the ball of the foot and down, behind the leg, to the hand ----------
  const b1 = at(off(ball, 3.6, 0));
  const b2 = at(off(ball, -3.6, 0));
  const h = at(holding.hand);
  const line = (...pts: Pt[]) => `<path class="strap" d="${pts.map((p, i) => `${i ? 'L' : 'M'}${f1(p.x)} ${f1(p.y)}`).join('')}"/>`;
  const grip = capsule(add(holding.hand, [0, 0, -3]), holding.hand, 3, 2.8, 'anat-skin');
  const group = (s: string) => `<g class="fig-mannequin"><g class="anat">${s}</g></g>`;

  const svg =
    group(head + torso + resting.svg + legL + holding.svg) + line(b1, h, b2) + group(grip + legR) + line(b1, b2);
  return { svg, anchors, joints: { hipR: at(hip), kneeR: at(knee), ankleR: at(ankle), toeR: at(toes), head: hc } };
}
