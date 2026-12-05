export type Phase = 'idle' | 'working' | 'waiting' | 'completed' | 'failed';
export type Pose = Phase | 'pet';
export type Choice = 'skip' | 'rename';
export interface Character {
  id: string;
  name: string;
  nameEn: string;
  category: string;
  description: string;
  author: string;
  license: string;
  poses: Record<Pose, string>;
}
export interface TaskState {
  phase: Phase;
  message: string;
  taskId?: string;
  source?: 'demo' | 'external';
  artifacts?: string[];
}
export interface DesktopBridge {
  demoStart(): Promise<unknown>;
  demoDecide(choice: Choice): Promise<unknown>;
  onState(fn: (state: TaskState) => void): () => void;
  getState(): Promise<TaskState>;
  openPanel(): void;
  hidePet(): void;
  showPet(): void;
  movePet(dx: number, dy: number): void;
  setIgnoreMouse(ignore: boolean): void;
}
declare global {
  interface Window {
    agentmoon?: DesktopBridge;
  }
}
export interface Preferences {
  character: string;
  position: number;
  depth: number;
  walk: boolean;
}
export const preferenceKey = 'agentmoon.companion.v1';
export const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));
export function loadPreferences(): Preferences {
  let saved: Partial<Preferences> = {};
  try {
    saved = JSON.parse(localStorage.getItem(preferenceKey) || '{}') || {};
  } catch {
    /* Use defaults if storage is unavailable. */
  }
  return {
    character: typeof saved.character === 'string' ? saved.character : '',
    position:
      typeof saved.position === 'number' && Number.isFinite(saved.position)
        ? clamp(saved.position, 0, 1)
        : 0.51,
    depth:
      typeof saved.depth === 'number' && Number.isFinite(saved.depth)
        ? clamp(saved.depth, 0.77, 0.94)
        : 0.84,
    walk: saved.walk === true,
  };
}
export function savePreferences(prefs: Preferences): void {
  try {
    localStorage.setItem(preferenceKey, JSON.stringify(prefs));
  } catch {
    /* Keep session preferences in memory. */
  }
}
const base = new URL(import.meta.env.BASE_URL, document.baseURI);
export const assetUrl = (path: string): string => new URL(path.replace(/^\/+/, ''), base).href;
export async function loadCharacters(): Promise<Character[]> {
  const response = await fetch(assetUrl('characters/index.json'));
  if (!response.ok) throw new Error('The companion library could not be opened.');
  const records: unknown = await response.json();
  if (!Array.isArray(records)) throw new Error('The companion library is unavailable.');
  const poses: Pose[] = ['idle', 'working', 'waiting', 'completed', 'failed', 'pet'];
  const characters = records.filter(
    (record): record is Character =>
      record &&
      ['id', 'name', 'nameEn', 'category'].every(
        (key) => typeof record[key] === 'string' && record[key].trim(),
      ) &&
      poses.every((key) => typeof record.poses?.[key] === 'string' && record.poses[key]),
  );
  if (!characters.length) throw new Error('No companions are installed yet.');
  return characters;
}
export const phaseLabels: Record<Phase, string> = {
  idle: 'At rest',
  working: 'Working',
  waiting: 'Needs you',
  completed: 'Complete',
  failed: 'Failed',
};
