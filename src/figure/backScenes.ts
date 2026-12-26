/**
 * Back stretches (upper back and lats), drawn with the 3D figure (figure3d.ts), mostly seen from
 * behind or three-quarter behind so the back muscles face the camera.
 *
 * World axes: x = right in the picture, y = away from the camera, z = up. Here most people face
 * away from the camera (+y), so their RIGHT side is on the right of the picture.
 */
import { add, mix, mul, solve, unit, type Body, type Pose3, type Reach3, type Scene3, type V3 } from './figure3d';
import type { Pt } from './engine';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const rad = (d: number) => (d * Math.PI) / 180;
const f1 = (n: number) => Math.round(n * 10) / 10;
const sin = (d: number) => Math.sin(rad(d));
const cos = (d: number) => Math.cos(rad(d));

type At = (p: V3) => Pt;
const path = (at: At, pts: V3[], close = true) => pts.map(at).map((p, i) => `${i ? 'L' : 'M'}${f1(p.x)} ${f1(p.y)}`).join('') + (close ? 'Z' : '');
const quad = (at: At, pts: V3[], cls: string) => `<path class="${cls}" d="${path(at, pts)}"/>`;
/** A box from corner (x0, y0, z0) to (x1, y1, z1), its faces drawn back to front for a camera behind and above. */
export const box = (at: At, [x0, y0, z0]: V3, [x1, y1, z1]: V3, top = 'prop', side = 'prop-dark'): string =>
  quad(at, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], side) +
  quad(at, [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], side) +
  quad(at, [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], side) +
  quad(at, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], side) +
  quad(at, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], top);
/** A floor below `top` in the picture, optionally with a mat on it. */
export const floor = (top: number, mat?: [number, number, number, number]) => (at: At) =>
  `<rect class="floor" x="0" y="${top}" width="320" height="400"/>` +
  (mat ? quad(at, [[mat[0], mat[2], 0], [mat[1], mat[2], 0], [mat[1], mat[3], 0], [mat[0], mat[3], 0]], 'mat-solid') : '');

/** A mat on the floor from y0 to y1 and x0 to x1, its edges level in the picture when the camera is straight side-on or behind. */
export const matStrip = (top: number, y0: number, y1: number, x0 = -30, x1 = 30) => (at: At) =>
  floor(top)(at) + quad(at, [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]], 'mat-solid');
/** Upright (deg 0) or leaning forward by deg, for someone facing `F` (a horizontal unit vector). */
const tilt = (F: V3, deg: number): V3 => add(mul(F, sin(deg)), [0, 0, cos(deg)]);
/** The matching "front" for that tilt. */
const tiltFront = (F: V3, deg: number): V3 => add(mul(F, cos(deg)), [0, 0, -sin(deg)]);
/** Person's left, for someone facing F. */
const leftOf = (F: V3): V3 => [-F[1], F[0], 0];

// ---------- upper back ----------

