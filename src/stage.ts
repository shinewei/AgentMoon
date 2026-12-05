import { type Character, type DesktopBridge, type Phase, type Pose } from './model';
import { loadCompanionFrame, drawCompanionFrame, sampleAlpha, frameMotionDuration, type Bounds, type CompanionFrame } from './companion-renderer';

const dissolveMs = 125;

export class Stage {
  private context: CanvasRenderingContext2D;
  private outfit?: string | null;
  private frame?: CompanionFrame;
  private outgoing?: { frame: CompanionFrame; elapsed: number; bounds: Bounds; opacity: number };
  private animationTimer?: number;
  private motion = matchMedia('(prefers-reduced-motion: reduce)');
  private started = 0;
  private character?: Character;
  private phase: Phase = 'idle';
  private petting = false;
  private petTimer?: number;
  private pointer?: { x: number; y: number };
  private generation = 0;
  private paintedGeneration = 0;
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
    this.motion.addEventListener('change', this.repaint, options);
    document.addEventListener('visibilitychange', this.repaint, options);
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
          this.pointer = undefined;
          if (!this.drag) this.setIgnore(true);
        },
        options,
      );
    }
  }

  select(character: Character, outfit?: string | null): void {
    clearTimeout(this.petTimer);
    this.petting = false;
    this.character = character;
    this.outfit = outfit;
    this.refresh();
  }

  state(phase: Phase): void {
    const changed = this.phase !== phase;
    this.phase = phase;
    this.canvas.dataset.phase = phase;
    if (changed && !this.petting) this.refresh();
  }

  pet(): void {
    if (!this.character) return;
    clearTimeout(this.petTimer);
    this.petting = true;
    this.refresh();
  }

  private refresh(): void {
    if (!this.character) return;
    const generation = ++this.generation;
    const pose: Pose = this.petting ? 'pet' : this.phase;
    const character = this.character;
    this.canvas.dataset.ready = 'false';
    void loadCompanionFrame(character, pose, this.outfit).then(
      (frame) => {
        if (generation !== this.generation) return;
        const now = performance.now();
        this.outgoing = this.frame && this.frame.sprite !== frame.sprite && !this.motion.matches
          ? { frame: this.frame, elapsed: now - this.started, bounds: this.bounds, opacity: 1 }
          : undefined;
        this.frame = frame;
        this.paintedGeneration = generation;
        this.started = now;
        this.canvas.dataset.character = character.id;
        this.canvas.setAttribute('aria-label', `${character.name} · ${character.nameEn}`);
        this.canvas.dataset.pose = pose;
        if (frame.outfit) this.canvas.dataset.outfit = frame.outfit;
        else delete this.canvas.dataset.outfit;
        this.repaint();
        if (pose === 'pet') {
          this.petTimer = window.setTimeout(() => {
            this.petting = false;
            this.refresh();
          }, 1250);
        }
      },
      () => {
        if (generation !== this.generation) return;
        this.onError();
        if (pose === 'pet') {
          this.petting = false;
          this.refresh();
        }
      },
    );
  }

  private repaint = (): void => {
    clearTimeout(this.animationTimer);
    this.animationTimer = undefined;
    if (document.hidden) return;
    this.paint();
    if (this.frame && !this.motion.matches && performance.now() - this.started < frameMotionDuration(this.frame)) {
      this.animationTimer = window.setTimeout(this.repaint, 1000 / 24);
    }
  };

  private paint(): void {
    const frame = this.frame;
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!frame || !w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 3);
    const width = Math.round(w * dpr), height = Math.round(h * dpr);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.context.setTransform(width / w, 0, 0, height / h, 0, 0);
    this.context.clearRect(0, 0, w, h);
    const viewport = { x: 4, y: 4, width: Math.max(1, w - 8), height: Math.max(1, h - 8) };
    const elapsed = performance.now() - this.started;
    const reduced = this.motion.matches;
    if (reduced || elapsed >= dissolveMs) this.outgoing = undefined;
    if (this.outgoing) {
      this.outgoing.opacity = 1 - elapsed / dissolveMs;
      this.context.globalAlpha = this.outgoing.opacity;
      this.outgoing.bounds = drawCompanionFrame(this.context, this.outgoing.frame, viewport, this.outgoing.elapsed, reduced);
      // Blend premultiplied colors without making overlapping opaque body parts translucent.
      this.context.globalCompositeOperation = 'lighter';
    }
    this.context.globalAlpha = 1 - (this.outgoing?.opacity ?? 0);
    this.bounds = drawCompanionFrame(this.context, frame, viewport, elapsed, reduced);
    this.context.globalAlpha = 1;
    this.context.globalCompositeOperation = 'source-over';
    if (!this.outgoing && this.generation === this.paintedGeneration && this.canvas.dataset.ready !== 'true') {
      this.canvas.dataset.ready = 'true';
    }
    if (this.pointer && !this.drag) this.setIgnore(!this.hit(this.pointer.x, this.pointer.y));
  }

  hit(clientX: number, clientY: number): boolean {
    if (!this.frame) return false;
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left, y = clientY - rect.top;
    const old = this.outgoing;
    const alpha = sampleAlpha(this.frame, this.bounds, x, y);
    const blended = old ? alpha * (1 - old.opacity) + sampleAlpha(old.frame, old.bounds, x, y) * old.opacity : alpha;
    return blended > 20;
  }

  private setIgnore(value: boolean): void {
    if (this.ignoring === value) return;
    this.ignoring = value;
    this.bridge?.setIgnoreMouse(value);
  }

  private passThrough = (e: MouseEvent): void => {
    this.pointer = { x: e.clientX, y: e.clientY };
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
    clearTimeout(this.animationTimer);
    clearTimeout(this.petTimer);
  }
}
