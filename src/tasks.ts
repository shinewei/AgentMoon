import type { Choice, DesktopBridge, TaskState } from './model';

export class Tasks {
  state: TaskState = { phase: 'idle', message: 'Ready when you are.' };
  private unsubscribe?: () => void;
  private timer?: number;
  private version = 0;
  private pending = false;
  constructor(
    private bridge: DesktopBridge | undefined,
    private changed: (state: TaskState) => void,
    private notice: (message: string) => void,
  ) {}
  async init(): Promise<void> {
    if (!this.bridge) {
      this.changed(this.state);
      return;
    }
    this.unsubscribe = this.bridge.onState((state) => this.update(state));
    const version = this.version;
    try {
      const snapshot = await this.bridge.getState();
      if (version === this.version) this.update(snapshot);
    } catch {
      this.notice('Could not read the desktop task.');
    }
  }
  private update(value: TaskState): void {
    if (
      !value ||
      !['idle', 'working', 'waiting', 'completed', 'failed'].includes(value.phase) ||
      typeof value.message !== 'string'
    )
      return;
    this.version++;
    this.state = value;
    this.changed(value);
  }
  private async request(action: () => Promise<unknown>): Promise<void> {
    if (this.pending) return;
    this.pending = true;
    try {
      await action();
    } catch (error) {
      // Another panel or a local agent may have acquired the task between the click and IPC.
      const message =
        error instanceof Error ? error.message : 'The desktop task could not be reached.';
      const version = this.version;
      try {
        const current = await this.bridge!.getState();
        if (version === this.version) this.update(current);
      } catch {
        this.update({ phase: 'failed', message });
      }
      this.notice(message);
    } finally {
      this.pending = false;
    }
  }
  start(): void {
    if (this.state.phase === 'working' || this.state.phase === 'waiting') return;
    if (this.bridge) {
      void this.request(() => this.bridge!.demoStart());
      return;
    }
    const taskId = `preview-${Date.now().toString(36)}`;
    this.update({
      phase: 'working',
      source: 'demo',
      taskId,
      message: 'Sorting two sample images into a PNG folder…',
    });
    this.timer = window.setTimeout(
      () =>
        this.update({
          phase: 'waiting',
          source: 'demo',
          taskId,
          message: 'moonrise.png already exists. How should I handle the incoming image?',
        }),
      1250,
    );
  }
  decide(choice: Choice, fail: boolean): void {
    if (this.state.phase !== 'waiting' || this.state.source !== 'demo') return;
    if (this.bridge) {
      void this.request(() => this.bridge!.demoDecide(choice));
      return;
    }
    const taskId = this.state.taskId;
    this.update({
      phase: 'working',
      taskId,
      source: 'demo',
      message:
        choice === 'rename'
          ? 'Finding an available name for moonrise.png…'
          : 'Keeping the duplicate in the inbox…',
    });
    this.timer = window.setTimeout(() => {
      if (fail) {
        this.update({
          phase: 'failed',
          source: 'demo',
          taskId,
          message: 'Simulated write error. The sample folder is read-only.',
        });
        return;
      }
      const artifacts = ['Organized/PNG/blue-hour.png'];
      if (choice === 'rename') artifacts.push('Organized/PNG/moonrise (2).png');
      this.update({
        phase: 'completed',
        source: 'demo',
        taskId,
        artifacts,
        message:
          choice === 'rename'
            ? 'Organized both images. Kept the duplicate as moonrise (2).png.'
            : 'Organized one image. Left moonrise.png in Inbox.',
      });
    }, 950);
  }
  dispose(): void {
    this.unsubscribe?.();
    clearTimeout(this.timer);
  }
}
