import outfitNames from '../electron/outfits.json';

export type OutfitId = keyof typeof outfitNames;
export type WardrobeCharacter = 'xingye' | 'wangshu';
export const outfitOptions = Object.entries(outfitNames)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([key, name]) => ({ key, name: `${key} · ${name}` }));
export const hasWardrobe = (id: string): id is WardrobeCharacter => id === 'xingye' || id === 'wangshu';
export const isOutfit = (id: unknown): id is OutfitId => typeof id === 'string' && Object.hasOwn(outfitNames, id);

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
  portrait?: string;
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
  openMenu(): void;
  onCharacter(fn: (id: string) => void): () => void;
  setCharacter(id: string, outfit?: OutfitId): void;
  onOutfit(fn: (choice: { character: WardrobeCharacter; outfit: OutfitId }) => void): () => void;
  onPet(fn: () => void): () => void;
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
  outfits: Record<WardrobeCharacter, OutfitId>;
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
    outfits: {
      xingye: isOutfit(saved.outfits?.xingye) ? saved.outfits.xingye : '01',
      wangshu: isOutfit(saved.outfits?.wangshu) ? saved.outfits.wangshu : '01',
    },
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
  idle: '休息中',
  working: '工作中',
  waiting: '等待确认',
  completed: '已完成',
  failed: '任务失败',
};
