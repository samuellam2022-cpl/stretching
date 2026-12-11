/**
 * Inner-thigh (adductor) and outer-thigh stretches, drawn with the 3D figure (figure3d.ts).
 *
 * World axes: x = right in the picture, y = away from the camera, z = up. A person facing the
 * camera has their LEFT side on the right of the picture.
 */
import { add, mix, type Body, type Pose3, type Scene3, type V3 } from './figure3d';
import type { Pt } from './engine';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const rad = (d: number) => (d * Math.PI) / 180;
const f1 = (n: number) => Math.round(n * 10) / 10;

/** Facing the camera, leaning forward from the hips by `deg` with a straight back. */
const hinged = (deg: number): Pick<Pose3, 'up' | 'front'> => ({
  up: [0, -Math.sin(rad(deg)), Math.cos(rad(deg))],
  front: [0, -Math.cos(rad(deg)), -Math.sin(rad(deg))],
});

/** A floor filling the picture below `top`, with a mat lying on it. */
const floorAndMat =
  (top: number, x0: number, x1: number, y0: number, y1: number) =>
  (at: (p: V3) => Pt): string => {
    const quad = (pts: V3[], cls: string) => `<path class="${cls}" d="${pts.map(at).map((p, i) => `${i ? 'L' : 'M'}${f1(p.x)} ${f1(p.y)}`).join('')}Z"/>`;
    return (
      `<rect class="floor" x="0" y="${top}" width="320" height="400"/>` +
      quad([[x0, y0, 0], [x1, y0, 0], [x1, y0, -2.5], [x0, y0, -2.5]], 'prop-dark') +
      quad([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]], 'mat-solid')
    );
  };

// ---------- adductors ----------

/** Soles together, knees out; `drop` 0 = knees high, 1 = knees lower; `lean` = forward hinge in degrees. */
function butterfly(drop: number, lean: number): Pose3 {
  const leg = (k: 1 | -1) => ({ to: [2.2 * k, -31, 5] as V3, hint: [k, -0.1, lerp(0.62, 0.2, drop)] as V3, end: [0.15 * k, -1, 0.15] as V3 });
  const arm = (k: 1 | -1) => ({ to: [5 * k, -35, 11] as V3, hint: [k, 0.2, -0.35] as V3, end: [-0.5 * k, -0.8, -0.4] as V3 });
  return { pelvis: [0, 0, 11], ...hinged(lean), legR: leg(-1), legL: leg(1), armR: arm(-1), armL: arm(1) };
}

const butterflySolo: Scene3 = {
  yaw: 0,
  pitch: 40,
  scale: 1.65,
  x: 160,
  y: 146,
  marks: { 'adductor-longus': 'R', pectineus: 'L', 'adductor-brevis': 'L', 'adductor-magnus': 'R' },
  actors: [{ pose: (t) => butterfly(0.55 + 0.45 * t, lerp(2, 24, t)) }],
  back: floorAndMat(92, -62, 62, -48, 30),
  order: ['trunk', 'head', 'legR', 'legL', 'armR', 'armL'],
};

const butterflyPartner: Scene3 = {
  yaw: 50,
  pitch: 36,
  scale: 1.45,
  x: 98,
  y: 150,
  order: ['armL', 'trunk', 'head', 'legL', 'legR', 'armR'],
  actors: [
    // Sits tall, hands on the floor behind for support (out of the way of the inner thighs).
    { pose: (t) => ({ ...butterfly(t, 0), armR: { to: [-24, 22, 4], hint: [-0.3, 1, 0], end: [-0.4, 0.6, -0.4] }, armL: { to: [24, 22, 4], hint: [0.3, 1, 0], end: [0.4, 0.6, -0.4] } }) },
    {
      // Kneels in front, sitting back on the heels, flat back; one hand on the inner side of each knee.
      role: 'partner',
      pose: (t, [person]: Body[]): Pose3 => {
        const lean = lerp(36, 42, t);
        // The partner faces the person, so their right hand is on the person's left knee.
        const onKnee = (s: 'R' | 'L'): V3 => add(add(mix(person.hip[s], person.knee[s], 0.88), [0, -2, 0]), [0, 0, 9]);
        const arm = (s: 'R' | 'L') => ({ to: onKnee(s), hint: [s === 'R' ? -1 : 1, -0.3, -0.5] as V3, end: [s === 'R' ? -0.5 : 0.5, 0.8, -0.2] as V3 });
        const leg = (k: 1 | -1) => ({ to: [9 * k, -92, 5] as V3, hint: [0, 1, 0.1] as V3, end: [0, -1, -0.1] as V3 });
        return {
          pelvis: [0, -84, 21],
          up: [0, Math.sin(rad(lean)), Math.cos(rad(lean))],
          front: [0, Math.cos(rad(lean)), -Math.sin(rad(lean))],
          neck: [0, 0.45, 0.9],
          legR: leg(1),
          legL: leg(-1),
          armR: arm('L'),
          armL: arm('R'),
        };
      },
    },
  ],
  back: floorAndMat(84, -52, 60, -108, 28),
};

