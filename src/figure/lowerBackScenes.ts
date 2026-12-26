/**
 * Lower-back and side-of-trunk stretches drawn with the 3D figure (figure3d.ts): on hands and knees,
 * lying on the back, over a ball, standing with a partner and sitting cross-legged.
 *
 * World axes: x = right in the picture, y = away from the camera, z = up.
 */
import { add, mix, solve, unit, type Body, type Pose3, type Reach3, type Scene3, type V3 } from './figure3d';
import type { Pt } from './engine';
import { floor, matStrip } from './backScenes';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const rad = (d: number) => (d * Math.PI) / 180;
const sin = (d: number) => Math.sin(rad(d));
const cos = (d: number) => Math.cos(rad(d));
const f1 = (n: number) => Math.round(n * 10) / 10;
type At = (p: V3) => Pt;

// ---------- on hands and knees ----------

// Cat–cow: on hands and knees, hands under the shoulders and knees under the hips. A slow, even swing
// between cow (t = 0: belly sinks, chest and tailbone lift, head up) and cat (t = 1: back rounds up,
// chin tucks). Facing +y, seen from the right side and a little above.
const catCowPose = (t: number): Pose3 => {
  const knee = (k: number): Reach3 => ({ to: [9 * k, -41, 5], hint: [0, 0.25, -1], end: [0, -1, -0.05] });
  const hand = (k: number): Reach3 => ({ to: [14 * k, 46, 3], hint: [0.2 * k, -0.6, 0.2], end: [0, 1, -0.1] });
  return {
    pelvis: [0, 0, lerp(47, 49, t)],
    // The pelvis tips the tailbone up (cow) or tucks it under (cat); the chest goes the other way.
    up: unit([0, 1, lerp(-0.32, 0.5, t)]),
    front: unit([0, lerp(-0.32, 0.5, t), -1]),
    chestUp: unit([0, 1, lerp(0.34, -0.5, t)]),
    neck: unit([0, 1, lerp(0.75, -1.1, t)]),
    face: unit([0, lerp(1, 0.25, t), lerp(0.1, -1, t)]),
    protract: [lerp(0, 0.9, t), lerp(0, 0.9, t)],
    legR: knee(-1),
    legL: knee(1),
    armR: hand(1),
    armL: hand(-1),
  };
};
const catCow: Scene3 = {
  yaw: -90,
  pitch: 8,
  scale: 1.75,
  x: 150,
  y: 162,
  marks: { 'erector-spinae': 'R', multifidus: 'R', 'rectus-abdominis': 'R' },
  order: ['armL', 'legL', 'trunk', 'head', 'legR', 'armR'],
  actors: [{ pose: catCowPose }],
  back: matStrip(152, -62, 66),
};

// ---------- lying on the back ----------

/** On the back, head to the left, seen from the person's right side. */
const SUPINE: Pick<Pose3, 'pelvis' | 'up' | 'front' | 'neck' | 'face'> = {
  pelvis: [0, 0, 11],
  up: [-1, 0, 0],
  front: [0, 0, 1],
  neck: [-1, 0, 0.05],
  face: [0, 0, 1],
};
/** Knee bent, foot flat on the floor. */
const footFlat = (k: number): Reach3 => ({ to: [50, 9 * k, 6], hint: [0.2, 0, 1], end: [1, 0, -0.25] });
/** Knee drawn up toward the chest, the shin pointing up. `t` 0 = foot flat, 1 = knee to chest. */
const kneeUp = (k: number, t: number): Reach3 => ({
  to: [lerp(50, 2, t), 9 * k, lerp(6, 48, t)],
  hint: [lerp(0.2, -1, t), 0, lerp(1, 0.7, t)],
  end: unit([lerp(1, 0.5, t), 0, lerp(-0.25, 0.7, t)]),
});
/** Arm resting by the side on the floor. */
const armDown = (k: number): Reach3 => ({ to: [6, 24 * k, 4], hint: [0, k, 0.3], end: [1, 0, -0.1] });
/** A hand on the shin just below the knee (`dy` across, toward the camera when negative). */
const onShin = (B: Body, s: 'R' | 'L', dy: number, k: number): Reach3 => ({
  to: add(mix(B.knee[s], B.ankle[s], 0.3), [0, dy, 4]),
  hint: [-0.3, k, 0.5],
  end: [0.6, 0, -0.6],
});

