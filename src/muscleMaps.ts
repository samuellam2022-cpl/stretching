/**
 * Tap-to-pick muscle drawings for the thigh and back groups. Each thigh drawing is a schematic,
 * original picture of one view of the RIGHT thigh; each back drawing is the whole torso from
 * behind, with both sides drawn because back muscles come in pairs. A drawing shows the group's
 * muscles as tappable shapes, the neighbouring body parts in grey for context, side arrows, and
 * a small full-body figure in a corner showing which part of the body and which view it is.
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
  label: { x: number; y: number; anchor: 'start' | 'middle' | 'end'; wrap?: boolean };
  /** Colour on the drawing and its chip. 'fascia' is a pale, non-muscle fill (the IT band). */
  tone: 1 | 2 | 3 | 4 | 5 | 'fascia';
  /** Can't be seen from the surface: drawn as a dashed outline, picked from the chips under the drawing. */
  deep?: boolean;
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
/** What the corner figure highlights: part of the right thigh, or a region of the back. */
type InsetHighlight = 'center' | 'inner' | 'outer' | 'upper-back' | 'lats' | 'spinal' | 'lower-back';

export interface MuscleMap {
  group: string;
  /** Heading above the drawing. */
  pick: Localized;
  /** Small print under the drawing: what is simplified or hidden. */
  note: Localized;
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
  /** 'left-right': both sides of the body are drawn, so the arrows name the body's left and right instead. */
  arrows?: 'inner-outer' | 'left-right';
  /** y of the inner/outer arrows; they run from the picture's centre out to its edges. */
  arrowY: number;
  /** Corner figure: where it sits, which way it faces, and which part of the right thigh is highlighted. */
  inset: { x: number; y: number; view: InsetView; hl: InsetHighlight; caption: Localized };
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

/** "Rhomboid major / minor" → ["Rhomboid major /", "minor"]; "Erector spinae" → ["Erector", "spinae"]. */
function labelLines(s: string, wrap?: boolean): string[] {
  if (!wrap || !s.includes(' ')) return [s];
  const slash = s.indexOf(' / ');
  if (slash > 0) return [s.slice(0, slash + 2), s.slice(slash + 3)];
  const mid = s.length / 2;
  let best = -1;
  for (let i = 0; i < s.length; i++) if (s[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  return [s.slice(0, best), s.slice(best + 1)];
}

/** Highlight on the corner figure's torso for a back region. (x, y) is the top of the head. */
function backHighlight(hl: InsetHighlight, x: number, y: number): string {
  const seg = (x1: number, y1: number, x2: number, y2: number, w: number) =>
    `<line class="map-inset-hl" style="stroke-width:${w}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  switch (hl) {
    case 'upper-back':
      return seg(x - 6, y + 27, x + 6, y + 27, 11);
    case 'lats':
      return seg(x - 8, y + 31, x - 7, y + 49, 6) + seg(x + 8, y + 31, x + 7, y + 49, 6);
    case 'spinal':
      return seg(x, y + 20, x, y + 57, 5);
    case 'lower-back':
      return seg(x - 6, y + 50, x + 6, y + 50, 9);
    default:
      return '';
  }
}

/** Small full-body figure with the right thigh, or a region of the back, highlighted. (cx, top) is the top of the head. */
function insetFigure(map: MuscleMap): string {
  const { x, y, view, hl, caption } = map.inset;
  // From behind, the person's right is the viewer's right; from the front it is the viewer's left.
  const rightIsViewerRight = view === 'back';
  const legX = (right: boolean) => x + ((right === rightIsViewerRight ? 1 : -1) * 6);
  const hip = y + 58;
  const knee = hip + 30;
  const foot = hip + 60;
  const leg = (right: boolean) => `<line x1="${legX(right)}" y1="${hip}" x2="${legX(right) + (right === rightIsViewerRight ? 1 : -1)}" y2="${foot}"/>`;
  // Outer = away from the figure's midline: the viewer's right from behind, the viewer's left from the front.
  const outerDir = rightIsViewerRight ? 1 : -1;
  const rx = legX(true) + (hl === 'outer' ? 3 * outerDir : hl === 'inner' ? -3 * outerDir : 0);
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
    ${
      hl === 'center' || hl === 'inner' || hl === 'outer'
        ? `<line class="map-inset-hl${hl === 'center' ? '' : ' map-inset-hl-edge'}" x1="${rx}" y1="${hip + 3}" x2="${rx + dx}" y2="${knee}"/>`
        : backHighlight(hl, x, y)
    }
    ${textLines(loc(caption), x, foot + 20, 'middle', 'map-inset-caption')}
  </g>`;
}

/** Inner and outer (or left and right) arrows, from near the picture's centre out to its edges. */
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
  // Back views are seen from behind, so the body's left is the viewer's left.
  const leftRight = map.arrows === 'left-right';
  const leftLabel = leftRight ? t('mapLeft') : map.innerSide === 'left' ? inner : outer;
  const rightLabel = leftRight ? t('mapRight') : map.innerSide === 'left' ? outer : inner;
  return `<g class="map-arrows" aria-hidden="true">
    ${arrow(mid - 30, left, leftLabel)}
    ${arrow(mid + 30, right, rightLabel)}
  </g>`;
}

/** The picture. `selected` is a muscle id or undefined. Tapping a shape is handled in main.ts via data-pick-muscle. */
export function muscleMapSvg(map: MuscleMap, selected?: string): string {
  const shapes = map.muscles
    .filter((m) => !m.deep)
    .map((m) => {
      const name = getMuscle(m.id) ? loc(getMuscle(m.id)!.name) : m.id;
      const on = m.id === selected;
      return `<path class="ham-muscle" data-pick-muscle="${m.id}" data-m="${m.id}" data-tone="${m.tone}" d="${m.d}" role="button" tabindex="0" aria-pressed="${on}" aria-label="${esc(name)}"${on ? ' data-on="true"' : ''}/>`;
    })
    .join('');
  // Deep muscles: a dashed outline over what covers them. Not tappable (taps go to the muscle on top);
  // they are picked from the chips under the drawing and fill in when chosen.
  const deep = map.muscles
    .filter((m) => m.deep)
    .map((m) => `<path class="ham-muscle map-deep" data-m="${m.id}" data-tone="${m.tone}" d="${m.d}" aria-hidden="true"${m.id === selected ? ' data-on="true"' : ''}/>`)
    .join('');

  const labels = map.muscles
    .map((m) => {
      const lineFrom: P =
        m.label.anchor === 'middle' ? [m.label.x, m.label.y + 5] : [m.label.anchor === 'end' ? m.label.x + 4 : m.label.x - 4, m.label.y - 4];
      const lines = labelLines(shortName(m.id), m.label.wrap);
      const text = lines
        .map((s, i) => `<text x="${m.label.x}" y="${m.label.y + i * 13}" text-anchor="${m.label.anchor}">${esc(s)}</text>`)
        .join('');
      return `<g class="ham-label" aria-hidden="true">
      <line x1="${lineFrom[0]}" y1="${lineFrom[1]}" x2="${m.dot[0]}" y2="${m.dot[1]}"/>
      <circle cx="${m.dot[0]}" cy="${m.dot[1]}" r="3"/>
      ${text}${
        m.deep
          ? `<text class="map-deep-tag" x="${m.label.x}" y="${m.label.y + lines.length * 13 - 1}" text-anchor="${m.label.anchor}">${esc(t('mapDeep'))}</text>`
          : ''
      }
    </g>`;
    })
    .join('');

  const landmarks = map.landmarks
    .map((l) => {
      const from: P = l.anchor === 'middle' ? [l.x, l.y - 11] : [l.anchor === 'start' ? l.x - 3 : l.x + 3, l.y - 4];
      const line = l.to ? `<line x1="${from[0]}" y1="${from[1]}" x2="${l.to[0]}" y2="${l.to[1]}"/>` : '';
      return `${line}<text x="${l.x}" y="${l.y}" text-anchor="${l.anchor}" lang="${getLang() === 'zh' ? 'zh-HK' : 'en'}">${esc(loc(l.text))}</text>`;
    })
    .join('');

  return `<svg class="ham-map" data-map="${map.group}" viewBox="${map.viewBox.join(' ')}" role="group" aria-label="${esc(loc(map.aria))}"${selected ? ' data-has-selection="true"' : ''}>
    ${map.under}
    ${shapes}
    ${deep}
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
  pick: { en: 'Tap a hamstring muscle', zh: '撳一條大腿後側肌肉' },
  note: {
    en: 'Schematic view of the back of the right thigh, simplified and not to scale. The semimembranosus lies deeper and is partly covered by the semitendinosus. The short head of the biceps femoris is deeper still and is not drawn separately. Muscle borders are approximate.',
    zh: '右大腿後面嘅示意圖，已簡化，比例僅供參考。半膜肌位置較深，部分被半腱肌遮住；股二頭肌短頭更深，冇另外畫出。肌肉界線只係大概位置。',
  },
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
      tone: 3,
      dot: [132, 230],
      label: { x: 98, y: 248, anchor: 'end' },
    },
    {
      id: 'semitendinosus',
      d: smooth([
        [128, 48], [142, 43], [154, 50], [162, 110], [165, 170], [160, 215], [156, 260], [152, 310], [147, 346],
        [140, 346], [142, 300], [145, 255], [144, 215], [138, 170], [131, 110], [126, 70],
      ]),
      tone: 2,
      dot: [140, 110],
      label: { x: 98, y: 132, anchor: 'end' },
    },
    {
      id: 'biceps-femoris',
      d: smooth([
        [152, 50], [160, 45], [182, 90], [198, 140], [208, 200], [211, 260], [209, 305], [203, 332], [198, 344],
        [190, 344], [188, 320], [181, 285], [172, 240], [168, 190], [166, 140], [162, 92], [156, 64],
      ]),
      tone: 1,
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
  inset: { x: 32, y: 324, view: 'back', hl: 'center', caption: { en: 'Right leg, back view', zh: '右腳，由後面睇' } },
};

// ---------- Shared pieces for the front views of the right thigh ----------
//
// Front view of the right leg: the viewer's left is lateral (outer side), the viewer's right is
// medial (towards the midline). The outer edge is higher (hip) and the inner edge starts lower,
// at the groin.

const FRONT_THIGH = smooth([
  [96, 30], [98, 120], [104, 200], [112, 270], [120, 330], [128, 372],
  [204, 372], [212, 330], [220, 270], [228, 200], [234, 120], [240, 64],
]);
/** Top of the shin and the front of the knee, running off the bottom of the picture. */
const SHIN = smooth([[130, 356], [204, 356], [212, 396], [208, 450], [202, 520], [136, 520], [128, 450], [124, 396]]);
const kneecap = (cx: number) => `<ellipse class="map-bone" cx="${cx}" cy="388" rx="20" ry="24"/>`;
/** Front point of the hip bone (anterior superior iliac spine). */
const asis = (cx: number, cy: number) => `<ellipse class="map-bone" cx="${cx}" cy="${cy}" rx="9" ry="6"/>`;

// ---------- Quadriceps: front of the right thigh ----------
//
//  - Rectus femoris: down the middle, from just below the front point of the hip bone to the
//    top of the kneecap. Crosses the hip and the knee.
//  - Vastus lateralis: the large outer one, from the top of the thigh bone to the outer kneecap.
//  - Vastus medialis: the inner one, its bulk a teardrop just above and inside the knee.
//  - Vastus intermedius: deep, on the front of the thigh bone under the rectus femoris. Dashed.
// The lower belly and the pelvis are grey above the groin crease; a glimpse of the left thigh
// sits past the midline.

const QUAD_PELVIS = smooth([[-60, -60], [380, -60], [380, 52], [320, 70], [250, 84], [200, 52], [150, 22], [106, -4], [80, -12], [40, -14], [-60, -10]]);
const QUAD_OTHER_THIGH = smooth([[262, 96], [310, 84], [380, 84], [380, 520], [276, 520], [268, 380], [262, 240]]);

const QUADRICEPS: MuscleMap = {
  group: 'quadriceps',
  pick: { en: 'Tap a quadriceps muscle', zh: '撳一條股四頭肌' },
  note: {
    en: 'Schematic view of the front of the right thigh, simplified and not to scale. The vastus intermedius lies deep under the rectus femoris and is shown as a dashed outline: pick it from the names below the drawing. Muscle borders are approximate.',
    zh: '右大腿前面嘅示意圖，已簡化，比例僅供參考。股中間肌喺股直肌下面，位置較深，用虛線畫出：喺圖下面嘅名度揀。肌肉界線只係大概位置。',
  },
  viewBox: [-40, -96, 400, 580],
  aria: {
    en: 'Front of the right thigh with the four quadriceps muscles, between the hip and the kneecap',
    zh: '右大腿前面，四條股四頭肌，上面係髖部，下面係膝蓋骨',
  },
  under: `
    <path class="map-context map-context-far" d="${QUAD_OTHER_THIGH}"/>
    <path class="map-context" d="${SHIN}"/>
    <path class="ham-thigh" d="${FRONT_THIGH}"/>`,
  over: `
    <path class="map-context" d="${QUAD_PELVIS}"/>
    ${asis(100, -10)}
    ${kneecap(166)}`,
  muscles: [
    {
      id: 'vastus-lateralis',
      d: smooth([[100, 46], [118, 40], [132, 100], [142, 180], [148, 260], [152, 330], [150, 374], [136, 376], [122, 340], [110, 280], [103, 200], [99, 120]]),
      tone: 1,
      dot: [124, 220],
      label: { x: 86, y: 224, anchor: 'end' },
    },
    {
      id: 'vastus-medialis',
      d: smooth([[196, 190], [210, 182], [222, 240], [222, 310], [210, 356], [186, 378], [174, 372], [180, 330], [188, 280], [190, 236]]),
      tone: 3,
      dot: [206, 300],
      label: { x: 250, y: 322, anchor: 'start' },
    },
    {
      id: 'rectus-femoris',
      d: smooth([[124, 12], [140, 10], [156, 50], [174, 120], [180, 200], [178, 270], [172, 330], [168, 364], [158, 364], [152, 330], [146, 270], [140, 200], [132, 120], [122, 56]]),
      tone: 2,
      dot: [162, 170],
      label: { x: 250, y: 140, anchor: 'start' },
    },
    {
      id: 'vastus-intermedius',
      d: smooth([[136, 80], [160, 72], [180, 150], [188, 240], [184, 320], [170, 356], [154, 350], [144, 270], [138, 170]]),
      tone: 4,
      deep: true,
      dot: [186, 236],
      label: { x: 250, y: 232, anchor: 'start' },
    },
  ],
  landmarks: [
    { text: { en: 'Hip bone, front point', zh: '盆骨前面突出嘅骨' }, x: 86, y: -26, anchor: 'end', to: [96, -14] },
    { text: { en: 'Groin', zh: '腹股溝' }, x: 258, y: 60, anchor: 'start', to: [234, 70] },
    { text: { en: 'Kneecap', zh: '膝蓋骨' }, x: 236, y: 398, anchor: 'start', to: [186, 392] },
    { text: { en: 'Top of shin', zh: '小腿骨上端' }, x: 236, y: 452, anchor: 'start', to: [206, 446] },
    { text: { en: 'Left thigh', zh: '左大腿' }, x: 322, y: 480, anchor: 'middle' },
  ],
  innerSide: 'right',
  arrowY: -78,
  inset: { x: 16, y: 324, view: 'front', hl: 'center', caption: { en: 'Right leg, front view', zh: '右腳，由前面睇' } },
};

// ---------- Adductors: inner side of the right thigh, seen from the front ----------
//
// The thigh is turned so its inner side faces the viewer. The muscles fan out from the pubic bone
// (top right, at the midline) down to the inner thigh bone and the inner knee:
//  - Pectineus: short, the highest and most outer, just below the groin.
//  - Adductor longus: the diagonal band from the pubic bone to the middle of the thigh bone.
//  - Adductor brevis: deep under the pectineus and adductor longus. Dashed.
//  - Gracilis: long and thin along the inner edge, down past the knee to the inner shin.
//  - Adductor magnus: mostly further back; only its inner part shows, between the gracilis and
//    the adductor longus, down to just above the inner knee.
// The front of the thigh (quadriceps) is grey on the outer side.

const ADD_THIGH = smooth([
  [96, 30], [98, 120], [104, 200], [112, 270], [120, 330], [128, 372],
  [206, 372], [222, 330], [236, 270], [246, 200], [252, 120], [256, 56],
]);
const ADD_PELVIS = smooth([[-60, -60], [380, -60], [380, 40], [300, 40], [262, 46], [200, 22], [150, 6], [106, -4], [80, -12], [40, -14], [-60, -10]]);
const ADD_PUBIS = smooth([[200, 20], [250, 12], [292, 18], [298, 38], [262, 50], [214, 40]]);
const ADD_OTHER_THIGH = smooth([[308, 60], [380, 56], [380, 520], [322, 520], [310, 300]]);
const ADD_QUADS = smooth([[98, 40], [150, 20], [166, 110], [160, 220], [170, 300], [180, 372], [128, 372], [112, 280], [100, 160]]);

const ADDUCTORS: MuscleMap = {
  group: 'adductors',
  pick: { en: 'Tap an adductor muscle', zh: '撳一條內收肌' },
  note: {
    en: 'Schematic view of the inner side of the right thigh, seen from the front, simplified and not to scale. The adductor brevis lies deep under the pectineus and adductor longus and is shown as a dashed outline: pick it from the names below the drawing. Most of the adductor magnus is further back; only its inner part shows here. Muscle borders are approximate.',
    zh: '由前面睇右大腿內側嘅示意圖，已簡化，比例僅供參考。內收短肌喺恥骨肌同內收長肌下面，位置較深，用虛線畫出：喺圖下面嘅名度揀。內收大肌大部分喺較後位置，呢度只見到內側部分。肌肉界線只係大概位置。',
  },
  viewBox: [-40, -96, 400, 580],
  aria: {
    en: 'Inner side of the right thigh with the five adductor muscles, from the pubic bone down to the inner knee',
    zh: '右大腿內側，五條內收肌，由恥骨去到膝頭內側',
  },
  under: `
    <path class="map-context map-context-far" d="${ADD_OTHER_THIGH}"/>
    <path class="map-context" d="${SHIN}"/>
    <path class="ham-thigh" d="${ADD_THIGH}"/>
    <path class="map-region" d="${ADD_QUADS}"/>`,
  over: `
    <path class="map-context" d="${ADD_PELVIS}"/>
    <path class="map-bone" d="${ADD_PUBIS}"/>
    <line class="map-midline" x1="298" y1="-56" x2="298" y2="112"/>
    ${kneecap(152)}`,
  muscles: [
    {
      id: 'adductor-magnus',
      d: smooth([[230, 96], [240, 130], [232, 210], [216, 282], [200, 342], [186, 346], [186, 296], [184, 246], [202, 186], [218, 128]]),
      tone: 3,
      dot: [214, 262],
      label: { x: 258, y: 272, anchor: 'start' },
    },
    {
      id: 'pectineus',
      d: smooth([[184, 26], [214, 32], [206, 62], [176, 112], [160, 108], [166, 70]]),
      tone: 5,
      dot: [184, 70],
      label: { x: 86, y: 44, anchor: 'end' },
    },
    {
      id: 'adductor-longus',
      d: smooth([[214, 34], [238, 44], [228, 90], [200, 160], [172, 232], [158, 234], [162, 190], [180, 130], [198, 76]]),
      tone: 1,
      dot: [176, 212],
      label: { x: 86, y: 232, anchor: 'end' },
    },
    {
      id: 'gracilis',
      d: smooth([[240, 46], [256, 54], [252, 120], [242, 200], [228, 280], [212, 350], [202, 392], [190, 392], [196, 350], [208, 280], [222, 200], [232, 120]]),
      tone: 2,
      dot: [238, 176],
      label: { x: 266, y: 168, anchor: 'start' },
    },
    {
      id: 'adductor-brevis',
      d: smooth([[196, 34], [228, 44], [214, 100], [184, 168], [166, 174], [168, 130], [180, 80]]),
      tone: 4,
      deep: true,
      dot: [168, 156],
      label: { x: 86, y: 140, anchor: 'end' },
    },
  ],
  landmarks: [
    { text: { en: 'Pubic bone', zh: '恥骨' }, x: 250, y: 2, anchor: 'middle' },
    { text: { en: 'Midline', zh: '中線' }, x: 304, y: 108, anchor: 'start' },
    { text: { en: 'Front of thigh', zh: '大腿前面' }, x: 86, y: 304, anchor: 'end', to: [128, 296] },
    { text: { en: 'Inner knee', zh: '膝頭內側' }, x: 240, y: 404, anchor: 'start', to: [206, 384] },
    { text: { en: 'Kneecap', zh: '膝蓋骨' }, x: 152, y: 454, anchor: 'middle', to: [152, 412] },
  ],
  innerSide: 'right',
  arrowY: -78,
  inset: { x: 16, y: 324, view: 'front', hl: 'inner', caption: { en: 'Right leg, inner side', zh: '右腳，內側' } },
};

// ---------- Outer thigh / other: front of the right thigh ----------
//
// Same front view as the quadriceps picker (viewer's left = outer side), with the quadriceps
// drawn faintly in grey so the thigh is easy to read.
//  - TFL: a short muscle at the front-outer hip, from the front point of the hip bone down into
//    the top of the IT band.
//  - IT band: fascia, not muscle (drawn pale): down the outer edge of the thigh to the outer top
//    of the shin.
//  - Sartorius: a long strap from the front point of the hip bone (ASIS, outer top), running
//    diagonally across the front of the thigh to the inner knee.
// The pelvis is a plain outline: the right half, from the crest round to the front point of the
// hip bone and along to the pubic bone at the midline.

const LAT_PELVIS = 'M300 -30 C240 -60 130 -64 68 -46 C48 -38 60 -20 100 -10 C116 -4 124 8 128 24 C170 46 230 52 268 58 L300 58';

const LATERAL_THIGH: MuscleMap = {
  group: 'lateral-thigh',
  pick: { en: 'Tap a muscle or the IT band', zh: '撳一條肌肉或者髂脛束' },
  note: {
    en: 'Schematic view of the front of the right thigh, simplified and not to scale. The quadriceps are drawn faintly in grey for context. The IT band is fascia, not muscle, and is drawn pale. The sartorius runs from the front point of the hip bone diagonally across the front of the thigh to the inner knee. Muscle borders are approximate.',
    zh: '右大腿前面嘅示意圖，已簡化，比例僅供參考。股四頭肌用淺灰色畫出，方便定位。髂脛束係筋膜，唔係肌肉，用淺色畫出。縫匠肌由盆骨前面突出嘅骨斜過大腿前面，去到膝頭內側。肌肉界線只係大概位置。',
  },
  viewBox: [-60, -96, 420, 580],
  aria: {
    en: 'Front of the right thigh: tensor fasciae latae, iliotibial band and sartorius, with the quadriceps in grey',
    zh: '右大腿前面：闊筋膜張肌、髂脛束同縫匠肌，股四頭肌用灰色畫出',
  },
  under: `
    <path class="map-context map-context-far" d="${QUAD_OTHER_THIGH}"/>
    <path class="map-context" d="${SHIN}"/>
    <path class="ham-thigh" d="${FRONT_THIGH}"/>
    ${QUADRICEPS.muscles
      .filter((m) => !m.deep)
      .map((m) => `<path class="map-region map-faint" d="${m.d}"/>`)
      .join('')}
    <path class="map-pelvis" d="${LAT_PELVIS}"/>
    <line class="map-midline" x1="300" y1="-50" x2="300" y2="74"/>`,
  over: `
    ${asis(100, -10)}
    ${kneecap(166)}`,
  muscles: [
    {
      id: 'it-band',
      d: smooth([[90, 40], [104, 40], [104, 120], [110, 200], [118, 280], [126, 350], [134, 404], [120, 408], [110, 350], [100, 280], [94, 200], [90, 120]]),
      tone: 'fascia',
      dot: [104, 236],
      label: { x: 70, y: 240, anchor: 'end' },
    },
    {
      id: 'tfl',
      d: smooth([[88, -6], [112, -4], [118, 20], [110, 60], [100, 84], [90, 80], [84, 40]]),
      tone: 5,
      dot: [100, 44],
      label: { x: 70, y: 40, anchor: 'end' },
    },
    {
      id: 'sartorius',
      d: smooth([[96, -12], [110, -10], [130, 40], [160, 120], [190, 200], [212, 280], [222, 340], [222, 392], [208, 394], [208, 344], [198, 286], [178, 206], [148, 128], [118, 50]]),
      tone: 4,
      dot: [176, 170],
      label: { x: 250, y: 160, anchor: 'start' },
    },
  ],
  landmarks: [
    { text: { en: 'Hip bone, front point', zh: '盆骨前面突出嘅骨' }, x: 74, y: 0, anchor: 'end', to: [92, -8] },
    { text: { en: 'Midline', zh: '中線' }, x: 304, y: 86, anchor: 'start' },
    { text: { en: 'Quadriceps', zh: '股四頭肌' }, x: 250, y: 270, anchor: 'start', to: [172, 262] },
    { text: { en: 'Kneecap', zh: '膝蓋骨' }, x: 250, y: 384, anchor: 'start', to: [186, 384] },
    { text: { en: 'Inner knee', zh: '膝頭內側' }, x: 250, y: 430, anchor: 'start', to: [218, 400] },
    { text: { en: 'Outer top of shin', zh: '小腿骨上端外側' }, x: 100, y: 476, anchor: 'middle', to: [124, 412] },
  ],
  innerSide: 'right',
  arrowY: -78,
  inset: { x: -4, y: 324, view: 'front', hl: 'outer', caption: { en: 'Right leg, front view', zh: '右腳，由前面睇' } },
};

// ---------- Back groups: the whole torso from behind ----------
//
// Seen from behind, so the viewer's left is the person's LEFT. Back muscles come in pairs: each
// is drawn on both sides as one shape (one tap picks, and highlights, both). The midline (spine)
// is x = 160; the left half is drawn and mirrored. Rough spine levels used for the shapes:
// base of the neck (C7) y ≈ -50, top of the shoulder blades y ≈ -14, their lower tips y ≈ 110,
// last rib y ≈ 226, top of the pelvis y ≈ 285, sacrum y ≈ 300-360, buttocks y ≈ 320-440.

const BACK_MID = 160;
const mirror = (pts: P[]): P[] => pts.map(([x, y]): P => [2 * BACK_MID - x, y]).reverse();
/** One closed shape on the left of the spine and its mirror image on the right, as one path. */
const pair = (pts: P[]): string => `${smooth(pts)} ${smooth(mirror(pts))}`;
/** An open line on the left and its mirror image on the right. */
const pairLine = (d: (sx: (x: number) => number) => string): string => `${d((x) => x)} ${d((x) => 2 * BACK_MID - x)}`;

const TORSO_LEFT: P[] = [
  [140, -54], [110, -42], [74, -31], [48, -21], [32, -2], [32, 30], [44, 60], [54, 110],
  [64, 170], [74, 226], [72, 262], [70, 296], [70, 312], [110, 330],
];
const TORSO = smooth([...TORSO_LEFT, ...mirror(TORSO_LEFT)]);
const NECK = smooth([[134, -124], [186, -124], [190, -44], [130, -44]]);
/** Upper trapezius (a neck muscle here): the grey slope from the neck to the shoulder. */
const UPPER_TRAP = pair([[160, -124], [160, -46], [118, -36], [80, -26], [54, -17], [50, -21], [76, -31], [110, -42], [132, -58], [140, -124]]);
/** Tops of the upper arms, hanging down past the shoulders, cut off below the armpit. */
const ARMS = pair([[50, -22], [28, -14], [14, 10], [10, 60], [14, 100], [38, 100], [44, 60], [40, 20]]);
const BUTTOCKS = pair([[158, 312], [158, 432], [124, 446], [88, 432], [64, 398], [60, 350], [64, 316], [108, 302]]);
const MIDDLE_TRAP: P[] = [[160, -46], [160, 40], [132, 28], [104, 12], [74, 2], [50, -6], [52, -17], [80, -26], [118, -36]];
const LOWER_TRAP: P[] = [[160, 36], [160, 208], [152, 198], [138, 150], [122, 90], [110, 38], [102, 10], [132, 24]];
const LATS: P[] = [
  [160, 108], [160, 200], [140, 224], [112, 252], [92, 278], [74, 282], [68, 250], [62, 190],
  [52, 120], [44, 72], [40, 46], [54, 38], [78, 62], [108, 86], [136, 100],
];
const ERECTOR: P[] = [[154, -54], [146, -48], [138, 0], [130, 80], [122, 160], [116, 220], [114, 270], [120, 310], [136, 336], [154, 340]];

/** Shoulder blades: outline (inner edge, lower tip, outer edge, top) and the bony ridge across it. */
const SCAPULA: P[] = [[118, -10], [117, 40], [110, 104], [98, 88], [78, 52], [62, 18], [56, 0], [86, -6]];
const SCAPULAE = `${pair(SCAPULA)} ${pairLine((sx) => `M${sx(114)} 6 Q${sx(80)} -2 ${sx(52)} -10`)}`;
/** Lower ribs, curving out and down from beside the spine; the last one is short. */
const RIBS = pairLine((sx) =>
  [120, 146, 172, 198]
    .map((y, i) => (i < 3 ? `M${sx(140)} ${y} Q${sx(96)} ${y + 4} ${sx(62)} ${y + 40}` : `M${sx(140)} ${y} Q${sx(112)} ${y + 6} ${sx(92)} ${y + 28}`))
    .join(' '),
);
/** Top of the pelvis (iliac crest) on each side, and the sacrum between them. */
const PELVIS = `${pairLine((sx) => `M${sx(138)} 304 Q${sx(110)} 268 ${sx(70)} 304`)} M138 304 Q160 300 182 304 L160 362 Z`;
/** The spine: a dashed midline and the bumps of the vertebrae. */
const SPINE = `<line class="map-midline" x1="${BACK_MID}" y1="-124" x2="${BACK_MID}" y2="300"/>${Array.from(
  { length: 17 },
  (_, i) => `<circle class="map-bone" cx="${BACK_MID}" cy="${-48 + i * 20.5}" r="3.2"/>`,
).join('')}`;

interface BackParts {
  /** Extra grey context under the muscles (after the torso). */
  under?: string;
  /** Extra context over the muscles (before the outlines). */
  over?: string;
  /** Draw the ribs over the muscles (they're hidden under the lats otherwise). */
  ribsOver?: boolean;
}
const ribs = `<path class="map-rib" d="${RIBS}"/>`;
const backUnder = (p: BackParts): string => `
    <path class="map-context" d="${NECK}"/>
    <path class="map-context" d="${ARMS}"/>
    <path class="ham-thigh" d="${TORSO}"/>
    <path class="map-context" d="${BUTTOCKS}"/>
    <path class="map-crease" d="M160 330 L160 438"/>
    <path class="map-region" d="${UPPER_TRAP}"/>
    ${p.ribsOver ? '' : ribs}
    ${SPINE}
    ${p.under ?? ''}`;
const backOver = (p: BackParts): string => `
    ${p.over ?? ''}
    ${p.ribsOver ? ribs : ''}
    <path class="map-pelvis" d="${SCAPULAE}"/>
    <path class="map-pelvis" d="${PELVIS}"/>`;

type LandmarkKey = 'neck' | 'blade' | 'spine' | 'ribs' | 'pelvis' | 'buttocks' | 'armpit';
const BACK_LANDMARK_TEXT: Record<LandmarkKey, Localized> = {
  neck: { en: 'Neck', zh: '頸' },
  blade: { en: 'Shoulder blade', zh: '肩胛骨' },
  spine: { en: 'Spine', zh: '脊骨' },
  ribs: { en: 'Ribs', zh: '肋骨' },
  pelvis: { en: 'Top of pelvis', zh: '盆骨頂' },
  buttocks: { en: 'Buttocks', zh: '臀部' },
  armpit: { en: 'Armpit', zh: '腋下' },
};
const lm = (k: LandmarkKey, x: number, y: number, anchor: Landmark['anchor'], to?: P): Landmark => ({ text: BACK_LANDMARK_TEXT[k], x, y, anchor, to });
/** The landmarks every back view shows, in places that stay clear of the labels. */
const BACK_LANDMARKS: Landmark[] = [
  lm('neck', 206, -84, 'start', [188, -84]),
  lm('blade', 300, 66, 'start', [258, 40]),
  lm('ribs', 300, 216, 'start', [252, 214]),
  lm('pelvis', 300, 296, 'start', [250, 290]),
  lm('buttocks', 220, 470, 'middle', [220, 436]),
];
const spineLm = (y: number): Landmark => lm('spine', 108, y, 'end', [158, y - 4]);

const BACK_VIEWBOX: [number, number, number, number] = [-90, -114, 500, 604];
const backInset = (hl: InsetHighlight, caption: Localized): MuscleMap['inset'] => ({ x: -38, y: 318, view: 'back', hl, caption });

// ---------- Upper back ----------
//  - Middle trapezius: a band from the spine (base of the neck to mid upper back) out to the top
//    of the shoulder.
//  - Lower trapezius: a triangle from the spine (mid to lower upper back) up to the inner end of
//    the shoulder-blade ridge.
//  - Rhomboids: deep under the trapezius, from the spine down and out to the inner edge of the
//    shoulder blade. Dashed.

const UPPER_BACK: MuscleMap = {
  group: 'upper-back',
  pick: { en: 'Tap an upper back muscle', zh: '撳一條上背肌肉' },
  note: {
    en: 'Schematic view of the back, simplified and not to scale. Each muscle is drawn on both sides of the spine; tapping either side picks it. The rhomboids lie deep under the trapezius and are shown as a dashed outline: pick them from the names below the drawing. The upper trapezius (grey) belongs with the neck. Muscle borders are approximate.',
    zh: '背部示意圖，已簡化，比例僅供參考。每條肌肉喺脊骨兩邊都有畫，撳邊一邊都得。菱形肌喺斜方肌下面，位置較深，用虛線畫出：喺圖下面嘅名度揀。上斜方肌（灰色）屬於頸部。肌肉界線只係大概位置。',
  },
  viewBox: BACK_VIEWBOX,
  aria: {
    en: 'The back from behind, both sides: middle and lower trapezius, with the rhomboids deep underneath, between the neck and the shoulder blades',
    zh: '由後面睇背部，左右兩邊：中斜方肌同下斜方肌，下面深層有菱形肌，位置喺頸同肩胛骨之間',
  },
  under: backUnder({}),
  over: backOver({}),
  muscles: [
    { id: 'lower-trapezius', d: pair(LOWER_TRAP), tone: 2, dot: [184, 150], label: { x: 300, y: 140, anchor: 'start', wrap: true } },
    { id: 'middle-trapezius', d: pair(MIDDLE_TRAP), tone: 1, dot: [82, -12], label: { x: 20, y: -58, anchor: 'end', wrap: true } },
    {
      id: 'rhomboids',
      d: pair([[160, -40], [160, 66], [150, 80], [116, 106], [110, 96], [112, 40], [116, -10], [132, -26]]),
      tone: 3,
      deep: true,
      dot: [128, 50],
      label: { x: 20, y: 60, anchor: 'end', wrap: true },
    },
  ],
  landmarks: [...BACK_LANDMARKS, spineLm(250)],
  innerSide: 'left',
  arrows: 'left-right',
  arrowY: -94,
  inset: backInset('upper-back', { en: 'Upper back, back view', zh: '上背，由後面睇' }),
};

// ---------- Lats ----------
//  - Latissimus dorsi: a broad fan from the mid and lower spine and the top of the pelvis (through
//    the thoracolumbar fascia) up and out to the armpit. Its top edge runs over the lower tip of
//    the shoulder blade, and the lower trapezius overlaps its top inner corner (drawn faintly).

const LATS_MAP: MuscleMap = {
  group: 'lats',
  pick: { en: 'Tap the lats', zh: '撳闊背肌' },
  note: {
    en: 'Schematic view of the back, simplified and not to scale. The latissimus dorsi is drawn on both sides; tapping either side picks it. The trapezius is drawn faintly where it overlaps the top of the lats. Muscle borders are approximate.',
    zh: '背部示意圖，已簡化，比例僅供參考。背闊肌喺兩邊都有畫，撳邊一邊都得。斜方肌蓋住背闊肌頂部嘅位置用淡色畫出。肌肉界線只係大概位置。',
  },
  viewBox: BACK_VIEWBOX,
  aria: {
    en: 'The back from behind, both sides: the latissimus dorsi, from the lower spine and the top of the pelvis up to the armpit',
    zh: '由後面睇背部，左右兩邊：背闊肌，由下背脊骨同盆骨頂去到腋下',
  },
  under: backUnder({ ribsOver: true }),
  over: backOver({ ribsOver: true, over: `<path class="map-region map-faint" d="${pair(MIDDLE_TRAP)} ${pair(LOWER_TRAP)}"/>` }),
  muscles: [{ id: 'latissimus-dorsi', d: pair(LATS), tone: 1, dot: [82, 180], label: { x: 20, y: 150, anchor: 'end', wrap: true } }],
  landmarks: [...BACK_LANDMARKS, spineLm(262), lm('armpit', 20, 30, 'end', [40, 46])],
  innerSide: 'left',
  arrows: 'left-right',
  arrowY: -94,
  inset: backInset('lats', { en: 'Lats, back view', zh: '闊背，由後面睇' }),
};

// ---------- Spinal muscles ----------
//  - Erector spinae: two long columns either side of the spine, from the back of the pelvis and
//    the sacrum up to the neck; thickest in the low back.
//  - Multifidus: deep, right against the spine under the erector spinae; thickest low down. Dashed.
// The trapezius, lats and thoracolumbar fascia that cover them are left out.

const SPINAL: MuscleMap = {
  group: 'spinal',
  pick: { en: 'Tap a spinal muscle', zh: '撳一條脊柱肌肉' },
  note: {
    en: 'Schematic view of the back, simplified and not to scale. The trapezius, lats and thoracolumbar fascia that cover these muscles are left out. Each muscle is drawn on both sides of the spine. The multifidus lies deep, right against the spine, and is shown as a dashed outline: pick it from the names below the drawing. Muscle borders are approximate.',
    zh: '背部示意圖，已簡化，比例僅供參考。蓋住呢啲肌肉嘅斜方肌、背闊肌同胸腰筋膜冇畫出。每條肌肉喺脊骨兩邊都有畫。多裂肌貼住脊骨，位置較深，用虛線畫出：喺圖下面嘅名度揀。肌肉界線只係大概位置。',
  },
  viewBox: BACK_VIEWBOX,
  aria: {
    en: 'The back from behind, both sides: the erector spinae beside the spine from the pelvis to the neck, with the multifidus deep against the spine',
    zh: '由後面睇背部，左右兩邊：豎脊肌喺脊骨兩旁由盆骨去到頸，多裂肌喺深層貼住脊骨',
  },
  under: backUnder({}),
  over: backOver({}),
  muscles: [
    { id: 'erector-spinae', d: pair(ERECTOR), tone: 1, dot: [128, 120], label: { x: 20, y: 110, anchor: 'end', wrap: true } },
    {
      id: 'multifidus',
      d: pair([[157, -30], [151, 40], [148, 140], [144, 220], [138, 280], [140, 320], [157, 340]]),
      tone: 2,
      deep: true,
      dot: [176, 250],
      label: { x: 300, y: 250, anchor: 'start' },
    },
  ],
  landmarks: BACK_LANDMARKS.filter((l) => l.text !== BACK_LANDMARK_TEXT.pelvis).concat([
    lm('pelvis', 300, 300, 'start', [250, 292]),
    lm('spine', 206, -46, 'start', [163, -46]),
  ]),
  innerSide: 'left',
  arrows: 'left-right',
  arrowY: -94,
  inset: backInset('spinal', { en: 'Spine, back view', zh: '脊柱，由後面睇' }),
};

// ---------- Lower back ----------
//  - Thoracolumbar fascia: a sheet of fascia, not muscle (drawn pale, like the IT band), a diamond
//    over the low back and sacrum. The lats (faint) blend into its upper outer edges.
//  - Quadratus lumborum: deep, between the lowest rib and the top of the pelvis, beside the spine
//    muscles and under the fascia. Dashed.

const LOWER_BACK: MuscleMap = {
  group: 'lower-back',
  pick: { en: 'Tap a muscle or the fascia', zh: '撳一條肌肉或者筋膜' },
  note: {
    en: 'Schematic view of the back, simplified and not to scale. The thoracolumbar fascia is fascia, not muscle, and is drawn pale. The lats are drawn faintly where they join it. The quadratus lumborum lies deep on both sides, between the lowest rib and the top of the pelvis, and is shown as a dashed outline: pick it from the names below the drawing. Borders are approximate.',
    zh: '背部示意圖，已簡化，比例僅供參考。胸腰筋膜係筋膜，唔係肌肉，用淺色畫出。背闊肌連住筋膜嘅位置用淡色畫出。腰方肌喺兩邊深層，喺最低嗰條肋骨同盆骨頂之間，用虛線畫出：喺圖下面嘅名度揀。界線只係大概位置。',
  },
  viewBox: BACK_VIEWBOX,
  aria: {
    en: 'The low back from behind: the thoracolumbar fascia over the low back, with the quadratus lumborum deep on both sides between the lowest rib and the pelvis',
    zh: '由後面睇下背：胸腰筋膜蓋住下背，兩邊深層有腰方肌，喺最低嗰條肋骨同盆骨之間',
  },
  under: backUnder({ under: `<path class="map-region map-faint" d="${pair(LATS)}"/>` }),
  over: backOver({}),
  muscles: [
    {
      id: 'thoracolumbar-fascia',
      d: smooth([[160, 160], [196, 204], [240, 254], [234, 280], [190, 328], [160, 362], [130, 328], [86, 280], [80, 254], [124, 204]]),
      tone: 'fascia',
      dot: [190, 300],
      label: { x: 300, y: 330, anchor: 'start', wrap: true },
    },
    {
      id: 'quadratus-lumborum',
      d: pair([[128, 222], [102, 226], [88, 240], [86, 270], [92, 290], [120, 290], [132, 268], [134, 240]]),
      tone: 1,
      deep: true,
      dot: [98, 256],
      label: { x: 20, y: 236, anchor: 'end', wrap: true },
    },
  ],
  landmarks: [
    ...BACK_LANDMARKS.filter((l) => l.text !== BACK_LANDMARK_TEXT.pelvis && l.text !== BACK_LANDMARK_TEXT.ribs),
    lm('ribs', 300, 190, 'start', [256, 206]),
    lm('pelvis', 300, 262, 'start', [252, 292]),
    lm('spine', 108, 130, 'end', [158, 126]),
  ],
  innerSide: 'left',
  arrows: 'left-right',
  arrowY: -94,
  inset: backInset('lower-back', { en: 'Lower back, back view', zh: '下背，由後面睇' }),
};

const MAPS: MuscleMap[] = [HAMSTRINGS, QUADRICEPS, ADDUCTORS, LATERAL_THIGH, UPPER_BACK, LATS_MAP, SPINAL, LOWER_BACK];

export const mapFor = (groupId: string): MuscleMap | undefined => MAPS.find((m) => m.group === groupId);

/** Every muscle that can be picked on one of the drawings. */
export const MAP_MUSCLE_IDS = MAPS.flatMap((m) => m.muscles.map((x) => x.id));