// Partner back pull: face to face, holding wrists; both sit the hips back and round the upper back.
const PULL_F = unit([sin(42), cos(42), 0]);
const PULL_GAP = 150;
const pullPose = (t: number, F: V3, O: V3, grip: (s: 'R' | 'L') => V3): Pose3 => {
  const L = leftOf(F);
  const at = (fwd: number, side: number, z: number): V3 => add(add(add(O, F, fwd), L, side), [0, 0, z]);
  const lean = lerp(4, 34, t);
  const leg = (k: number): Reach3 => ({ to: at(2, 9 * k, 6), hint: add(F, [0, 0, 0.1]), end: add(F, [0, 0, -0.12]) });
  const arm = (k: number, s: 'R' | 'L'): Reach3 => ({ to: grip(s), hint: add(mul(L, k), [0, 0, -0.6]), end: F });
  return {
    pelvis: at(lerp(0, -22, t), 0, lerp(88, 72, t)),
    up: tilt(F, lean),
    front: tiltFront(F, lean),
    // The upper back rounds more than the lower back; the chin tucks.
    chestUp: tilt(F, lerp(8, 66, t)),
    neck: tilt(F, lerp(10, 92, t)),
    protract: [lerp(0.15, 1, t), lerp(0.15, 1, t)],
    legR: leg(-1),
    legL: leg(1),
    armR: arm(-1, 'R'),
    armL: arm(1, 'L'),
  };
};
const partnerPull: Scene3 = {
  yaw: 0,
  pitch: 24,
  scale: 1.1,
  x: 100,
  y: 236,
  marks: { 'latissimus-dorsi': 'R', rhomboids: 'R', 'middle-trapezius': 'R' },
  actors: [
    {
      pose: (t) => {
        // Wrists held halfway between them, a little lower as they sit back.
        const mid = add(mul(PULL_F, PULL_GAP / 2), [0, 0, lerp(116, 104, t)]);
        return pullPose(t, PULL_F, [0, 0, 0], (s) => add(mid, leftOf(PULL_F), s === 'R' ? -6 : 6));
      },
    },
    {
      role: 'partner',
      // Faces the person; each hand holds the wrist opposite it.
      pose: (t, [p]: Body[]) => pullPose(t, mul(PULL_F, -1), mul(PULL_F, PULL_GAP), (s) => add(p.wrist[s === 'R' ? 'L' : 'R'], [0, 0, 2])),
    },
  ],
  back: floor(222),
};

// Thread the needle, right arm: on hands and knees (head away from the camera), the right arm slides
// under the chest to the left, palm up, and the right shoulder and the side of the head go down.
const threadNeedle: Scene3 = {
  yaw: -128,
  pitch: 40,
  scale: 1.6,
  x: 150,
  y: 102,
  targetSide: 'R',
  marks: { rhomboids: 'R', 'middle-trapezius': 'R' },
  actors: [
    {
      pose: (t) => {
        const twist = lerp(0, 58, t);
        // Turning the chest about the spine: its right side goes down, so the front faces left and down.
        const chestFront: V3 = [-sin(twist), 0, -cos(twist)];
        const knee = (k: number): Reach3 => ({ to: [9 * k, -41, 5], hint: [0, 0.25, -1], end: [0, -1, -0.05] });
        return {
          // Hips stay above the knees.
          pelvis: [0, 0, 48],
          up: [0, 1, 0.12],
          front: [0, 0, -1],
          chestUp: unit([0, 1, lerp(0.15, -0.72, t)]),
          chestFront,
          neck: unit([lerp(0, 0.35, t), 1, lerp(0.05, -0.6, t)]),
          face: unit([lerp(0, -1, t), lerp(0.2, 0.1, t), lerp(-1, -0.2, t)]),
          protract: [lerp(0.1, 1, t), lerp(0.1, 0.25, t)],
          legR: knee(1),
          legL: knee(-1),
          // Right arm threads under the chest to the left, palm up.
          armR: { to: [lerp(17, -46, t), lerp(47, 36, t), 3], hint: [lerp(0.6, 0, t), lerp(-0.3, 0.2, t), lerp(-0.4, 1, t)], end: [-1, 0.1, 0] },
          // Left hand stays planted; the elbow bends as the chest goes down.
          armL: { to: [-17, 47, 3], hint: [lerp(-0.6, -0.3, t), -0.5, lerp(0.4, 1, t)], end: [0, 1, 0] },
        };
      },
    },
  ],
  back: floor(84),
};

