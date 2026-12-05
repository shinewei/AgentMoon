import { assetUrl, type OutfitId, type Pose } from './model';
import type { Bounds } from './companion-renderer';

let atlas: HTMLImageElement | undefined;
let loading: Promise<void> | undefined;
/** Optional illustrated accents. A simple four-point glint carries the motion while loading. */
export function loadOutfitEffects(): Promise<void> {
  if (!loading) {
    const image = new Image();
    image.src = assetUrl('characters/skins/effects.webp');
    loading = image.decode().then(() => { atlas = image; }, () => { loading = undefined; });
  }
  return loading;
}

const tau = 2 * Math.PI;
const cycleSeconds: Record<OutfitId, number> = {
  '01': 6, '02': 8, '03': 5, '04': 8, '05': 7, '06': 7, '07': 6, '08': 6, '09': 8, '10': 5,
};
const pace: Record<Pose, number> = { idle: 0.8, working: 1.7, waiting: 0.42, completed: 1.25, failed: 0.55, pet: 2 };

// Motion is in character-relative units. Keep icons off the face and clear of the feet.
function trajectory(outfit: OutfitId, p: number) {
  const angle = tau * p, wave = Math.sin(angle);
  switch (outfit) {
    case '01': return { x: 0.47 + 0.23 * p, y: 0.82 - 0.04 * wave, spin: 0.2 * wave }; // rolling tide
    case '02': return { x: 0.61 + 0.10 * wave, y: 0.75 - 0.28 * p, spin: 0.9 * p }; // unfurling bloom
    case '03': return { x: 0.60 + 0.15 * wave, y: 0.49 + 0.035 * Math.cos(2 * angle), spin: -0.28 * wave }; // pendulum
    case '04': return { x: 0.58 + 0.08 * wave, y: 0.23 + 0.54 * p, spin: angle / 3 }; // snowfall
    case '05': return { x: 0.53 + 0.14 * Math.sin(1.5 * angle), y: 0.35 + 0.42 * p, spin: 1.4 * wave }; // tumbling leaf
    case '06': return { x: 0.6 + 0.06 * wave, y: 0.86 - 0.55 * p, spin: 0 }; // buoyant pearl
    case '07': return { x: 0.42 + 0.28 * p, y: 0.64 - 0.18 * p - 0.045 * wave, spin: -0.2 + 0.23 * wave }; // gliding letter
    case '08': return { x: 0.54 + 0.09 * Math.cos(angle), y: 0.49 + 0.13 * wave, spin: 0.45 * wave }; // orbiting crystal
    case '09': return { x: 0.47 + 0.19 * p, y: 0.74 - 0.16 * p + 0.035 * wave, spin: 0.4 * wave }; // streaming silk
    case '10': return { x: 0.55 + 0.03 * wave, y: 0.53 + 0.02 * Math.cos(angle), spin: angle }; // turning gear
  }
}

// Marks remain legible without motion, against both dark and light desktops.
const stateMarks: Record<Exclude<Pose, 'idle'>, { color: string; symbol: Path2D }> = {
  working: { color: '#38788a', symbol: new Path2D('M-3 -3L0 0L-3 3M1 -3L4 0L1 3') },
  waiting: { color: '#95682e', symbol: new Path2D('M-2 -3V3M2 -3V3') },
  completed: { color: '#397561', symbol: new Path2D('M-3.8 0L-1 2.8L4 -3') },
  failed: { color: '#9d4f4c', symbol: new Path2D('M0 -3.8V0.5M0 3V3.3') },
  pet: { color: '#a8557a', symbol: new Path2D('M0 3.6C-7 -1.2 -3 -6.3 0 -2.8C3 -6.3 7 -1.2 0 3.6Z') },
};
const glint = new Path2D('M0 -1Q.14 -.13 1 0Q.14 .13 0 1Q-.14 .13 -1 0Q-.14 -.13 0 -1Z');

export function paintOutfitEffects(ctx: CanvasRenderingContext2D, outfit: OutfitId, pose: Pose, box: Bounds, elapsedMs: number, reduced: boolean): void {
  const cycle = reduced ? 0 : elapsedMs * pace[pose] / (cycleSeconds[outfit] * 1000);
  const count = !reduced && (pose === 'working' || pose === 'completed' || pose === 'pet') ? 2 : 1;
  const cell = Number(outfit) - 1;
  for (let i = 0; i < count; i++) {
    const p = (cycle + 0.31 + i * 0.5) % 1;
    const point = trajectory(outfit, p);
    const side = i === 0 ? -1 : 1;
    const size = Math.min(16, box.height * 0.073) * (i === 0 ? 1 : 0.74);
    ctx.save();
    ctx.translate(box.x + box.width * (0.5 + side * point.x), box.y + box.height * point.y);
    ctx.rotate(point.spin * side);
    ctx.globalAlpha *= Math.sin(Math.PI * p) ** 0.6 * (pose === 'idle' ? 0.76 : 0.94);
    if (atlas) {
      ctx.drawImage(atlas, cell % 5 * 64, Math.floor(cell / 5) * 64, 64, 64, -size / 2, -size / 2, size, size);
    } else {
      ctx.fillStyle = '#dbb774';
      ctx.scale(size * 0.34, size * 0.34);
      ctx.fill(glint);
    }
    ctx.restore();
  }
  if (pose === 'idle') return;
  const { color, symbol } = stateMarks[pose];
  ctx.save();
  ctx.translate(box.x + box.width * 1.02, box.y + box.height * 0.32);
  const scale = Math.min(1.2, box.height / 190);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.strokeStyle = '#fffae9';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, 0, 6.5, 0, tau);
  ctx.fill();
  ctx.stroke();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.5;
  ctx.stroke(symbol);
  ctx.restore();
}
