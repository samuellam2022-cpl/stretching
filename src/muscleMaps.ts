/**
 * Tap-to-pick muscle drawings for the thigh groups. Each drawing is a schematic, original
 * picture of one view of the RIGHT thigh. It shows the group's muscles as tappable shapes,
 * the neighbouring body parts in grey for context, inner/outer arrows, and a small
 * full-body figure in a corner showing which leg and which view it is.
 *
 * All drawings are simplified and not to scale. Muscle borders are approximate.
 */
import { getMuscle } from './data';
import { getLang, loc, t } from './i18n';
import type { Localized } from './types';

type P = [number, number];

/** Closed smooth curve through the points (Catmull-Rom converted to cubic Béziers). */
export function smooth(pts: P[]): string {
  const n = pts.length;
  const at = (i: number): P => pts[(i + n) % n];
  let d = `M${at(0)[0]} ${at(0)[1]}`;
  for (let i = 0; i < n; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const c1: P = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: P = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`;
  }
  return d + 'Z';
}

export interface MapMuscle {
  id: string;
  d: string;
  /** Where the label line ends, inside the muscle's visible area. */
  dot: P;
  /** Label position: x, y and which way the text runs from x. */
  label: { x: number; y: number; anchor: 'start' | 'middle' | 'end' };
}

/** A grey neighbouring body part, named so the picture is easy to place. */
interface Landmark {
  text: Localized;
  x: number;
  y: number;
  anchor: 'start' | 'middle' | 'end';
  /** Optional short line from the text to the landmark. */
  to?: P;
}

/** Which way the small full-body figure faces, and so which side of it the right leg is on. */
type InsetView = 'back' | 'front';

export interface MuscleMap {
  group: string;
  /** x, y, width, height. */
  viewBox: [number, number, number, number];
  aria: Localized;
  /** Context drawn under the muscles (the leg, the calf...). */
  under: string;
  /** Context drawn over the muscles (e.g. the buttock covering the hamstring origins). */
  over: string;
  /** In drawing order: deeper muscles first. */
  muscles: MapMuscle[];
  landmarks: Landmark[];
  /** Which side of the picture is towards the body's midline. */
  innerSide: 'left' | 'right';
  /** y of the inner/outer arrows; they run from the picture's centre out to its edges. */
  arrowY: number;
  inset: { x: number; y: number; view: InsetView; caption: Localized };
}

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** "Biceps femoris (long / short head)" → "Biceps femoris". Label text only. */
const shortName = (id: string): string => {
  const m = getMuscle(id);
  return m ? loc(m.name).replace(/\s*[（(].*$/, '').trim() : id;
};

const textLines = (s: string, x: number, y: number, anchor: string, cls: string, lineH = 12): string => {
  // A caption split after its comma ("Right leg, / back view"), so it fits the corner.
  const parts = s.split(/(?<=[,，])\s*/);
  return parts.map((p, i) => `<text class="${cls}" x="${x}" y="${y + i * lineH}" text-anchor="${anchor}">${esc(p)}</text>`).join('');
};

/** Small full-body figure with the right thigh highlighted. (cx, top) is the top of the head. */
function insetFigure(map: MuscleMap): string {
  const { x, y, view, caption } = map.inset;
  // From behind, the person's right is the viewer's right; from the front it is the viewer's left.
  const rightIsViewerRight = view === 'back';
  const legX = (right: boolean) => x + ((right === rightIsViewerRight ? 1 : -1) * 6);
  const hip = y + 58;
  const knee = hip + 30;
  const foot = hip + 60;
  const leg = (right: boolean) => `<line x1="${legX(right)}" y1="${hip}" x2="${legX(right) + (right === rightIsViewerRight ? 1 : -1)}" y2="${foot}"/>`;
  const rx = legX(true);
  const dx = rightIsViewerRight ? 0.5 : -0.5;
  return `<g class="map-inset" aria-hidden="true">
    <rect class="map-inset-box" x="${x - 44}" y="${y - 8}" width="88" height="${foot - y + 40}" rx="10"/>
    <line class="map-inset-mid" x1="${x}" y1="${y - 2}" x2="${x}" y2="${foot + 4}"/>
    <g class="map-inset-body">
      <circle cx="${x}" cy="${y + 8}" r="7"/>
      <rect x="${x - 12}" y="${y + 17}" width="24" height="${hip - y - 13}" rx="7"/>
      <line x1="${x - 11}" y1="${y + 22}" x2="${x - 20}" y2="${y + 60}"/>
      <line x1="${x + 11}" y1="${y + 22}" x2="${x + 20}" y2="${y + 60}"/>
      ${leg(false)}${leg(true)}
    </g>
    <line class="map-inset-hl" x1="${rx}" y1="${hip + 3}" x2="${rx + dx}" y2="${knee}"/>
    ${textLines(loc(caption), x, foot + 20, 'middle', 'map-inset-caption')}
  </g>`;
}

/** Inner and outer arrows, from near the picture's centre out to its edges. */
function sideArrows(map: MuscleMap): string {
  const [vx, , vw] = map.viewBox;
  const y = map.arrowY;
  const mid = vx + vw / 2;
  const left = vx + 6;
  const right = vx + vw - 6;
  const arrow = (from: number, to: number, label: string) => {
    const dir = Math.sign(to - from);
    const head = `${to},${y} ${to - dir * 8},${y - 5} ${to - dir * 8},${y + 5}`;
    return `<line x1="${from}" y1="${y}" x2="${to - dir * 6}" y2="${y}"/><polygon points="${head}"/>
      <text x="${to}" y="${y - 9}" text-anchor="${dir < 0 ? 'start' : 'end'}">${esc(label)}</text>`;
  };
  const inner = t('mapInner');
  const outer = t('mapOuter');
  const leftLabel = map.innerSide === 'left' ? inner : outer;
  const rightLabel = map.innerSide === 'left' ? outer : inner;
  return `<g class="map-arrows" aria-hidden="true">
    ${arrow(mid - 30, left, leftLabel)}
    ${arrow(mid + 30, right, rightLabel)}
  </g>`;
}

/** The picture. `selected` is a muscle id or undefined. Tapping a shape is handled in main.ts via data-pick-muscle. */
export function muscleMapSvg(map: MuscleMap, selected?: string): string {
  const shapes = map.muscles
    .map((m) => {
      const name = getMuscle(m.id) ? loc(getMuscle(m.id)!.name) : m.id;
      const on = m.id === selected;
      return `<path class="ham-muscle" data-pick-muscle="${m.id}" data-m="${m.id}" d="${m.d}" role="button" tabindex="0" aria-pressed="${on}" aria-label="${esc(name)}"${on ? ' data-on="true"' : ''}/>`;
    })
    .join('');

  const labels = map.muscles
    .map((m) => {
      const lineFrom: P =
        m.label.anchor === 'middle' ? [m.label.x, m.label.y + 5] : [m.label.anchor === 'end' ? m.label.x + 4 : m.label.x - 4, m.label.y - 4];
      return `<g class="ham-label" aria-hidden="true">
      <line x1="${lineFrom[0]}" y1="${lineFrom[1]}" x2="${m.dot[0]}" y2="${m.dot[1]}"/>
      <circle cx="${m.dot[0]}" cy="${m.dot[1]}" r="3"/>
      <text x="${m.label.x}" y="${m.label.y}" text-anchor="${m.label.anchor}">${esc(shortName(m.id))}</text>
    </g>`;
    })
    .join('');

  const landmarks = map.landmarks
    .map((l) => {
      const line = l.to ? `<line x1="${l.anchor === 'start' ? l.x - 3 : l.x + 3}" y1="${l.y - 4}" x2="${l.to[0]}" y2="${l.to[1]}"/>` : '';
      return `${line}<text x="${l.x}" y="${l.y}" text-anchor="${l.anchor}" lang="${getLang() === 'zh' ? 'zh-HK' : 'en'}">${esc(loc(l.text))}</text>`;
    })
    .join('');

  return `<svg class="ham-map" data-map="${map.group}" viewBox="${map.viewBox.join(' ')}" role="group" aria-label="${esc(loc(map.aria))}"${selected ? ' data-has-selection="true"' : ''}>
    ${map.under}
    ${shapes}
    ${map.over}
    ${labels}
    <g class="map-landmarks" aria-hidden="true">${landmarks}</g>
    ${sideArrows(map)}
    ${insetFigure(map)}
  </svg>`;
}

// ---------- Hamstrings: back of the right thigh ----------
//
// Orientation (posterior view of the right leg): the viewer's left is medial
// (towards the midline), the viewer's right is lateral (outer side).
//
// What the shapes represent (simplified, not to scale):
//  - Biceps femoris: the lateral hamstring. Long head starts at the ischial
//    tuberosity (sit bone), runs obliquely outwards and ends on the fibular
//    head (outer side below the knee). The short head is deeper and is not drawn
//    separately.
//  - Semitendinosus: superficial, medial-central. Starts at the same sit bone, has
//    a muscle belly in the upper half and a long thin tendon in the lower half that
//    ends on the inner side of the shin below the knee.
//  - Semimembranosus: medial and DEEPER, partly under the semitendinosus. Only its
//    medial part is visible from behind, so it is drawn first and the
//    semitendinosus overlaps it. Ends on the back-inner side of the shin bone.
// The gap between the lateral and medial tendons above the knee is the upper
// border of the popliteal fossa (the hollow behind the knee). The buttock is drawn
// over the top of the muscles: the hamstrings start under the gluteus maximus.

const HAM_THIGH = smooth([
  [100, 36], [103, 120], [108, 200], [113, 260], [120, 322], [124, 372],
  [200, 372], [206, 322], [213, 260], [219, 200], [222, 120], [224, 38],
]);

/** Top of the calf, running off the bottom of the picture. */
const HAM_CALF = smooth([[124, 352], [200, 352], [212, 384], [218, 430], [214, 480], [206, 520], [120, 520], [110, 480], [106, 430], [112, 384]]);
/** The two heads of the calf muscle (gastrocnemius); the inner head is the larger and lower one. */
const HAM_GASTROC = [
  smooth([[116, 388], [140, 378], [160, 390], [160, 432], [150, 474], [128, 478], [114, 440]]),
  smooth([[164, 390], [186, 378], [208, 388], [212, 424], [200, 458], [176, 462], [166, 432]]),
];
/** Right buttock (gluteal fold at its lower edge) and, past the midline cleft, a glimpse of the left one. */
const HAM_BUTTOCK = smooth([[94, -40], [120, -62], [170, -68], [218, -56], [240, -24], [240, 14], [222, 42], [188, 60], [146, 66], [112, 60], [96, 44], [90, 4]]);
const HAM_BUTTOCK_FAR = smooth([[90, -40], [64, -62], [30, -58], [14, -26], [16, 16], [38, 48], [72, 62], [94, 44]]);

const HAMSTRINGS: MuscleMap = {
  group: 'hamstrings',
  viewBox: [-16, -96, 352, 580],
  aria: {
    en: 'Back of the right thigh with the three hamstring muscles, between the buttock and the back of the knee',
    zh: '右大腿後面，三條大腿後側肌肉，上面係臀部，下面係膝頭後面',
  },
  under: `
    <path class="map-context" d="${HAM_CALF}"/>
    ${HAM_GASTROC.map((d) => `<path class="map-context-2" d="${d}"/>`).join('')}
    <path class="ham-thigh" d="${HAM_THIGH}"/>
    <path class="map-crease" d="M128 380 Q162 392 196 380"/>`,
  over: `
    <path class="map-context map-context-far" d="${HAM_BUTTOCK_FAR}"/>
    <path class="map-context" d="${HAM_BUTTOCK}"/>
    <path class="map-crease" d="M92 -52 Q86 -6 95 40"/>`,
  muscles: [
    // Drawing order matters: semimembranosus (deeper) first, semitendinosus over it.
    {
      id: 'semimembranosus',
      d: smooth([
        [114, 50], [132, 42], [146, 48], [154, 110], [158, 180], [155, 240], [150, 290], [142, 330], [138, 348],
        [130, 348], [124, 330], [128, 290], [126, 250], [121, 200], [116, 150], [113, 100],
      ]),
      dot: [132, 230],
      label: { x: 98, y: 248, anchor: 'end' },
    },
    {
      id: 'semitendinosus',
      d: smooth([
        [128, 48], [142, 43], [154, 50], [162, 110], [165, 170], [160, 215], [156, 260], [152, 310], [147, 346],
        [140, 346], [142, 300], [145, 255], [144, 215], [138, 170], [131, 110], [126, 70],
      ]),
      dot: [140, 110],
      label: { x: 98, y: 132, anchor: 'end' },
    },
    {
      id: 'biceps-femoris',
      d: smooth([
        [152, 50], [160, 45], [182, 90], [198, 140], [208, 200], [211, 260], [209, 305], [203, 332], [198, 344],
        [190, 344], [188, 320], [181, 285], [172, 240], [168, 190], [166, 140], [162, 92], [156, 64],
      ]),
      dot: [190, 200],
      label: { x: 236, y: 204, anchor: 'start' },
    },
  ],
  landmarks: [
    { text: { en: 'Buttock', zh: '臀部' }, x: 172, y: -8, anchor: 'middle' },
    { text: { en: 'Back of knee', zh: '膝頭後面' }, x: 230, y: 380, anchor: 'start', to: [180, 387] },
    { text: { en: 'Top of calf', zh: '小腿上段' }, x: 230, y: 440, anchor: 'start', to: [206, 430] },
  ],
  innerSide: 'left',
  arrowY: -78,
  inset: { x: 32, y: 324, view: 'back', caption: { en: 'Right leg, back view', zh: '右腳，由後面睇' } },
};

const MAPS: MuscleMap[] = [HAMSTRINGS];

export const mapFor = (groupId: string): MuscleMap | undefined => MAPS.find((m) => m.group === groupId);

/** Every muscle that can be picked on one of the drawings. */
export const MAP_MUSCLE_IDS = MAPS.flatMap((m) => m.muscles.map((x) => x.id));