// Upper-back hug: sitting tall on a stool, each hand on the opposite shoulder blade; round the upper
// back so the shoulder blades spread, chin drops. Seen from behind, a little to the right.
const hugPose = (t: number): Pose3 => {
  const F: V3 = [0, 1, 0];
  const base: Pose3 = {
    pelvis: [0, 0, 50],
    up: tilt(F, lerp(0, 4, t)),
    front: tiltFront(F, lerp(0, 4, t)),
    chestUp: tilt(F, lerp(0, 38, t)),
    neck: tilt(F, lerp(4, 62, t)),
    protract: [lerp(0.35, 1, t), lerp(0.35, 1, t)],
    legR: { to: [12, 42, 6], hint: [0, 1, 0.5], end: [0, 1, -0.1] },
    legL: { to: [-12, 42, 6], hint: [0, 1, 0.5], end: [0, 1, -0.1] },
    armR: { to: [0, 30, 100], hint: [0, 1, 0], end: [0, -1, 0] },
    armL: { to: [0, 30, 100], hint: [0, 1, 0], end: [0, -1, 0] },
  };
  // Hands wrap round the far side of the chest to the back of the opposite shoulder blade.
  const B = solve(base);
  const onBack = (side: 1 | -1): V3 => {
    const f = B.trunk(0.8);
    return add(add(f.c, f.left, 14.5 * side), f.front, -5);
  };
  const f = B.trunk(0.8);
  return {
    ...base,
    // Right hand to the left shoulder blade; the right arm crosses under the left.
    armR: { to: onBack(1), hint: add(add(f.front, f.up, -0.3), f.left, -0.2), end: add(mul(f.front, -0.8), f.left, -0.6) },
    armL: { to: onBack(-1), hint: add(add(f.front, f.up, 0.1), f.left, 0.2), end: add(mul(f.front, -0.8), f.left, 0.6) },
  };
};
const selfHug: Scene3 = {
  yaw: -58,
  pitch: 18,
  scale: 1.42,
  x: 160,
  y: 236,
  marks: { rhomboids: 'R', 'middle-trapezius': 'L', 'deltoid-posterior': 'R' },
  order: ['legR', 'legL', 'armL', 'armR', 'trunk', 'head'],
  actors: [{ pose: hugPose }],
  // A plain stool under the seat (not a listed piece of equipment, so no name tag).
  back: (at) => floor(214)(at) + box(at, [-16, -14, 0], [16, 16, 45]),
};

// Seated knee-hug round: sitting on the floor, knees bent, holding the fronts of the shins; lean back
// until the arms are straight and round the middle of the back, shoulder blades up and forward.
const kneeHugPose = (t: number): Pose3 => {
  const F: V3 = [0, 1, 0];
  const lean = lerp(-6, 36, t);
  const base: Pose3 = {
    pelvis: [0, 0, 11],
    up: tilt(F, -lean),
    front: tiltFront(F, -lean),
    chestUp: tilt(F, lerp(4, 12, t)),
    neck: tilt(F, lerp(14, 40, t)),
    protract: [lerp(0.2, 1, t), lerp(0.2, 1, t)],
    elevate: [lerp(0, 0.8, t), lerp(0, 0.8, t)],
    legR: { to: [11, 44, 5], hint: [0.1, 0.3, 1], end: [0, 1, -0.05] },
    legL: { to: [-11, 44, 5], hint: [-0.1, 0.3, 1], end: [0, 1, -0.05] },
    armR: { to: [0, 30, 40], hint: [0, 0, -1], end: [0, 1, 0] },
    armL: { to: [0, 30, 40], hint: [0, 0, -1], end: [0, 1, 0] },
  };
  const B = solve(base);
  // Hands on the fronts of the shins, just below the knees.
  const shin = (s: 'R' | 'L'): V3 => add(mix(B.knee[s], B.ankle[s], 0.3), [0, 4.5, 0]);
  const arm = (s: 'R' | 'L', k: number): Reach3 => ({ to: shin(s), hint: [0.6 * k, -0.2, -0.8], end: [0, 0.3, -1] });
  return { ...base, armR: arm('R', 1), armL: arm('L', -1) };
};
const kneeHugRound: Scene3 = {
  yaw: -76,
  pitch: 12,
  scale: 1.75,
  x: 140,
  y: 176,
  marks: { 'lower-trapezius': 'R', rhomboids: 'L', 'erector-spinae': 'R' },
  actors: [{ pose: kneeHugPose }],
  back: floor(150, [-40, 40, -34, 66]),
};

export const UPPER_BACK_SCENES = { partnerPull, threadNeedle, selfHug, kneeHugRound };

// ---------- lats ----------