const straddle: Scene3 = {
  yaw: 0,
  pitch: 24,
  scale: 1.45,
  x: 160,
  y: 138,
  marks: { gracilis: 'R', 'adductor-magnus': 'L', 'adductor-longus': 'R', hamstrings: 'L' },
  actors: [
    {
      pose: (t) => {
        const leg = (k: 1 | -1) => ({ to: [73 * k, -54, 6] as V3, hint: [0, 0, 1] as V3, end: [0.12 * k, -0.15, 1] as V3 });
        const arm = (k: 1 | -1) => ({ to: [11 * k, lerp(-30, -54, t), 5] as V3, hint: [k, 0.3, 0.2] as V3, end: [0, -1, -0.15] as V3 });
        return { pelvis: [0, 0, 11], ...hinged(lerp(6, 40, t)), neck: [0, -Math.sin(rad(lerp(4, 30, t))), Math.cos(rad(lerp(4, 30, t)))], legR: leg(-1), legL: leg(1), armR: arm(-1), armL: arm(1) };
      },
    },
  ],
  back: floorAndMat(92, -96, 96, -72, 26),
  order: ['trunk', 'head', 'legR', 'legL', 'armR', 'armL'],
};

const sideLunge: Scene3 = {
  yaw: -32,
  hamstringEdge: true,
  pitch: 10,
  scale: 1.15,
  x: 152,
  y: 196,
  legs: ['R'],
  actors: [
    {
      pose: (t) => {
        const pelvis: V3 = [lerp(0, 28, t), lerp(0, 10, t), lerp(79, 55, t)];
        const lean = lerp(2, 26, t);
        // Hands rest on the bent (left) thigh.
        const onThigh: V3 = add(mix(pelvis, [46, -16, 44], 0.62), [6, -7, 8]);
        const arm = (k: 1 | -1) => ({ to: mix([19 * k, -6, 84], add(onThigh, [3 * k, 0, 0]), Math.min(1, t * 1.15)) as V3, hint: [k, 0.4, 0.1] as V3, end: [0.2, -0.3, -1] as V3 });
        return {
          pelvis,
          ...hinged(lean),
          neck: [0, -Math.sin(rad(lean * 0.6)), Math.cos(rad(lean * 0.6))],
          legR: { to: [-46, 0, 6], hint: [0, -1, 0], end: [0, -1, -0.12] },
          legL: { to: [44, 0, 6], hint: [0.28, -1, 0], end: [0, -1, -0.12] },
          armR: arm(-1),
          armL: arm(1),
        };
      },
    },
  ],
  back: () => '<rect class="floor" x="0" y="186" width="320" height="200"/>',
  order: ['legR', 'trunk', 'head', 'legL', 'armR', 'armL'],
};

export const THIGH_SCENES = { butterflySolo, butterflyPartner, straddle, sideLunge };

// ---------- outer thigh ----------

/** Feet flat, right leg crossed behind the left. */
const crossedFeet = { legR: { to: [15, 15, 6] as V3, hint: [0, -1, 0] as V3, end: [-0.1, -1, -0.12] as V3 }, legL: { to: [0, -6, 6] as V3, hint: [0, -1, 0] as V3, end: [0.1, -1, -0.12] as V3 } };

const crossLean: Scene3 = {
  yaw: 42,
  pitch: 8,
  scale: 1.22,
  x: 168,
  y: 270,
  legs: ['R'],
  actors: [
    {
      pose: (t) => {
        // Hip pushed out to the right, trunk leaning left in one plane (no forward bend).
        const lean = rad(lerp(0, 32, t));
        const up: V3 = [Math.sin(lean * 0.25), 0, Math.cos(lean * 0.25)];
        const chestUp: V3 = [Math.sin(lean), 0, Math.cos(lean)];
        const pelvis: V3 = [lerp(3, -17, t), 2, lerp(88, 85.5, t)];
        const head: V3 = add(pelvis, [Math.sin(lean * 0.7) * 62, 0, Math.cos(lean * 0.7) * 62]);
        return {
          pelvis,
          up,
          chestUp,
          front: [0, -1, 0],
          neck: chestUp,
          ...crossedFeet,
          // Right arm overhead, following the lean; left hand on the hip.
          armR: { to: add(head, [lerp(-12, 10, t), 0, lerp(42, 34, t)]), hint: [-1, 0, 0.4], end: [lerp(0.1, 0.8, t), 0, 0.7] },
          armL: { to: add(pelvis, [17, -4, 8]), hint: [1, 0.3, 0], end: [-0.7, -0.5, -0.4] },
        };
      },
    },
  ],
  back: () => '<rect class="floor" x="0" y="262" width="320" height="200"/>',
  order: ['armL', 'trunk', 'legR', 'legL', 'head', 'armR'],
};

