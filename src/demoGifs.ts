/**
 * Demo GIFs ("How to do it") hotlinked from JahelCuadrado/ExerciseGymGifsDB through jsDelivr.
 *
 * Hotlink only: that repo does not own the GIFs and grants no rights to copy them, so never
 * download one into this project. Pinned to a commit (the one tagged v1.1.0) so a GIF can't
 * change under us.
 *
 * Add a stretch only after checking that the GIF's pose matches the stretch's written steps.
 */
const BASE = 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@ad35baa323b540705683bec22a7fb6d581a794d9/';

const GIFS: Record<string, string> = {
  'back-thigh-strap-lying': 'hamstrings/reclining-big-toe-pose-with-rope.gif',
  'front-thigh-partner-prone': 'quads/assisted-prone-lying-quads-stretch.gif',
};

export const demoGifFor = (stretchId: string): string | undefined =>
  Object.hasOwn(GIFS, stretchId) ? BASE + GIFS[stretchId] : undefined;
