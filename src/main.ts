import './styles.css';
import {
  clamp,
  hasWardrobe,
  isOutfit,
  outfitOptions,
  loadCharacters,
  loadPreferences,
  phaseLabels,
  preferenceKey,
  savePreferences,
  type Character,
  type Phase,
  type TaskState,
} from './model';
import { Stage } from './stage';

const bridge = window.agentmoon;
const root = document.querySelector<HTMLElement>('#app')!;
const surface = document.querySelector<HTMLElement>('#pet-surface')!;
const canvas = document.querySelector<HTMLCanvasElement>('#stage')!;
const status = document.querySelector<HTMLElement>('#pet-status')!;
let prefs = loadPreferences();
let catalog: Character[] = [];
let phase: Phase = 'idle';
let menu: HTMLElement | undefined;
let menuTrigger: HTMLElement = canvas;
let moved = false;

function moveBy(dx: number, dy: number): void {
  if (bridge) {
    bridge.movePet(dx, dy);
    return;
  }
  const rect = surface.getBoundingClientRect();
  const footer = document.querySelector<HTMLElement>('#preview-links')!;
  surface.style.left = `${clamp(rect.left + dx, 0, Math.max(0, innerWidth - rect.width))}px`;
  const maxTop = Math.max(0, footer.offsetTop - rect.height);
  surface.style.top = `${clamp(rect.top + dy, Math.min(22, maxTop), maxTop)}px`;
  surface.classList.add('positioned');
  moved = true;
}

function showLoadError(): void {
  status.textContent = '角色加载失败，请重新打开';
  status.hidden = false;
}

const stage = new Stage(canvas, moveBy, showLoadError, bridge);

function applySelection(): void {
  const character = catalog.find((c) => c.id === prefs.character) ?? catalog.find((c) => c.id === 'wangshu') ?? catalog[0];
  if (!character) return;
  prefs.character = character.id;
  const outfit = hasWardrobe(character.id) ? prefs.outfits[character.id] : undefined;
  stage.select(character, outfit);
  bridge?.setCharacter(character.id, outfit);
}

function setCharacter(id: string): void {
  if (!catalog.some((c) => c.id === id)) return;
  prefs.character = id;
  applySelection();
  savePreferences(prefs);
}

function setOutfit(character: string, outfit: string): void {
  if (!hasWardrobe(character) || !isOutfit(outfit)) return;
  prefs.outfits[character] = outfit;
  if (prefs.character === character) applySelection();
  savePreferences(prefs);
}

function setState(state: TaskState): void {
  if (!Object.hasOwn(phaseLabels, state?.phase)) return;
  phase = state.phase;
  stage.state(phase);
  status.dataset.phase = phase;
  status.hidden = phase !== 'working' && phase !== 'waiting';
  status.textContent = status.hidden ? '' : phaseLabels[phase];
  status.title = state.message;
}

function menuGroup(
  label: string,
  options: { key: string; name: string }[],
  kind: 'character' | 'outfit' | 'state',
  selected: string,
): HTMLElement {
  const group = document.createElement('div');
  group.dataset.group = kind;
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', label);
  const title = document.createElement('div');
  title.className = 'menu-label';
  title.textContent = label;
  group.append(title);
  for (const { key, name } of options) {
    const item = document.createElement('button');
    item.type = 'button';
    item.tabIndex = -1;
    item.setAttribute('role', 'menuitemradio');
    item.setAttribute('aria-checked', String(key === selected));
    item.dataset[kind] = key;
    item.dataset.testid = `${kind}-${key}`;
    item.textContent = name;
    item.addEventListener('click', () => {
      if (kind === 'character') setCharacter(key);
      else if (kind === 'outfit') setOutfit(prefs.character, key);
      else setState({ phase: key as Phase, message: name });
      closeMenu();
    });
    group.append(item);
  }
  return group;
}

function openMenu(x: number, y: number, trigger: HTMLElement = canvas): void {
  if (bridge) {
    bridge.openMenu();
    return;
  }
  if (!menu) return;
  menuTrigger = trigger;
  menu.replaceChildren(
    menuGroup(
      '角色',
      catalog.map((c) => ({ key: c.id, name: `${c.name} · ${c.nameEn}` })),
      'character',
      prefs.character,
    ),
    ...(hasWardrobe(prefs.character)
      ? [menuGroup('换装', outfitOptions, 'outfit', prefs.outfits[prefs.character])]
      : []),
    menuGroup(
      '模拟状态',
      Object.entries(phaseLabels).map(([key, name]) => ({ key, name })),
      'state',
      phase,
    ),
  );
  menu.hidden = false;
  menu.style.left = `${clamp(x, 4, Math.max(4, innerWidth - menu.offsetWidth - 4))}px`;
  menu.style.top = `${clamp(y, 4, Math.max(4, innerHeight - menu.offsetHeight - 4))}px`;
  canvas.setAttribute('aria-expanded', 'true');
  document.querySelector('#menu-hint')?.setAttribute('aria-expanded', 'true');
  menu.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
}

