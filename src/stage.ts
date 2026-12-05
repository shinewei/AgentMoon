import { assetUrl, clamp, type Character, type DesktopBridge, type Phase } from './model';
import { createRoom } from './room';

export interface StageSettings {
  compact: boolean;
  bridge?: DesktopBridge;
  onPosition: (value: number, depth: number) => void;
  onPet: () => void;
  onDrag: () => void;
}
export class Stage {
  private ctx: CanvasRenderingContext2D;
  private room: HTMLCanvasElement | null;
  private images = new Map<string, HTMLImageElement>();
  private character?: Character;
  private phase: Phase = 'idle';
  private visible = true;
  private position = 0.51;
  private depth = 0.84;
  private walk = false;
  private hoverTimer?: number;
  private moving = 0;
  private petTime = -Infinity;
  private drag?: { id: number; x: number; y: number; lastX: number; lastY: number; moved: boolean };
  private hit = { x: 0, y: 0, w: 0, h: 0 };
  private lastFrame = -Infinity;
  private frameId = 0;
  private ignore?: boolean;
  private reduced = matchMedia('(prefers-reduced-motion: reduce)');
  private observer: ResizeObserver;
  constructor(
    private canvas: HTMLCanvasElement,
    private options: StageSettings,
  ) {
    this.ctx = canvas.getContext('2d', { willReadFrequently: options.compact })!;
    this.room = options.compact ? null : createRoom();
    this.observer = new ResizeObserver(() => this.paint(performance.now()));
    this.observer.observe(canvas);
    this.frameId = requestAnimationFrame(this.animate);
    canvas.addEventListener('pointerdown', this.down);
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerup', this.up);
    canvas.addEventListener('pointercancel', this.cancel);
    canvas.addEventListener('lostpointercapture', this.cancel);
    canvas.addEventListener('pointerleave', () => {
      if (!this.drag) canvas.style.cursor = 'default';
    });
    if (options.compact && options.bridge) {
      this.setIgnore(true);
      // Electron forwards mousemove into ignored windows on supported platforms.
      window.addEventListener('mousemove', this.updatePassThrough, true);
      window.addEventListener('blur', () => {
        if (!this.drag) this.setIgnore(true);
      });
    }
  }
  dispose(): void {
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.hoverTimer);
    this.observer.disconnect();
    window.removeEventListener('mousemove', this.updatePassThrough, true);
  }
  select(character: Character): void {
    this.character = character;
    for (const url of Object.values(character.poses)) {
      if (this.images.has(url)) continue;
      const image = new Image();
      image.src = assetUrl(url);
      this.images.set(url, image);
    }
    this.paint(performance.now());
  }
  setPreferences(position: number, depth: number, walk: boolean): void {
    this.position = clamp(position, 0, 1);
    this.depth = clamp(depth, 0.77, 0.94);
    this.walk = walk;
    this.paint(performance.now());
  }
  state(phase: Phase): void {
    this.phase = phase;
    this.paint(performance.now());
  }
  show(visible: boolean): void {
    this.visible = visible;
    this.paint(performance.now());
  }
  pet(): void {
    if (this.visible) {
      this.petTime = performance.now();
      this.paint(this.petTime);
    }
  }
  nudge(dx: number, dy: number): void {
    if (!this.visible) return;
    if (this.options.compact && this.options.bridge) this.options.bridge.movePet(dx * 12, dy * 12);
    else
      this.options.onPosition(
        clamp(this.position + dx * 0.045, 0, 1),
        clamp(this.depth + dy * 0.025, 0.77, 0.94),
      );
  }
  private animate = (time: number): void => {
    if (
      time - this.lastFrame >= (this.reduced.matches ? 125 : 42) &&
      this.canvas.clientWidth &&
      !document.hidden
    ) {
      this.paint(time);
      this.lastFrame = time;
    }
    this.frameId = requestAnimationFrame(this.animate);
  };
  private paint(time: number): void {
    const c = this.ctx,
      w = this.canvas.clientWidth,
      h = this.canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const pw = Math.round(w * dpr),
      ph = Math.round(h * dpr);
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
    c.setTransform(pw / w, 0, 0, ph / h, 0, 0);
    c.clearRect(0, 0, w, h);
    c.imageSmoothingEnabled = false;
    const t = this.reduced.matches ? 0 : time / 1000;
    if (this.room) {
      c.drawImage(this.room, 0, 0, w, h);
      c.save();
      c.scale(w / 480, h / 240);
      for (const [x, y] of [
        [143, 45],
        [226, 19],
        [327, 59],
        [76, 72],
      ]) {
        c.globalAlpha = 0.3 + (Math.sin(t * 1.2 + x) + 1) * 0.3;
        c.fillStyle = '#e8d7c8';
        c.fillRect(x - 1, y, 3, 1);
        c.fillRect(x, y - 1, 1, 3);
      }
      for (let i = 0; i < 3; i++) {
        const progress = (t * 0.2 + i / 3) % 1;
        c.globalAlpha = 0.28 * Math.sin(progress * Math.PI);
        c.fillStyle = '#fff0da';
        c.fillRect(
          Math.round(348 + Math.sin(progress * 8 + i) * 2),
          173 - Math.round(progress * 13),
          2,
          3,
        );
      }
      c.restore();
    }
    if (!this.visible || !this.character) return;
    const petAge = time - this.petTime;
    const pet = petAge >= 0 && petAge < 1600;
    const pose = pet ? 'pet' : this.phase;
    let image = this.images.get(this.character.poses[pose]);
    if (!image?.naturalWidth || !image.complete) image = this.images.get(this.character.poses.idle);
    if (!image?.naturalWidth || !image.complete) return;
    const compact = this.options.compact;
    const maxHeight = compact ? h * 0.76 : h * 0.64;
    const maxWidth = compact ? w * 0.76 : w * 0.37;
    const scale = Math.min(maxWidth / image.naturalWidth, maxHeight / image.naturalHeight);
    const iw = image.naturalWidth * scale,
      ih = image.naturalHeight * scale;
    const margin = compact ? w * 0.02 : w * 0.035;
    const minX = iw / 2 + margin,
      maxX = w - minX;
    const walking =
      this.walk && !this.drag && !pet && this.phase !== 'working' && this.phase !== 'waiting';
    if (!this.drag || this.drag.moved)
      this.moving = walking ? Math.sin(t * 0.48) * (compact ? 0.25 : 0.16) : 0;
    const anchor = compact ? 0.5 : this.position;
    const x = minX + clamp(anchor + this.moving, 0, 1) * (maxX - minX);
    const baseline = h * (compact ? 0.84 : this.depth);
    const bob = this.reduced.matches
      ? 0
      : walking
        ? Math.abs(Math.sin(t * 4)) * 2.8
        : Math.sin(t * 1.7) * 0.85;
    const jump =
      !this.reduced.matches && pet
        ? Math.abs(Math.sin(petAge / 125)) * Math.max(0, 1 - petAge / 800) * ih * 0.045
        : 0;
    const y = Math.round(baseline - ih - bob - jump);
    if (!compact) {
      c.fillStyle = '#2d21364f';
      c.beginPath();
      c.ellipse(x, baseline - 1, iw * 0.29, Math.max(2, ih * 0.027), 0, 0, Math.PI * 2);
      c.fill();
    }
    c.imageSmoothingEnabled = image.naturalHeight > ih * 1.4;
    c.drawImage(image, Math.round(x - iw / 2), y, iw, ih);
    this.hit = { x: x - iw / 2, y, w: iw, h: ih };
    if (pet) {
      c.save();
      c.fillStyle = '#ffc4bb';
      c.strokeStyle = '#664252';
      c.lineWidth = 1.5;
      const hx = x + iw * 0.25,
        hy = y + ih * 0.12 - (this.reduced.matches ? 0 : petAge * 0.012),
        size = Math.max(2, ih * 0.017);
      c.beginPath();
      c.moveTo(hx, hy + size * 2);
      c.bezierCurveTo(hx - size * 4, hy - size, hx - size, hy - size * 3, hx, hy - size);
      c.bezierCurveTo(hx + size, hy - size * 3, hx + size * 4, hy - size, hx, hy + size * 2);
      c.fill();
      c.stroke();
      c.restore();
    }
  }
  private isPet(clientX: number, clientY: number): boolean {
    if (!this.visible || !this.character) return false;
    const r = this.canvas.getBoundingClientRect(),
      x = clientX - r.left,
      y = clientY - r.top,
      h = this.hit;
    if (x < h.x || x >= h.x + h.w || y < h.y || y >= h.y + h.h) return false;
    if (!this.options.compact) return true;
    const px = Math.floor((x * this.canvas.width) / r.width),
      py = Math.floor((y * this.canvas.height) / r.height);
    return this.ctx.getImageData(px, py, 1, 1).data[3] > 20;
  }
  private setIgnore(value: boolean): void {
    if (value === this.ignore) return;
    this.ignore = value;
    this.options.bridge?.setIgnoreMouse(value);
  }
  private updatePassThrough = (e: MouseEvent): void => {
    const target = document.elementFromPoint(e.clientX, e.clientY);
    const inside = this.isPet(e.clientX, e.clientY) || Boolean(target?.closest('button'));
    if (inside || this.drag) {
      clearTimeout(this.hoverTimer);
      this.hoverTimer = undefined;
      document.body.classList.add('pet-hover');
    } else if (this.hoverTimer === undefined && document.body.classList.contains('pet-hover')) {
      // Leave enough time to cross the transparent gap from the pet to its controls.
      this.hoverTimer = window.setTimeout(() => {
        document.body.classList.remove('pet-hover');
        this.hoverTimer = undefined;
      }, 850);
    }
    this.setIgnore(!inside && !this.drag);
  };
  private down = (e: PointerEvent): void => {
    if (e.button !== 0 || !this.isPet(e.clientX, e.clientY)) return;
    e.preventDefault();
    this.canvas.focus({ preventScroll: true });
    this.canvas.setPointerCapture(e.pointerId);
    this.drag = {
      id: e.pointerId,
      x: e.screenX,
      y: e.screenY,
      lastX: e.screenX,
      lastY: e.screenY,
      moved: false,
    };
    this.canvas.style.cursor = 'grabbing';
  };
  private move = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) {
      this.canvas.style.cursor = this.isPet(e.clientX, e.clientY) ? 'grab' : 'default';
      return;
    }
    if (!d.moved && Math.hypot(e.screenX - d.x, e.screenY - d.y) < 4) return;
    if (!d.moved) {
      const walkedTo = clamp(this.position + this.moving, 0, 1);
      this.options.onDrag();
      if (!this.options.compact && walkedTo !== this.position)
        this.options.onPosition(walkedTo, this.depth);
    }
    d.moved = true;
    if (this.options.compact && this.options.bridge)
      this.options.bridge.movePet(e.screenX - d.lastX, e.screenY - d.lastY);
    else {
      const r = this.canvas.getBoundingClientRect(),
        pad = this.hit.w / 2 + r.width * 0.035;
      const x = (e.screenX - d.lastX) / Math.max(1, r.width - pad * 2);
      const y = (e.screenY - d.lastY) / Math.max(1, r.height);
      this.options.onPosition(clamp(this.position + x, 0, 1), clamp(this.depth + y, 0.77, 0.94));
    }
    d.lastX = e.screenX;
    d.lastY = e.screenY;
  };
  private up = (e: PointerEvent): void => {
    if (!this.drag || this.drag.id !== e.pointerId) return;
    const tap = !this.drag.moved;
    this.drag = undefined;
    if (this.canvas.hasPointerCapture(e.pointerId)) this.canvas.releasePointerCapture(e.pointerId);
    this.canvas.style.cursor = 'grab';
    if (tap) this.options.onPet();
    if (this.options.compact && this.options.bridge) this.updatePassThrough(e);
  };
  private cancel = (): void => {
    this.drag = undefined;
    this.canvas.style.cursor = 'default';
  };
}
