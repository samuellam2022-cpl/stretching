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