function closeMenu(restoreFocus = true): void {
  if (!menu || menu.hidden) return;
  menu.hidden = true;
  canvas.setAttribute('aria-expanded', 'false');
  document.querySelector('#menu-hint')?.setAttribute('aria-expanded', 'false');
  if (restoreFocus) menuTrigger.focus({ preventScroll: true });
}

function openFromPet(): void {
  const r = canvas.getBoundingClientRect();
  openMenu(r.left + r.width / 2, r.top + r.height / 2);
}

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (!e.clientX && !e.clientY) openFromPet();
  else if (stage.hit(e.clientX, e.clientY)) openMenu(e.clientX, e.clientY);
});
canvas.addEventListener('click', (e) => {
  if (e.detail === 0) stage.pet();
});
canvas.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
    e.preventDefault();
    if (!e.repeat) openFromPet();
  } else if (['Enter', ' ', 'p', 'P'].includes(e.key)) {
    e.preventDefault();
    if (!e.repeat) stage.pet();
  } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
    e.preventDefault();
    moveBy(
      12 * (Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')),
      12 * (Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')),
    );
  }
});

function mountPreview(): void {
  root.insertAdjacentHTML(
    'beforeend',
    `
    <div id="preview-links">
      <button id="menu-hint" type="button" aria-haspopup="menu" aria-controls="pet-menu" aria-expanded="false">切换角色与换装</button>
      <a id="windows-download" href="https://github.com/shinewei/AgentMoon/releases/latest" target="_blank" rel="noopener noreferrer" title="下载并运行 Windows 版，在桌面上使用">下载 Windows 桌宠 ↗</a>
    </div>
    <div id="pet-menu" role="menu" aria-label="桌宠菜单" hidden></div>`,
  );
  canvas.setAttribute('aria-controls', 'pet-menu');
  canvas.setAttribute('aria-expanded', 'false');
  menu = document.querySelector<HTMLElement>('#pet-menu')!;
  const hint = document.querySelector<HTMLButtonElement>('#menu-hint')!;
  hint.addEventListener('click', () => {
    if (!menu?.hidden) return closeMenu();
    const r = hint.getBoundingClientRect();
    openMenu(r.left, r.top, hint);
  });
  document.addEventListener('pointerdown', (e) => {
    if (menu && e.target instanceof Node && !menu.contains(e.target) && !hint.contains(e.target))
      closeMenu(false);
  });
  menu.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.key === 'Tab') {
      closeMenu();
      if (e.key === 'Escape') e.preventDefault();
      return;
    }
    const items = [...menu!.querySelectorAll<HTMLButtonElement>('button')];
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    let next: number;
    switch (e.key) {
      case 'ArrowDown':
        next = (current + 1) % items.length;
        break;
      case 'ArrowUp':
        next = (current + items.length - 1) % items.length;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = items.length - 1;
        break;
      default:
        return;
    }
    e.preventDefault();
    items[next].focus();
  });
  window.addEventListener('blur', () => closeMenu(false));
  window.addEventListener('resize', () => {
    closeMenu(false);
    if (moved) moveBy(0, 0);
  });
  window.addEventListener('storage', (e) => {
    if (e.storageArea !== localStorage || (e.key !== preferenceKey && e.key !== null)) return;
    prefs = loadPreferences();
    closeMenu(false);
    applySelection();
  });
}

setState({ phase: 'idle', message: '' });
let unsubscribeState: (() => void) | undefined;
let unsubscribeCharacter: (() => void) | undefined;
let unsubscribeOutfit: (() => void) | undefined;
let unsubscribePet: (() => void) | undefined;
if (bridge) {
  document.documentElement.classList.add('native');
  unsubscribeCharacter = bridge.onCharacter(setCharacter);
  unsubscribeOutfit = bridge.onOutfit(({ character, outfit }) => setOutfit(character, outfit));
  unsubscribePet = bridge.onPet(() => stage.pet());
  let receivedState = false;
  unsubscribeState = bridge.onState((state) => {
    receivedState = true;
    setState(state);
  });
  void bridge
    .getState()
    .then((state) => {
      if (!receivedState) setState(state);
    })
    .catch(console.error);
} else mountPreview();

void loadCharacters()
  .then((characters) => {
    catalog = characters;
    applySelection();
    savePreferences(prefs);
  })
  .catch(showLoadError);

window.addEventListener('pagehide', (e) => {
  if (e.persisted) return;
  unsubscribeState?.();
  unsubscribeCharacter?.();
  unsubscribeOutfit?.();
  unsubscribePet?.();
  stage.dispose();
});