// Knee to chest, right knee: lying on the back with the knees bent, the right knee comes up to the
// chest, held with both hands on the shin.
const kneeToChest: Scene3 = {
  yaw: 0,
  pitch: 18,
  scale: 1.7,
  x: 160,
  y: 128,
  legs: ['R'],
  marks: { 'erector-spinae': 'R', 'gluteus-maximus': 'R' },
  order: ['armL', 'legL', 'trunk', 'head', 'legR', 'armR'],
  actors: [
    {
      pose: (t) => {
        const base: Pose3 = { ...SUPINE, up: unit([-1, 0, lerp(0, -0.06, t)]), legR: kneeUp(-1, t), legL: footFlat(1), armR: armDown(-1), armL: armDown(1) };
        if (t < 0.02) return base;
        const B = solve(base);
        const hold = (dy: number, k: number, from: Reach3): Reach3 => {
          const h = onShin(B, 'R', dy, k);
          // The hands leave the floor as the knee comes up.
          return t > 0.35 ? h : { ...from, to: mix(from.to, h.to, t / 0.35) };
        };
        return { ...base, armR: hold(-6, -1, armDown(-1)), armL: hold(4, 1, armDown(1)) };
      },
    },
  ],
  back: matStrip(104, -40, 40, -90, 74),
};

// Partner knee hug: lying on the back with both knees drawn to the chest; the partner kneels at the
// feet, hands on the shins, and leans in a little.
const partnerKneeHug: Scene3 = {
  yaw: 0,
  pitch: 18,
  scale: 1.32,
  x: 118,
  y: 168,
  marks: { 'erector-spinae': 'R', 'gluteus-maximus': 'R' },
  order: ['armL', 'legL', 'trunk', 'head', 'legR', 'armR'],
  actors: [
    {
      pose: (t) => {
        const up = lerp(0.8, 1, t);
        const base: Pose3 = { ...SUPINE, up: unit([-1, 0, lerp(-0.03, -0.08, t)]), legR: kneeUp(-1, up), legL: kneeUp(1, up), armR: armDown(-1), armL: armDown(1) };
        const B = solve(base);
        // Own hands rest on the knees.
        const onKnee = (s: 'R' | 'L', k: number): Reach3 => ({ to: add(B.knee[s], [3, 0, 4]), hint: [-0.2, k, 0.4], end: [0.7, 0, -0.5] });
        return { ...base, armR: onKnee('R', -1), armL: onKnee('L', 1) };
      },
    },
    {
      role: 'partner',
      inFront: ['armL'],
      pose: (t, [p]: Body[]) => {
        // Kneeling tall at the person's feet, facing them (toward -x), leaning in.
        const lean = lerp(22, 34, t);
        return {
          pelvis: [lerp(74, 70, t), 0, 46],
          up: [-sin(lean), 0, cos(lean)],
          front: [-cos(lean), 0, -sin(lean)],
          neck: unit([-sin(lean + 14), 0, cos(lean + 14)]),
          legR: { to: [112, 9, 4], hint: [-0.25, 0, -1], end: [1, 0, -0.1] },
          legL: { to: [112, -9, 4], hint: [-0.25, 0, -1], end: [1, 0, -0.1] },
          // Facing -x, the partner's right hand is on the far side (+y).
          armR: { to: add(mix(p.knee.L, p.ankle.L, 0.4), [2, 0, 5]), hint: [0, 1, -0.4], end: [-0.6, 0, -0.7] },
          armL: { to: add(mix(p.knee.R, p.ankle.R, 0.4), [2, 0, 5]), hint: [0, -1, -0.4], end: [-0.6, 0, -0.7] },
        };
      },
    },
  ],
  back: matStrip(138, -40, 40, -90, 60),
};