/** Kneeling with the hips back toward the heels: big toes together behind, knees apart. */
const kneelLegs = (spread: number): Pick<Pose3, 'legR' | 'legL'> => ({
  legR: { to: [5, -40, 4], hint: [0.3 * spread, 1, -0.5], end: [-0.1, -1, -0.3] },
  legL: { to: [-5, -40, 4], hint: [-0.3 * spread, 1, -0.5], end: [0.1, -1, -0.3] },
});

// Child's pose: kneeling, the hips sit back to the heels and the torso folds forward over the thighs
// in one long line, both arms straight and parallel along the floor, forehead down. Seen from the
// person's right side and a little above, so the whole body and the top of the back show.
/** Both arms straight from the shoulders, hands flat on the floor straight ahead. */
const reachForward = (base: Pose3): Pick<Pose3, 'armR' | 'armL'> => {
  const B = solve(base);
  const arm = (s: 'R' | 'L', k: number): Reach3 => {
    const S = B.shoulder[s];
    const drop = Math.max(0, S[2] - 3);
    const ahead = Math.sqrt(Math.max(0, 55 ** 2 - drop ** 2));
    return { to: [S[0], S[1] + ahead, 3], hint: [0.6 * k, 0, 1], end: [0, 1, -0.1] };
  };
  return { armR: arm('R', 1), armL: arm('L', -1) };
};
const childsPose = (t: number): Pose3 => {
  const base: Pose3 = {
    pelvis: [0, lerp(-10, -31, t), lerp(40, 22, t)],
    up: unit([0, 1, lerp(0.5, 0.05, t)]),
    front: unit([0, lerp(0.5, 0.05, t), -1]),
    chestUp: unit([0, 1, lerp(0.05, -0.22, t)]),
    neck: unit([0, 1, lerp(-0.2, -0.55, t)]),
    face: [0, 0.2, -1],
    protract: [0.6, 0.6],
    ...kneelLegs(0.35),
    armR: { to: [0, 0, 0], hint: [1, 0, 0], end: [0, 1, 0] },
    armL: { to: [0, 0, 0], hint: [-1, 0, 0], end: [0, 1, 0] },
  };
  return { ...base, ...reachForward(base) };
};
const childs: Scene3 = {
  yaw: -90,
  pitch: 20,
  scale: 1.6,
  x: 142,
  y: 128,
  marks: { 'latissimus-dorsi': 'R', 'erector-spinae': 'R', 'gluteus-maximus': 'R' },
  order: ['armL', 'legL', 'trunk', 'head', 'legR', 'armR'],
  actors: [{ pose: childsPose }],
  back: matStrip(102, -66, 96),
};

// Child's pose side reach, right side: from child's pose both hands walk over to the left; the right
// palm presses down and the right hip sinks back to the heel. Seen straight from behind and above, far
// enough back for the whole body, so the curve of the trunk to the left shows.
const childsSide: Scene3 = {
  yaw: 0,
  pitch: 60,
  scale: 1.4,
  x: 178,
  y: 128,
  targetSide: 'R',
  marks: { 'latissimus-dorsi': 'R', 'quadratus-lumborum': 'R', 'erector-spinae': 'R' },
  order: ['armL', 'legL', 'trunk', 'head', 'legR', 'armR'],
  actors: [
    {
      pose: (t) => {
        const end = childsPose(1);
        const bend = lerp(0, 34, t);
        return {
          ...end,
          pelvis: [lerp(0, 2, t), -31, 22],
          // The trunk curves to the left: the right side lengthens.
          up: unit([-sin(bend * 0.3), cos(bend * 0.3), 0.02]),
          chestUp: unit([-sin(bend), cos(bend), -0.32]),
          neck: unit([-sin(bend * 1.1), cos(bend * 1.1), -0.75]),
          armR: { to: [lerp(13, -22, t), lerp(60, 58, t), 3], hint: [0.5, 0, 0.6], end: [-sin(bend), cos(bend), -0.1] },
          armL: { to: [lerp(-13, -44, t), lerp(60, 44, t), 3], hint: [-0.5, 0, 0.6], end: [-sin(bend), cos(bend), -0.1] },
        };
      },
    },
  ],
  back: matStrip(0, -70, 100, -78, 40),
};

