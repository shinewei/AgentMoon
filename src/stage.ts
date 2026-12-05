import { assetUrl, type Character, type DesktopBridge, type Phase, type Pose } from './model';

interface Sprite {
  image: HTMLImageElement;
  x: number;
  y: number;
  width: number;
  height: number;
  alpha: Uint8ClampedArray;
}

// Pose sheets have different transparent margins. Measure each installed pose once.
async function loadSprite(path: string): Promise<Sprite> {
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
  let left = width,
    right = -1,
    top = height,
    bottom = -1;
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

export class Stage {
  private context: CanvasRenderingContext2D;
  private sprites = new Map<string, Promise<Sprite>>();
  private character?: Character;
  private phase: Phase = 'idle';
  private petTimer?: number;
  private generation = 0;
  private sprite?: Sprite;
  private bounds = { x: 0, y: 0, width: 0, height: 0 };
  private drag?: { id: number; x: number; y: number; moved: boolean };
  private ignoring?: boolean;
  private observer: ResizeObserver;
  private listeners = new AbortController();

  constructor(
    private canvas: HTMLCanvasElement,
    private moveBy: (dx: number, dy: number) => void,
    private onError: () => void,
    private bridge?: DesktopBridge,
  ) {
    this.context = canvas.getContext('2d')!;
    this.observer = new ResizeObserver(() => this.paint());
    this.observer.observe(canvas);
    const options = { signal: this.listeners.signal };
    canvas.addEventListener('pointerdown', this.down, options);
    canvas.addEventListener('pointermove', this.move, options);
    canvas.addEventListener('pointerup', this.up, options);
    canvas.addEventListener('pointercancel', this.cancel, options);
    canvas.addEventListener('lostpointercapture', this.cancel, options);
    if (bridge) {
      this.setIgnore(true);
      window.addEventListener('mousemove', this.passThrough, { ...options, capture: true });
      window.addEventListener(
        'blur',
        () => {
          if (!this.drag) this.setIgnore(true);
        },
        options,
      );
    }
  }

  select(character: Character): void {
    clearTimeout(this.petTimer);
    this.petTimer = undefined;
    this.character = character;
    this.canvas.dataset.character = character.id;
    this.canvas.setAttribute('aria-label', `${character.name} · ${character.nameEn}`);
    this.refresh();
  }

  state(phase: Phase): void {
    this.phase = phase;
    this.canvas.dataset.phase = phase;
    this.refresh();
  }

  pet(): void {
    if (!this.character) return;
    clearTimeout(this.petTimer);
    this.petTimer = window.setTimeout(() => {
      this.petTimer = undefined;
      this.refresh();
    }, 1250);
    this.refresh();
  }

  private refresh(): void {
    if (!this.character) return;
    const generation = ++this.generation;
    const pose: Pose = this.petTimer === undefined ? this.phase : 'pet';
    const url = this.character.poses[pose];
    let entry = this.sprites.get(url);
    if (!entry) {
      entry = loadSprite(url);
      this.sprites.set(url, entry);
    }
    this.canvas.dataset.ready = 'false';
    entry.then(
      (sprite) => {
        if (generation !== this.generation) return;
        this.sprite = sprite;
        this.canvas.dataset.pose = pose;
        this.paint();
        this.canvas.dataset.ready = 'true';
      },
      () => {
        this.sprites.delete(url);
        if (generation === this.generation) this.onError();
      },
    );
  }

  private paint(): void {
    const sprite = this.sprite;
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight;
    if (!sprite || !w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 3);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.context.setTransform(this.canvas.width / w, 0, 0, this.canvas.height / h, 0, 0);
    const scale = Math.min(214 / sprite.height, (h - 8) / sprite.height, (w - 8) / sprite.width);
    const width = sprite.width * scale,
      height = sprite.height * scale;
    const x = (w - width) / 2,
      y = h - height - 4;
    this.context.imageSmoothingQuality = 'high';
    this.context.drawImage(
      sprite.image,
      sprite.x,
      sprite.y,
      sprite.width,
      sprite.height,
      x,
      y,
      width,
      height,
    );
    this.bounds = { x, y, width, height };
  }

  hit(clientX: number, clientY: number): boolean {
    if (!this.sprite) return false;
    const r = this.canvas.getBoundingClientRect(),
      b = this.bounds;
    const u = (clientX - r.left - b.x) / b.width,
      v = (clientY - r.top - b.y) / b.height;
    if (u < 0 || u >= 1 || v < 0 || v >= 1) return false;
    const s = this.sprite;
    const x = s.x + Math.floor(u * s.width),
      y = s.y + Math.floor(v * s.height);
    return s.alpha[y * s.image.naturalWidth + x] > 20;
  }

  private setIgnore(value: boolean): void {
    if (this.ignoring === value) return;
    this.ignoring = value;
    this.bridge?.setIgnoreMouse(value);
  }

  private passThrough = (e: MouseEvent): void => {
    this.setIgnore(!this.drag && !this.hit(e.clientX, e.clientY));
  };

  private down = (e: PointerEvent): void => {
    if (this.drag || e.button !== 0 || !this.hit(e.clientX, e.clientY)) return;
    e.preventDefault();
    this.canvas.focus({ preventScroll: true });
    this.canvas.setPointerCapture(e.pointerId);
    this.drag = { id: e.pointerId, x: e.screenX, y: e.screenY, moved: false };
    this.canvas.style.cursor = 'grabbing';
  };

  private move = (e: PointerEvent): void => {
    const drag = this.drag;
    if (!drag) {
      this.canvas.style.cursor = this.hit(e.clientX, e.clientY) ? 'grab' : 'default';
      return;
    }
    if (e.pointerId !== drag.id) return;
    const dx = e.screenX - drag.x,
      dy = e.screenY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    drag.x = e.screenX;
    drag.y = e.screenY;
    this.moveBy(dx, dy);
  };

  private up = (e: PointerEvent): void => {
    if (!this.drag || this.drag.id !== e.pointerId) return;
    const tapped = !this.drag.moved;
    this.cancel();
    if (this.canvas.hasPointerCapture(e.pointerId)) this.canvas.releasePointerCapture(e.pointerId);
    if (tapped) this.pet();
    if (this.bridge) this.passThrough(e);
  };

  private cancel = (): void => {
    this.drag = undefined;
    this.canvas.style.cursor = '';
  };

  dispose(): void {
    this.generation++;
    this.observer.disconnect();
    this.listeners.abort();
    clearTimeout(this.petTimer);
  }
}