// Supine twist, knees to the right: lying on the back, arms out in a T, knees bent together; the
// knees lower to the right while the shoulders stay down and the head turns left. Head away from
// the camera (+y), seen from the feet end and above, so the person's RIGHT is on the LEFT of the
// picture and the knees fall to the left.
const supineTwist: Scene3 = {
  yaw: 0,
  pitch: 54,
  scale: 1.45,
  x: 160,
  y: 140,
  targetSide: 'L',
  legs: ['L'],
  marks: { 'quadratus-lumborum': 'L', multifidus: 'L' },
  order: ['armR', 'armL', 'legR', 'trunk', 'head', 'legL'],
  actors: [
    {
      pose: (t) => {
        // The pelvis rolls to the right (its left side lifts); the chest stays flat on the floor.
        const roll = lerp(0, 44, t);
        const drop = lerp(0, 72, t);
        const knee = (k: number): Reach3 => ({
          to: [lerp(6 * k, -30 + 9 * k, t), -44, lerp(6, k > 0 ? 15 : 4, t)],
          hint: [-sin(drop), 0, cos(drop)],
          end: [lerp(0, -0.3, t), -1, -0.2],
        });
        const arm = (k: number): Reach3 => ({ to: [70 * k, 46, 4], hint: [0, 0.2, 1], end: [k, 0.1, 0] });
        return {
          pelvis: [0, 0, lerp(11, 13, t)],
          up: [0, 1, 0],
          front: [-sin(roll), 0, cos(roll)],
          chestFront: [0, 0, 1],
          neck: [0, 1, 0.05],
          // Head turns to the left (+x).
          face: unit([lerp(0, 0.8, t), 0, lerp(1, 0.6, t)]),
          legR: knee(-1),
          legL: knee(1),
          armR: arm(-1),
          armL: arm(1),
        };
      },
    },
  ],
  back: matStrip(0, -70, 90, -84, 84),
};

// ---------- over a ball ----------

const BALL: V3 = [0, 34, 30];
const BALL_R = 30;
/** An exercise ball: a circle with a soft highlight and a seam. */
const ball = (at: At, K: number): string => {
  const c = at(BALL);
  const r = BALL_R * K;
  return (
    `<circle class="prop-accent" cx="${f1(c.x)}" cy="${f1(c.y)}" r="${f1(r)}"/>` +
    `<path class="prop-line" d="M${f1(c.x - r * 0.75)} ${f1(c.y - r * 0.35)} Q${f1(c.x)} ${f1(c.y + r * 0.3)} ${f1(c.x + r * 0.75)} ${f1(c.y - r * 0.35)}"/>`
  );
};

// Ball drape: kneeling behind an exercise ball, the stomach and chest lie over it and the back rounds;
// the fingertips rest on the floor in front. Facing +y, seen from behind on the right and a little above.
const BALL_SCALE = 1.5;
const ballDrape: Scene3 = {
  yaw: -78,
  pitch: 20,
  scale: BALL_SCALE,
  x: 128,
  y: 184,
  marks: { 'erector-spinae': 'R', 'latissimus-dorsi': 'R' },
  order: ['armL', 'legL', 'trunk', 'head', 'legR', 'armR'],
  actors: [
    {
      pose: (t) => {
        const shin = (k: number): Reach3 => ({ to: [9 * k, -52, 4], hint: [0, 0.25, -1], end: [0, -1, -0.1] });
        return {
          pelvis: [0, lerp(-10, -4, t), lerp(48, 47, t)],
          up: unit([0, lerp(0.12, 1, t), lerp(1, 0.42, t)]),
          front: unit([0, lerp(1, 0.4, t), lerp(-0.1, -1, t)]),
          chestUp: unit([0, lerp(0.25, 1, t), lerp(1, -0.95, t)]),
          neck: unit([0, lerp(0.15, 0.5, t), lerp(1, -1, t)]),
          protract: [lerp(0.2, 0.8, t), lerp(0.2, 0.8, t)],
          legR: shin(-1),
          legL: shin(1),
          // Hands on top of the ball, then the fingertips on the floor in front of it.
          armR: { to: [lerp(13, 17, t), lerp(24, 80, t), lerp(58, 3, t)], hint: [0.6, lerp(-0.6, 0.6, t), lerp(-0.2, 0.4, t)], end: [0, lerp(0.6, 0.6, t), lerp(-0.6, -0.8, t)] },
          armL: { to: [lerp(-13, -17, t), lerp(24, 80, t), lerp(58, 3, t)], hint: [-0.6, lerp(-0.6, 0.6, t), lerp(-0.2, 0.4, t)], end: [0, lerp(0.6, 0.6, t), lerp(-0.6, -0.8, t)] },
        };
      },
    },
  ],
  back: (at) => floor(164)(at) + ball(at, BALL_SCALE),
};

// ---------- standing with a partner ----------