/** Standing, back to the camera, feet hip-width; the trunk bends to the left by `deg` in one curve. */
const sideBend = (deg: number, pelvisX: number): Pick<Pose3, 'pelvis' | 'up' | 'chestUp' | 'front' | 'neck' | 'legR' | 'legL'> => ({
  pelvis: [pelvisX, 0, 88],
  up: [-sin(deg * 0.22), 0, cos(deg * 0.22)],
  chestUp: [-sin(deg), 0, cos(deg)],
  neck: [-sin(deg * 1.1), 0, cos(deg * 1.1)],
  front: [0, 1, 0],
  legR: { to: [9, 0, 6], hint: [0, 1, 0], end: [0.1, 1, -0.12] },
  legL: { to: [-9, 0, 6], hint: [0, 1, 0], end: [-0.1, 1, -0.12] },
});
/** Left hand resting on the left hip. */
const handOnHip = (pelvis: V3): Reach3 => ({ to: add(pelvis, [-16, -2, 7]), hint: [-0.8, -0.8, 0], end: [0.6, 0.5, -0.5] });

// Standing side reach, right arm: reach up, then bend to the left in one long curve.
const sideReach: Scene3 = {
  yaw: -64,
  pitch: 8,
  scale: 1.2,
  x: 166,
  y: 268,
  targetSide: 'R',
  marks: { 'latissimus-dorsi': 'R', 'external-oblique': 'R', 'internal-oblique': 'R', 'quadratus-lumborum': 'R' },
  actors: [
    {
      pose: (t) => {
        const deg = lerp(0, 30, t);
        const base = { ...sideBend(deg, lerp(0, 5, t)), armR: { to: [0, 0, 0] as V3, hint: [1, 0, 0] as V3, end: [0, 0, 1] as V3 }, armL: handOnHip([0, 0, 88]) };
        const B = solve(base);
        // Right arm straight overhead, following the curve.
        const dir = unit([lerp(0.08, -0.75, t), 0, 1]);
        return { ...base, armR: { to: add(B.shoulder.R, dir, 56), hint: [1, 0, -0.3], end: dir }, armL: handOnHip(base.pelvis) };
      },
    },
  ],
  back: floor(258),
};

// Overhead elbow pull with side lean, right arm: right elbow up, hand behind the head; the left hand
// draws the elbow to the left while the trunk leans left.
const overheadPull: Scene3 = {
  yaw: -26,
  pitch: 8,
  scale: 1.25,
  x: 166,
  y: 264,
  targetSide: 'R',
  marks: { 'latissimus-dorsi': 'R', 'teres-major': 'R', 'triceps-brachii': 'R' },
  order: ['legR', 'legL', 'armL', 'trunk', 'head', 'armR'],
  actors: [
    {
      pose: (t) => {
        const deg = lerp(2, 28, t);
        const base = { ...sideBend(deg, lerp(0, 4, t)), armR: { to: [0, 0, 0] as V3, hint: [1, 0, 0] as V3, end: [0, 0, 1] as V3 }, armL: { to: [0, 0, 0] as V3, hint: [-1, 0, 0] as V3, end: [0, 0, 1] as V3 } };
        const B = solve(base);
        const top = B.trunk(1);
        // Hand drops behind the head, near the base of the neck; the elbow points up.
        const wristR = add(add(add(B.neckBase, top.front, -7), top.up, 9), top.left, 1);
        const armR: Reach3 = { to: wristR, hint: add(top.up, top.left, lerp(-0.3, 0.4, t)), end: add(mul(top.up, -1), top.left, 0.3) };
        const B2 = solve({ ...base, armR });
        // Left hand holds the right elbow from above.
        const armL: Reach3 = { to: add(add(B2.elbow.R, top.up, 3), top.left, 2), hint: add(mul(top.left, 1), top.up, 0.4), end: mul(top.left, -1) };
        return { ...base, armR, armL };
      },
    },
  ],
  back: floor(254),
};

