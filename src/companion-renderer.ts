import { assetUrl, hasWardrobe, isOutfit, type Character, type OutfitId, type Pose } from './model';

interface Sprite {
  image: HTMLImageElement;
  x: number;
  y: number;
  width: number;
  height: number;
  alpha: Uint8ClampedArray;
}

export interface CompanionFrame {
  sprite: Sprite;
  pose: Pose;
  outfit?: OutfitId;
  writingHand?: { x: number; y: number; surface?: WritingSurface };
}
export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Measure each sprite's transparent margins and retain its silhouette for pointer hit testing.
async function decodeSprite(path: string): Promise<Sprite> {
  const image = new Image();
  image.src = assetUrl(path);
  await image.decode();
  const source = document.createElement('canvas');
  source.width = image.naturalWidth;
  source.height = image.naturalHeight;
  const ctx = source.getContext('2d')!;
  ctx.drawImage(image, 0, 0);
  const { data, width, height } = ctx.getImageData(0, 0, source.width, source.height);
  const alpha = new Uint8ClampedArray(width * height);
  let left = width, right = -1, top = height, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x;
      alpha[index] = data[index * 4 + 3];
      if (alpha[index] < 8) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < left) throw new Error('角色图片为空');
  return { image, x: left, y: top, width: right - left + 1, height: bottom - top + 1, alpha };
}

// Limit decoded images and masks retained after cycling through the entire wardrobe.
const sprites = new Map<string, Promise<Sprite>>();
function loadSprite(path: string): Promise<Sprite> {
  let pending = sprites.get(path);
  if (pending) sprites.delete(path);
  else {
    pending = decodeSprite(path);
    pending.catch(() => {
      if (sprites.get(path) === pending) sprites.delete(path);
    });
  }
  sprites.set(path, pending);
  if (sprites.size > 6) sprites.delete(sprites.keys().next().value!);
  return pending;
}

export async function loadCompanionFrame(character: Character, pose: Pose, outfit?: string | null): Promise<CompanionFrame> {
  if (hasWardrobe(character.id) && isOutfit(outfit)) {
    try {
      const base = `characters/skins/${outfit}/${character.id}`;
      const sprite = await loadSprite(pose === 'idle' ? `${base}.webp` : `${base}/${pose}.webp`);
      // Grip centers in the two registered 512px working illustrations.
      const writingHand = outfit === '01' && pose === 'working'
        ? (character.id === 'wangshu' ? { x: 274, y: 272 } : { x: 258, y: 266 })
        : undefined;
      return { sprite, pose, outfit, writingHand };
    } catch {
      // A missing outfit should still show the requested character in its catalog pose.
    }
  }
  return { sprite: await loadSprite(character.poses[pose]), pose };
}

interface WritingSurface {
  ctx: CanvasRenderingContext2D;
  original: ImageData;
  patch: ImageData;
  weights: Float32Array;
}

// Short downstrokes advance across the page, followed by a pen lift and a rest.
// Times are milliseconds and offsets are in source pixels (about 0.41 desktop px).
const penStrokes = [
  [0, -5, -1], [150, 0, 5], [260, -1, -3], [420, 7, 4], [540, 4, -4],
  [730, 13, 2], [860, 12, 1], [1060, -7, -7], [1210, -7, -2],
  [1370, 1, 4], [1500, -1, -3], [1700, 8, 3], [1850, 8, 3],
  [2080, -5, -6], [2200, -5, -1], [2340, -5, -1],
];
const radiusX = 51, radiusY = 46;