const wallLean: Scene3 = {
  yaw: 24,
  pitch: 8,
  scale: 1.3,
  x: 172,
  y: 252,
  legs: ['R'],
  actors: [
    {
      pose: (t) => {
        // One straight line from the feet to the head; the right hip sinks toward the wall.
        const pelvis: V3 = [lerp(1, -17, t), 2, lerp(88, 85.5, t)];
        const up: V3 = [lerp(0, 0.06, t), 0, 1];
        return {
          pelvis,
          up,
          front: [0, -1, 0],
          ...crossedFeet,
          // Right forearm upright on the wall; left hand on the hip.
          armR: { to: [-42, -4, 158], hint: [-0.6, 0, -1], end: [0, 0, 1] },
          armL: { to: add(pelvis, [17, -4, 8]), hint: [1, 0.3, 0], end: [-0.7, -0.5, -0.4] },
        };
      },
    },
  ],
  back: (at) => {
    const wall = ([[-47, -12, 0], [-47, 46, 0], [-47, 46, 196], [-47, -12, 196]] as V3[]).map(at);
    return (
      '<rect class="floor" x="0" y="244" width="320" height="200"/>' +
      `<path class="prop" d="${wall.map((p, i) => `${i ? 'L' : 'M'}${f1(p.x)} ${f1(p.y)}`).join('')}Z"/>`
    );
  },
  order: ['armL', 'trunk', 'legR', 'legL', 'head', 'armR'],
};

const partnerAcross: Scene3 = {
  yaw: 10,
  pitch: 42,
  scale: 1.42,
  x: 148,
  y: 186,
  legs: ['R'],
  order: ['armL', 'legL', 'trunk', 'head', 'legR', 'armR'],
  actors: [
    {
      // On the back, head to the left, seen from their right. Pelvis level, both knees straight.
      pose: (t) => ({
        pelvis: [0, 0, 11],
        up: [-1, 0, 0],
        front: [0, 0, 1],
        neck: [-1, 0, 0.05],
        face: [0, 0, 1],
        legR: { to: [lerp(84, 78, t), lerp(-10, 27, t), lerp(14, 25, t)], hint: [0, 0, 1], end: [0.2, 0, 1] },
        legL: { to: [84, 11, 6], hint: [0, 0, 1], end: [0.2, 0, 1] },
        armR: { to: [-4, -36, 4], hint: [0, -1, 0], end: [1, -0.3, -0.1] },
        armL: { to: [-6, 30, 4], hint: [0, 1, 0], end: [1, 0.2, -0.1] },
      }),
    },
    {
      // Kneels on the far side by the legs: one hand draws the ankle across, the other keeps the right hip down.
      role: 'partner',
      inFront: ['armR', 'armL'],
      pose: (t, [person]: Body[]): Pose3 => {
        const lean = lerp(44, 36, t);
        const front: V3 = [-0.2, -1, 0];
        return {
          pelvis: [44, 64, 24],
          up: [-0.12, -Math.sin(rad(lean)), Math.cos(rad(lean))],
          front,
          neck: [-0.1, -0.45, 0.9],
          legR: { to: [34, 68, 5], hint: [-0.1, -1, 0], end: [0, 1, 0] },
          legL: { to: [56, 68, 5], hint: [0.1, -1, 0], end: [0, 1, 0] },
          // Facing the camera, so their left hand is on the right of the picture.
          armL: { to: add(person.ankle.R, [-3, 4, 4]), hint: [1, 0, 0.3], end: [-0.2, -0.8, -0.5] },
          armR: { to: add(person.hip.R, [5, 4, 13]), hint: [-1, 0.2, 0.3], end: [-0.6, -0.6, -0.4] },
        };
      },
    },
  ],
  back: floorAndMat(96, -92, 112, -44, 40),
};

export const OUTER_THIGH_SCENES = { crossLean, wallLean, partnerAcross };
