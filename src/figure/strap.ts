/** Stretching strap: a flat woven band, for the side view (strapLoop) and the feet view. */
import type { Pt } from './engine';
import { pt, type Prop, type PropCtx } from './scene';

const f1 = (n: number) => Math.round(n * 10) / 10;

/** A flat band along a line: dark edges, webbing, and a lighter woven line down the middle. */
export function strapBand(points: Pt[], w = 5): string {
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${f1(p.x)} ${f1(p.y)}`).join('');
  return (
    `<path class="strap-edge" style="stroke-width:${w + 1.2}" d="${d}"/>` +
    `<path class="strap-web" style="stroke-width:${w}" d="${d}"/>` +
    `<path class="strap-weave" d="${d}"/>`
  );
}

interface Loop {
  /** The limb the strap goes round: from one joint to another, and how far along (0–1). */
  from: string;
  to: string;
  at: number;
  /** Half the thickness of the limb there. */
  half: number;
}

/** Centre of the loop, unit vector along the limb, and unit vector across it pointing away from the hands. */
function loopAt(ctx: PropCtx, { from, to, at }: Loop) {
  const a = pt(ctx, from);
  const b = pt(ctx, to);
  const h = pt(ctx, '0.handR');
  const c = { x: a.x + (b.x - a.x) * at, y: a.y + (b.y - a.y) * at };
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  const away = -u.y * (h.x - c.x) + u.x * (h.y - c.y) > 0 ? -1 : 1;
  return { c, u, n: { x: -u.y * away, y: u.x * away }, h };
}

/** Near side of the strap: round the limb, across its near side, and back to the hands. Goes in `front`. */
export const strapNear =
  (loop: Loop): Prop =>
  (ctx) => {
    const { c, n, h } = loopAt(ctx, loop);
    const k = loop.half;
    return strapBand([{ x: c.x + n.x * (k + 1), y: c.y + n.y * (k + 1) }, { x: c.x - n.x * k, y: c.y - n.y * k }, h]);
  };

/** Far side of the strap, running back to the hands behind the limb. Goes in `back`. */
export const strapFar =
  (loop: Loop): Prop =>
  (ctx) => {
    const { c, u, n } = loopAt(ctx, loop);
    const k = loop.half + 1;
    const h = pt(ctx, '0.handL');
    return strapBand([{ x: c.x + u.x * 3 + n.x * k, y: c.y + u.y * 3 + n.y * k }, { x: c.x + u.x * 3 - n.x * k, y: c.y + u.y * 3 - n.y * k }, h]);
  };