function writeInBook(sprite: Sprite, hand: NonNullable<CompanionFrame['writingHand']>, elapsedMs: number): HTMLCanvasElement {
  const left = hand.x - radiusX, top = hand.y - radiusY;
  if (!hand.surface) {
    const canvas = document.createElement('canvas');
    canvas.width = sprite.image.naturalWidth;
    canvas.height = sprite.image.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(sprite.image, 0, 0);
    const original = ctx.getImageData(left, top, 2 * radiusX + 1, 2 * radiusY + 1);
    const patch = new ImageData(new Uint8ClampedArray(original.data), original.width, original.height);
    const weights = new Float32Array(original.width * original.height);
    for (let i = 0; i < weights.length; i++) {
      const x = (i % original.width - radiusX) / radiusX;
      const y = (Math.floor(i / original.width) - radiusY) / radiusY;
      // The ellipse is fully inside the opaque artwork. The displacement fades to
      // zero around the sleeve and page so the silhouette and hit mask stay fixed.
      weights[i] = Math.max(0, 1 - x * x - y * y) ** 2;
    }
    hand.surface = { ctx, original, patch, weights };
  }
  const { ctx, original, patch, weights } = hand.surface;
  const time = elapsedMs % penStrokes[penStrokes.length - 1][0];
  const next = penStrokes.findIndex(([at]) => at > time);
  const [t0, x0, y0] = penStrokes[next - 1], [t1, x1, y1] = penStrokes[next];
  const t = (time - t0) / (t1 - t0);
  const ease = t * t * (3 - 2 * t);
  const dx = x0 + (x1 - x0) * ease, dy = y0 + (y1 - y0) * ease;
  const { width, data } = original;
  // Inverse-map the pen and wrist together. Bilinear samples preserve the ink lines
  // at fractional offsets as the wrist turns between strokes.
  for (let i = 0; i < weights.length; i++) {
    if (!weights[i]) continue;
    const x = i % width - weights[i] * dx, y = Math.floor(i / width) - weights[i] * dy;
    const col = Math.floor(x), row = Math.floor(y), fx = x - col, fy = y - row;
    const a = 4 * (row * width + col), b = a + 4 * width;
    for (let c = 0; c < 3; c++) {
      const upper = data[a + c] + (data[a + 4 + c] - data[a + c]) * fx;
      const lower = data[b + c] + (data[b + 4 + c] - data[b + c]) * fx;
      patch.data[4 * i + c] = upper + (lower - upper) * fy;
    }
  }
  ctx.putImageData(patch, left, top);
  return ctx.canvas;
}

const motionDuration: Record<Pose, number> = {
  idle: Infinity, working: 760, waiting: 640, completed: 620, failed: 680, pet: 900,
};

export function frameMotionDuration(frame: CompanionFrame): number {
  return frame.writingHand ? Infinity : motionDuration[frame.pose];
}

function moveBody(box: Bounds, pose: Pose, elapsedMs: number): void {
  const progress = elapsedMs / motionDuration[pose];
  if (progress >= 1) return;
  const pulse = Math.sin(Math.PI * progress) ** 2;
  const doublePulse = Math.sin(2 * Math.PI * progress) ** 2;
  let stretch = 0;
  switch (pose) {
    case 'idle': stretch = 0.005 * Math.sin(Math.PI * elapsedMs / 3800) ** 2; break;
    case 'working': stretch = -0.017 * doublePulse; break;
    case 'waiting': box.x += box.height * 0.012 * pulse; break;
    case 'completed': box.y -= box.height * 0.027 * pulse; break;
    case 'failed': stretch = -0.032 * pulse; break;
    case 'pet':
      box.x += box.height * 0.013 * Math.sin(4 * Math.PI * progress) * pulse;
      stretch = 0.009 * doublePulse;
      break;
  }
  const growth = box.height * stretch;
  box.y -= growth;
  box.height += growth;
}

export function drawCompanionFrame(
  ctx: CanvasRenderingContext2D, frame: CompanionFrame, viewport: Bounds, elapsedMs: number, reducedMotion: boolean,
): Bounds {
  const { sprite, outfit, pose } = frame;
  // Wardrobe art shares a registration canvas. Keep feet, torso and head at their authored
  // positions even when a crouch shortens the silhouette or a raised hand widens it.
  const sourceHeight = outfit ? sprite.image.naturalHeight : sprite.height;
  const center = outfit ? sprite.image.naturalWidth / 2 : sprite.x + sprite.width / 2;
  const extent = Math.max(center - sprite.x, sprite.x + sprite.width - center);
  const scale = Math.min(viewport.height / sourceHeight, viewport.width / (2 * extent));
  const bottom = outfit ? sprite.image.naturalHeight : sprite.y + sprite.height;
  const bounds = {
    x: viewport.x + viewport.width / 2 + (sprite.x - center) * scale,
    y: viewport.y + viewport.height - (bottom - sprite.y) * scale,
    width: sprite.width * scale,
    height: sprite.height * scale,
  };
  let image: CanvasImageSource = sprite.image;
  if (!reducedMotion) {
    if (frame.writingHand) image = writeInBook(sprite, frame.writingHand, elapsedMs);
    else moveBody(bounds, pose, elapsedMs);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, sprite.x, sprite.y, sprite.width, sprite.height, bounds.x, bounds.y, bounds.width, bounds.height);
  return bounds;
}

export function sampleAlpha(frame: CompanionFrame, bounds: Bounds, x: number, y: number): number {
  const u = (x - bounds.x) / bounds.width, v = (y - bounds.y) / bounds.height;
  if (!(u >= 0 && u < 1 && v >= 0 && v < 1)) return 0;
  const s = frame.sprite;
  const column = s.x + Math.floor(u * s.width), row = s.y + Math.floor(v * s.height);
  return s.alpha[row * s.image.naturalWidth + column];
}