// Partner side stretch: standing side by side, inside hands held low, outside arms overhead holding
// hands above; both lean their hips away from each other. The person is on the left, the partner on
// the right, both facing away from the camera, so the person's LEFT side (outside) is stretched.
const sideBy = (t: number, k: number, others: Body[]): Pose3 => {
  // k = -1 for the person on the left, +1 for the partner on the right.
  const deg = lerp(2, 24, t);
  const pelvis: V3 = [k * lerp(33, 46, t), 0, 88];
  const base: Pose3 = {
    pelvis,
    // Bending toward the other person: the hips push out, the chest leans in.
    up: [-k * sin(deg * 0.25), 0, cos(deg * 0.25)],
    chestUp: [-k * sin(deg), 0, cos(deg)],
    neck: [-k * sin(deg * 1.1), 0, cos(deg * 1.1)],
    front: [0, 1, 0],
    legR: { to: [k * 34 + 9, 0, 6], hint: [0, 1, 0], end: [0.1, 1, -0.12] },
    legL: { to: [k * 34 - 9, 0, 6], hint: [0, 1, 0], end: [-0.1, 1, -0.12] },
    armR: { to: [0, 0, 0], hint: [1, 0, 0], end: [0, 0, 1] },
    armL: { to: [0, 0, 0], hint: [-1, 0, 0], end: [0, 0, 1] },
  };
  const B = solve(base);
  const inside: 'R' | 'L' = k < 0 ? 'R' : 'L';
  const outside: 'R' | 'L' = k < 0 ? 'L' : 'R';
  // Inside hands meet low between them; outside hands meet overhead, as high as the arms reach.
  const low: V3 = [0, 4, 88];
  const S = B.shoulder[outside];
  const high: V3 = [0, 3, S[2] + Math.sqrt(Math.max(0, 55 ** 2 - S[0] ** 2 - 9))];
  const arms: Record<'R' | 'L', Reach3> = {
    // The partner takes the person's hands: inside hand to their right, outside hand to their left.
    [inside]: { to: others.length ? others[0].wrist.R : low, hint: [0, 0.3, -1], end: [k * -0.6, 0.3, -0.7] },
    [outside]: { to: others.length ? others[0].wrist.L : high, hint: [k * 0.3, 0.6, 0.2], end: [-k * 0.7, 0, 0.7] },
  } as Record<'R' | 'L', Reach3>;
  return { ...base, armR: arms.R, armL: arms.L };
};
const partnerSide: Scene3 = {
  yaw: 0,
  pitch: 8,
  scale: 1.08,
  x: 160,
  y: 212,
  targetSide: 'L',
  marks: { 'quadratus-lumborum': 'L', 'latissimus-dorsi': 'L' },
  actors: [
    { pose: (t) => sideBy(t, -1, []) },
    { role: 'partner', pose: (t, others) => sideBy(t, 1, others) },
  ],
  back: floor(206),
};

// ---------- sitting ----------

// Seated side bend, right side: sitting cross-legged, left hand on the floor beside the hip, right
// arm overhead; bend to the left in one long curve, both sit bones down. Facing +y, seen from behind
// on the right.
const seatedSideBend: Scene3 = {
  yaw: -40,
  pitch: 14,
  scale: 1.45,
  x: 168,
  y: 196,
  targetSide: 'R',
  marks: { 'quadratus-lumborum': 'R', 'latissimus-dorsi': 'R' },
  order: ['legL', 'legR', 'armL', 'trunk', 'head', 'armR'],
  actors: [
    {
      pose: (t) => {
        const deg = lerp(0, 32, t);
        const base: Pose3 = {
          pelvis: [0, 0, 11],
          up: [-sin(deg * 0.25), 0, cos(deg * 0.25)],
          chestUp: [-sin(deg), 0, cos(deg)],
          neck: [-sin(deg * 1.1), 0, cos(deg * 1.1)],
          front: [0, 1, 0],
          // Cross-legged: each foot tucked under the other knee.
          legR: { to: [-13, 26, 4], hint: [1, 0.5, 0.25], end: [-1, 0.25, -0.2] },
          legL: { to: [13, 20, 6], hint: [-1, 0.5, 0.25], end: [1, 0.25, -0.2] },
          armR: { to: [0, 0, 0], hint: [1, 0, 0], end: [0, 0, 1] },
          // Left hand on the floor beside the hip; the elbow bends as the trunk leans over.
          armL: { to: [-34, 4, 3], hint: [lerp(-0.4, 0.3, t), -0.6, 0.4], end: [-0.4, 0.6, -0.4] },
        };
        const B = solve(base);
        // Right arm straight overhead, following the curve.
        const dir = unit([lerp(0.05, -0.8, t), 0, 1]);
        return { ...base, armR: { to: add(B.shoulder.R, dir, 55), hint: [1, 0, -0.3], end: dir } };
      },
    },
  ],
  back: floor(176),
};

export const LOWER_BACK_SCENES = { catCow, kneeToChest, partnerKneeHug, supineTwist, ballDrape, partnerSide, seatedSideBend };
