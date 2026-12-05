import { assetUrl, hasWardrobe, isOutfit, type Character, type OutfitId, type Pose } from './model';
import { paintOutfitEffects } from './outfit-effects';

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
      const sprite = await loadSprite(`characters/skins/${outfit}/${character.id}.webp`);
      return { sprite, pose, outfit };
    } catch {
      // A missing outfit should still show the requested character in its catalog pose.
    }
  }
  return { sprite: await loadSprite(character.poses[pose]), pose };
}

const phaseMotion = {
  idle: { period: 4.2, lift: 0.005, sway: 0.002 },
  working: { period: 1.4, lift: 0.011, sway: 0.004 },
  waiting: { period: 4.8, lift: 0.002, sway: 0 },
  completed: { period: 2.4, lift: 0.021, sway: 0.003 },
  failed: { period: 4, lift: -0.008, sway: 0.006 },
  pet: { period: 0.55, lift: 0.027, sway: 0.006 },
} satisfies Record<Pose, { period: number; lift: number; sway: number }>;

/** Fit the original artwork to a bottom-centered viewport. Return its exact painted bounds. */
export function drawCompanionFrame(
  ctx: CanvasRenderingContext2D, frame: CompanionFrame, viewport: Bounds, elapsedMs: number, reducedMotion: boolean,
): Bounds {
  const { sprite, outfit, pose } = frame;
  const scale = Math.min(viewport.width / sprite.width, viewport.height / sprite.height);
  const width = sprite.width * scale;
  const height = sprite.height * scale;
  const motion = phaseMotion[pose];
  const angle = 2 * Math.PI * elapsedMs / (1000 * motion.period);
  const moving = !!outfit && !reducedMotion;
  const lift = moving ? (1 - Math.cos(angle)) / 2 * motion.lift * height : 0;
  const sway = moving ? Math.sin(angle) * motion.sway * height : 0;
  const bounds = {
    x: viewport.x + (viewport.width - width) / 2 + sway,
    y: viewport.y + viewport.height - height - lift,
    width, height,
  };
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sprite.image, sprite.x, sprite.y, sprite.width, sprite.height, bounds.x, bounds.y, width, height);
  if (outfit) paintOutfitEffects(ctx, outfit, pose, bounds, elapsedMs, reducedMotion);
  return bounds;
}

export function hitCompanion(frame: CompanionFrame, bounds: Bounds, x: number, y: number): boolean {
  const u = (x - bounds.x) / bounds.width, v = (y - bounds.y) / bounds.height;
  if (!(u >= 0 && u < 1 && v >= 0 && v < 1)) return false;
  const s = frame.sprite;
  const column = s.x + Math.floor(u * s.width), row = s.y + Math.floor(v * s.height);
  return s.alpha[row * s.image.naturalWidth + column] > 20;
}