// Kneeling bench lat stretch: kneeling an arm's length from the bench, elbows on it shoulder-width
// apart, palms together above the head; the hips sit back and the chest sinks between the arms.
const BENCH: [V3, V3] = [[-28, 52, 0], [28, 86, 42]];
const benchLat: Scene3 = {
  yaw: -62,
  pitch: 20,
  scale: 1.5,
  x: 150,
  y: 200,
  marks: { 'latissimus-dorsi': 'R', 'teres-major': 'R', 'triceps-brachii': 'R' },
  actors: [
    {
      pose: (t) => {
        const lean = lerp(58, 96, t);
        const base: Pose3 = {
          pelvis: [0, lerp(4, -14, t), lerp(50, 34, t)],
          up: tilt([0, 1, 0], lean - 6),
          front: tiltFront([0, 1, 0], lean - 6),
          chestUp: tilt([0, 1, 0], lean + 6),
          neck: tilt([0, 1, 0], lean + 6),
          legR: { to: [9, -40, 4], hint: [0, 1, -0.3], end: [0, -1, -0.3] },
          legL: { to: [-9, -40, 4], hint: [0, 1, -0.3], end: [0, -1, -0.3] },
          armR: { to: [0, 0, 0], hint: [1, 0, 0], end: [0, 0, 1] },
          armL: { to: [0, 0, 0], hint: [-1, 0, 0], end: [0, 0, 1] },
        };
        const B = solve(base);
        // Each elbow rests on the bench; the forearms rise to the hands, palms together above the head.
        const arm = (s: 'R' | 'L', k: number): Reach3 => {
          const S = B.shoulder[s];
          const spot: V3 = [11 * k, 62, 43];
          const E = add(S, unit([spot[0] - S[0], spot[1] - S[1], spot[2] - S[2]]), 30);
          const W: V3 = [2 * k, E[1] + 2, E[2] + 24];
          return { to: W, hint: [E[0] - (S[0] + W[0]) / 2, E[1] - (S[1] + W[1]) / 2, E[2] - (S[2] + W[2]) / 2], end: [-0.3 * k, 0, 1] };
        };
        return { ...base, armR: arm('R', 1), armL: arm('L', -1) };
      },
    },
  ],
  back: (at) => floor(186)(at) + box(at, BENCH[0], BENCH[1]),
};

// Wall lat lean: hands on the wall at hip height, arms straight, body at a right angle; the hips
// push back and the chest drops between the arms.
const WALL_Y = 104;
const wallLat: Scene3 = {
  yaw: -66,
  pitch: 12,
  scale: 1.12,
  x: 130,
  y: 200,
  marks: { 'latissimus-dorsi': 'R', 'teres-major': 'R', 'pec-sternocostal': 'R' },
  actors: [
    {
      pose: (t) => {
        const lean = lerp(78, 100, t);
        return {
          pelvis: [0, lerp(-2, -12, t), lerp(90, 86, t)],
          up: tilt([0, 1, 0], lean - 4),
          front: tiltFront([0, 1, 0], lean - 4),
          chestUp: tilt([0, 1, 0], lean + 6),
          neck: tilt([0, 1, 0], lean + 2),
          legR: { to: [9, -6, 6], hint: [0, 1, 0], end: [0, 1, -0.12] },
          legL: { to: [-9, -6, 6], hint: [0, 1, 0], end: [0, 1, -0.12] },
          armR: { to: [15, WALL_Y, 92], hint: [0.3, 0, -1], end: [0, 0.2, 1] },
          armL: { to: [-15, WALL_Y, 92], hint: [-0.3, 0, -1], end: [0, 0.2, 1] },
        };
      },
    },
  ],
  back: (at) => floor(188)(at) + quad(at, [[-60, WALL_Y + 6, 0], [60, WALL_Y + 6, 0], [60, WALL_Y + 6, 140], [-60, WALL_Y + 6, 140]], 'prop'),
};

export const LAT_SCENES = { childs, childsSide, sideReach, overheadPull, benchLat, wallLat };
