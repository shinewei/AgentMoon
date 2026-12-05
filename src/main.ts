import './styles.css';
import { icon, paintIcons, type Icon } from './icons';
import {
  assetUrl,
  loadCharacters,
  loadPreferences,
  savePreferences,
  preferenceKey,
  phaseLabels,
  type Character,
  type TaskState,
} from './model';
import { Stage } from './stage';
import { Tasks } from './tasks';

type View = 'studio' | 'library' | 'journal';
interface Entry {
  time: Date;
  title: string;
  detail: string;
  symbol: Icon;
}
const root = document.querySelector<HTMLElement>('#app')!;
const compact = new URLSearchParams(location.search).get('desktop') === '1';
const bridge = window.agentmoon;
const prefs = loadPreferences();
const entries: Entry[] = [];
const clock = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});
const esc = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!,
  );
const el = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
let catalog: Character[] = [];
let selected: Character | undefined;
let view: View = 'studio';
let category: string | null = null;
let hidden = false;
let failDemo = false;
let errorMessage = '';
let noticeTimer: number | undefined;
let poseTimer: number | undefined;
let clockTimer: number | undefined;
let stage: Stage;
let lastState = '';
const tasks = new Tasks(bridge, onTask, notice);
const action = (id: string, symbol: Icon, text: string, cls = '', test = id) =>
  `<button type="button" class="${cls}" data-action="${id}" data-testid="${test}">${icon(symbol)}<span>${text}</span></button>`;
const iconButton = (id: string, symbol: Icon, text: string) =>
  `<button type="button" class="icon-btn" data-action="${id}" aria-label="${text}" title="${text}">${icon(symbol, 17)}</button>`;
const logo = `<span class="brand-mark" aria-hidden="true"><i></i><b>✦</b><em>✦</em></span>`;
const canvasMarkup = `<canvas id="stage" data-testid="stage" tabindex="0" role="img" aria-label="Companion scene. Press P to pet or use the arrow keys to move."></canvas>`;
const dialog = `<dialog id="help"><div class="dialog-head"><h2>Keyboard shortcuts</h2>${iconButton('close-help', 'close', 'Close shortcuts')}</div><dl class="keys"><div><dt>Pet companion</dt><dd><kbd>P</kbd></dd></div><div><dt>Walk or dock</dt><dd><kbd>W</kbd></dd></div><div><dt>Move companion</dt><dd><kbd>←</kbd> <kbd>↑</kbd> <kbd>↓</kbd> <kbd>→</kbd></dd></div><div><dt>Hide or restore</dt><dd><kbd>H</kbd></dd></div><div><dt>View shortcuts</dt><dd><kbd>?</kbd></dd></div></dl></dialog>`;
function mount(): void {
  if (compact) {
    document.documentElement.classList.add('compact');
    root.innerHTML = `<div class="floating-pet">${canvasMarkup}<div id="pet-tools" class="pet-tools">${iconButton('panel', 'studio', 'Open studio')}${iconButton('visibility', 'hidden', 'Hide companion')}</div><button id="pet-status" data-action="panel" hidden></button><button id="compact-restore" data-action="visibility" hidden>Restore companion</button></div><div id="notice" role="status"></div>`;
  } else {
    root.innerHTML = `<header class="topbar"><div class="top-inner"><button class="brand" data-view="studio" aria-label="AgentMoon studio">${logo}<span>AgentMoon</span><small lang="zh">同月</small></button><nav aria-label="Workspace"><button data-view="studio">${icon('studio')} Studio</button><button data-view="library">${icon('people')} Companions</button><button data-view="journal" data-testid="journal">${icon('journal')} Journal</button></nav><div class="top-end"><span class="environment"><i></i>${bridge ? 'Desktop studio' : 'Web preview'}</span>${iconButton('help', 'keyboard', 'Keyboard shortcuts')}</div></div></header>
    <div class="workspace"><div class="intro"><div><h1 id="view-title">Moonlit studio</h1><p id="view-copy">Share a quiet desk with your agent companion.</p></div><div class="timepiece">${icon('clock', 15)}<time id="clock"></time><span>local time</span></div></div>
    <section id="studio-view" class="dashboard" aria-label="Studio"><article class="room-card"><div id="scene-wrap" class="scene-wrap">${canvasMarkup}<div class="live-tag"><i></i> LIVE SCENE</div>${iconButton('expand', 'expand', 'Expand scene')}<span id="speech" role="status"></span></div><div class="room-caption"><div><div class="section-label"><i></i> CURRENT ROOM</div><h2>Moonrise study <small lang="zh">月下书房</small></h2></div><span class="phase-badge" id="scene-phase"></span></div><div class="scene-toolbar" id="scene-tools"></div></article>
    <article class="card shelf"><div class="card-heading"><div class="section-label">${icon('people', 14)} COMPANIONS</div><button class="text-btn" data-view="library">Browse ${icon('arrow', 13)}</button></div><h2 id="shelf-title">Choose a companion</h2><p id="shelf-note" class="subtle">Who will share your desk?</p><div id="shelf-list" class="shelf-list"></div><div id="shelf-footer"></div></article>
    <article class="card task-card"><div class="card-heading"><div class="section-label">${icon('prompt', 15)} TASK DESK</div><span class="mode-label">${bridge ? 'Local task' : 'Browser simulation'}</span></div><div id="task-content" aria-live="polite"></div></article>
    <article class="card journal-card"><div class="card-heading"><div class="section-label">${icon('journal', 14)} DESK JOURNAL</div><button class="text-btn" data-view="journal">View all ${icon('arrow', 13)}</button></div><div id="recent"></div></article></section>
    <section id="library-view" hidden><div id="filters" class="filters"></div><div id="library" class="library-grid"></div></section><section id="journal-view" hidden><div id="journal-entries" class="card journal-page"></div></section>
    <footer><span>${icon('moon', 13)} AgentMoon <i>·</i> 同月</span><button class="text-btn" data-action="help">${icon('keyboard', 14)} Shortcuts</button></footer></div>${dialog}<div id="notice" role="status"></div>`;
    setView('studio');
    updateClock();
    clockTimer = window.setInterval(updateClock, 15000);
  }
  stage = new Stage(el<HTMLCanvasElement>('stage'), {
    compact,
    bridge,
    onPosition: moveTo,
    onPet: pet,
    onDrag: () => {
      if (prefs.walk) setWalk(false);
    },
  });
  stage.setPreferences(prefs.position, prefs.depth, prefs.walk);
  if (!compact) {
    renderShelf();
    renderSceneTools();
    renderTask(tasks.state);
  }
  paintIcons();
}
function updateClock(): void {
  el('clock').textContent = clock.format(new Date());
}
function addEntry(title: string, detail: string, symbol: Icon): void {
  entries.unshift({ time: new Date(), title, detail, symbol });
  if (entries.length > 80) entries.pop();
  if (!compact) renderJournal();
}
function renderJournal(): void {
  const rows = (list: Entry[], full: boolean) =>
    list
      .map(
        (e) =>
          `<div class="journal-row"><span class="entry-symbol">${icon(e.symbol, 15)}</span><div><strong>${esc(e.title)}</strong>${full ? `<p>${esc(e.detail)}</p>` : ''}</div><time>${clock.format(e.time)}</time></div>`,
      )
      .join('');
  el('recent').innerHTML = rows(entries.slice(0, 3), false);
  el('journal-entries').innerHTML =
    `<div class="journal-heading"><h2>This session</h2><span>${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}</span></div>${rows(entries, true)}`;
  paintIcons(el('recent'));
  paintIcons(el('journal-entries'));
}
function setView(next: View): void {
  view = next;
  const labels: Record<View, [string, string]> = {
    studio: ['Moonlit studio', 'Share a quiet desk with your agent companion.'],
    library: ['Companion library', 'Choose a companion to join your desk.'],
    journal: ['Desk journal', 'Companion visits and task updates from this session.'],
  };
  el('view-title').textContent = labels[next][0];
  el('view-copy').textContent = labels[next][1];
  for (const tab of ['studio', 'library', 'journal']) el(`${tab}-view`).hidden = tab !== next;
  root.querySelectorAll<HTMLElement>('nav [data-view]').forEach((b) => {
    if (b.dataset.view === next) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  if (next === 'library') renderLibrary();
  else {
    el('library').replaceChildren();
    el('filters').replaceChildren();
  }
  window.scrollTo({ top: 0 });
}
function portrait(c: Character): string {
  return `<img alt="" draggable="false" src="${esc(assetUrl(c.poses.idle))}">`;
}
function libraryError(): string {
  return `<p class="subtle">${esc(errorMessage || 'Opening the companion library…')}</p>${errorMessage ? action('retry-library', 'arrow', 'Try again', 'soft-btn') : ''}`;
}
function renderShelf(): void {
  const first = !prefs.character || !catalog.some((c) => c.id === prefs.character);
  el('shelf-title').textContent = first ? 'Choose a companion' : 'Your companions';
  el('shelf-note').textContent = first
    ? 'Who will share your desk?'
    : 'Choose who shares your desk.';
  const initial = catalog.filter((c) => c.name === '望舒' || c.name === '星野');
  const picks = initial.length ? initial.slice() : catalog.slice(0, 2);
  if (selected && !picks.includes(selected)) picks.push(selected);
  el('shelf-list').innerHTML =
    picks
      .map(
        (c, i) =>
          `<button class="companion-row tone-${i % 2}" aria-pressed="${!first && selected?.id === c.id}" data-character="${esc(c.id)}" data-testid="character-${esc(c.id)}"><span class="portrait">${portrait(c)}</span><span class="name"><strong>${esc(c.nameEn)} <small lang="zh">${esc(c.name)}</small></strong><span>${esc(c.category)}</span></span><span class="radio">${!first && selected?.id === c.id ? icon('check', 12) : ''}</span></button>`,
      )
      .join('') || libraryError();
  el('shelf-footer').innerHTML =
    `<div class="shelf-foot">${icon('sparkle', 17)}<span>Click your companion to pet.<br>Drag to find a favorite spot.</span></div>`;
  paintIcons(el('shelf-list'));
  paintIcons(el('shelf-footer'));
}
function renderLibrary(): void {
  const groups = [...new Set(catalog.map((c) => c.category))];
  if (category && !groups.includes(category)) category = null;
  el('filters').innerHTML = groups.length
    ? [null, ...groups]
        .map(
          (g) =>
            `<button data-filter="${g === null ? '' : esc(g)}" aria-pressed="${g === category}">${g === null ? 'All companions' : esc(g)} <small>${g === null ? catalog.length : catalog.filter((c) => c.category === g).length}</small></button>`,
        )
        .join('')
    : '';
  el('library').innerHTML =
    catalog
      .filter((c) => !category || c.category === category)
      .map(
        (c, i) =>
          `<article class="library-card tone-${i % 2}"><div class="library-art">${portrait(c)}<span class="star-one">✦</span><span class="star-two">✧</span></div><div class="library-info"><span class="section-label">${esc(c.category)}</span><h2>${esc(c.nameEn)} <small lang="zh">${esc(c.name)}</small></h2><p>${esc(c.description || '')}</p><button data-character="${esc(c.id)}" data-testid="library-character-${esc(c.id)}" class="${prefs.character === c.id ? 'soft-btn' : 'primary'}" aria-pressed="${prefs.character === c.id}">${icon(prefs.character === c.id ? 'check' : 'people', 15)} ${prefs.character === c.id ? 'At your desk' : 'Choose companion'}</button><div class="credit">${[c.author, c.license].filter(Boolean).map(esc).join(' · ')}</div></div></article>`,
      )
      .join('') || libraryError();
  paintIcons(el('library'));
}
async function refreshLibrary(): Promise<void> {
  errorMessage = '';
  try {
    catalog = await loadCharacters();
    selected =
      catalog.find((c) => c.id === prefs.character) ??
      catalog.find((c) => c.name === '望舒') ??
      catalog[0];
    stage.select(selected);
  } catch (error) {
    errorMessage = error instanceof Error ? error.message : 'Could not open the companion library.';
    if (compact) notice(errorMessage);
  }
  if (!compact) {
    renderShelf();
    renderSceneTools();
    if (view === 'library') renderLibrary();
  }
}
function selectCharacter(id: string): void {
  const c = catalog.find((item) => item.id === id);
  if (!c) return;
  const changed = prefs.character !== id;
  prefs.character = id;
  savePreferences(prefs);
  selected = c;
  stage.select(c);
  if (hidden) setVisibility(false);
  if (!compact) {
    renderShelf();
    if (view === 'library') renderLibrary();
  }
  if (changed) {
    addEntry(`${c.nameEn} joined the desk`, `${c.nameEn} · ${c.name}`, 'people');
    speech(`${c.nameEn} is here.`);
    notice(`${c.nameEn} joined your desk.`);
  }
}
function moveTo(position: number, depth: number): void {
  prefs.position = position;
  prefs.depth = depth;
  stage.setPreferences(position, depth, prefs.walk);
  savePreferences(prefs);
}
function setWalk(value: boolean): void {
  prefs.walk = value;
  stage.setPreferences(prefs.position, prefs.depth, value);
  savePreferences(prefs);
  if (!compact) renderSceneTools();
}
function toggleWalk(): void {
  if (!selected || hidden) return;
  setWalk(!prefs.walk);
  speech(prefs.walk ? 'Time for a little walk.' : 'Settled in.');
  addEntry(
    prefs.walk ? 'Walk enabled' : 'Companion docked',
    prefs.walk ? 'Walks within the room while at rest.' : 'Stays at the chosen position.',
    'walk',
  );
}
function pet(): void {
  if (!selected || hidden) return;
  stage.pet();
  speech(`${selected.nameEn} feels loved.`);
  addEntry(`Petted ${selected.nameEn}`, 'A little company between tasks.', 'heart');
}
function setVisibility(value: boolean): void {
  hidden = value;
  if (compact && bridge) {
    if (value) bridge.hidePet();
    else bridge.showPet();
    hidden = false;
    return;
  }
  stage.show(!value);
  if (bridge) {
    if (value) bridge.hidePet();
    else bridge.showPet();
  }
  if (compact) {
    el('compact-restore').hidden = !value;
    el('pet-tools').hidden = value;
  } else renderSceneTools();
  addEntry(
    value ? 'Companion hidden' : 'Companion restored',
    value ? 'Your task keeps running.' : 'Back at the desk.',
    'eye',
  );
}
function renderSceneTools(): void {
  const tools = el('scene-tools');
  tools.innerHTML =
    action('pet', 'heart', 'Pet', 'soft-btn') +
    action('walk', prefs.walk ? 'dock' : 'walk', prefs.walk ? 'Dock' : 'Walk', 'soft-btn') +
    action('visibility', hidden ? 'eye' : 'hidden', hidden ? 'Restore' : 'Hide', 'soft-btn') +
    `<span class="control-hint">${icon('pin', 12)} ${hidden ? 'Hidden' : prefs.walk ? 'Free walk' : 'Docked'}</span>`;
  for (const b of tools.querySelectorAll<HTMLButtonElement>(
    '[data-action="pet"],[data-action="walk"]',
  ))
    b.disabled = hidden || !selected;
  paintIcons(tools);
  setBadge(el('scene-phase'), tasks.state);
}
function notice(text: string): void {
  const node = el('notice');
  if (!node) return;
  node.textContent = text;
  node.classList.add('show');
  clearTimeout(noticeTimer);
  noticeTimer = window.setTimeout(() => node.classList.remove('show'), 2800);
}
function speech(text: string): void {
  if (compact) {
    notice(text);
    return;
  }
  const node = el('speech');
  node.textContent = text;
  node.classList.add('show');
  clearTimeout(poseTimer);
  poseTimer = window.setTimeout(() => node.classList.remove('show'), 1700);
}
function setBadge(node: HTMLElement, state: TaskState): void {
  node.dataset.phase = state.phase;
  node.textContent = phaseLabels[state.phase];
}
function onTask(state: TaskState): void {
  stage.state(state.phase);
  if (!compact) {
    renderTask(state);
    setBadge(el('scene-phase'), state);
  } else {
    const badge = el('pet-status');
    badge.hidden = state.phase === 'idle';
    badge.textContent = phaseLabels[state.phase];
    badge.title = state.message;
    badge.dataset.phase = state.phase;
  }
  const key = JSON.stringify([state.taskId, state.phase, state.message]);
  if (key !== lastState && state.phase !== 'idle')
    addEntry(
      `Task ${state.phase}`,
      state.message,
      state.phase === 'failed' ? 'alert' : state.phase === 'completed' ? 'check' : 'prompt',
    );
  lastState = key;
}
function renderTask(state: TaskState): void {
  const idle = state.phase === 'idle',
    active = state.phase === 'working' || state.phase === 'waiting';
  const heading = state.source === 'external' ? 'Connected agent task' : 'Organize sample images';
  const description = idle
    ? 'Sort two sample images and help your companion handle a duplicate.'
    : state.message;
  const start = action('start-demo', 'play', idle ? 'Start demo' : 'Run again', 'primary');
  const choices =
    action('decide-rename', 'stack', 'Rename & keep both', 'primary') +
    action('decide-skip', 'arrow', 'Skip duplicate', 'soft-btn');
  const actions = active
    ? state.phase === 'waiting' && state.source === 'demo'
      ? choices
      : `<span class="task-wait">${icon('clock', 14)} ${state.phase === 'working' ? 'In progress' : 'Awaiting external agent'}</span>`
    : start;
  const artifacts = state.artifacts?.length
    ? `<details class="artifacts"><summary>${icon('folder', 14)} ${state.artifacts.length} output ${state.artifacts.length === 1 ? 'file' : 'files'}</summary><ul>${state.artifacts.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></details>`
    : '';
  el('task-content').innerHTML =
    `<div class="task-title"><span class="task-tile">${icon('folder', 23)}</span><div><h2>${heading}</h2><span class="phase-badge" data-testid="task-phase" data-phase="${state.phase}">${idle ? 'Ready to start' : phaseLabels[state.phase]}</span></div></div><p class="task-message">${esc(description)}</p>${artifacts}<div class="task-actions">${actions}</div>${!bridge && state.phase === 'waiting' ? `<label class="failure-option"><input id="fail-demo" type="checkbox" ${failDemo ? 'checked' : ''}> Simulate a write error on resume</label>` : ''}`;
  paintIcons(el('task-content'));
}
function showHelp(): void {
  const help = el<HTMLDialogElement>('help');
  if (help && !help.open) help.showModal();
}
function openPanel(): void {
  if (bridge) {
    bridge.openPanel();
    return;
  }
  const url = new URL(location.href);
  url.searchParams.delete('desktop');
  location.assign(url.href);
}
async function fullscreen(): Promise<void> {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await el('scene-wrap').requestFullscreen();
  } catch {
    notice('Your browser could not expand the scene.');
  }
}
root.addEventListener('click', (e) => {
  const target = e.target instanceof Element ? e.target.closest<HTMLButtonElement>('button') : null;
  if (!target || target.disabled) return;
  const { character, view: next, filter, action: id } = target.dataset;
  if (character) {
    selectCharacter(character);
    return;
  }
  if (next) {
    setView(next as View);
    return;
  }
  if (filter !== undefined) {
    category = filter || null;
    renderLibrary();
    return;
  }
  switch (id) {
    case 'pet':
      pet();
      break;
    case 'walk':
      toggleWalk();
      break;
    case 'visibility':
      setVisibility(!hidden);
      break;
    case 'panel':
      openPanel();
      break;
    case 'help':
      showHelp();
      break;
    case 'close-help':
      el<HTMLDialogElement>('help').close();
      break;
    case 'expand':
      void fullscreen();
      break;
    case 'retry-library':
      void refreshLibrary();
      break;
    case 'start-demo':
      failDemo = false;
      tasks.start();
      break;
    case 'decide-rename':
      tasks.decide('rename', failDemo);
      break;
    case 'decide-skip':
      tasks.decide('skip', failDemo);
      break;
  }
});
root.addEventListener('change', (e) => {
  if (e.target instanceof HTMLInputElement && e.target.id === 'fail-demo')
    failDemo = e.target.checked;
});
window.addEventListener('keydown', (e) => {
  if (
    e.defaultPrevented ||
    e.isComposing ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    e.target instanceof HTMLInputElement ||
    document.querySelector('dialog[open]')
  )
    return;
  const key = e.key.toLowerCase();
  if (key === '?' && !compact) {
    e.preventDefault();
    showHelp();
    return;
  }
  if (!compact && view !== 'studio') return;
  if (key === 'p') pet();
  else if (key === 'w' && !e.repeat) toggleWalk();
  else if (key === 'h' && !e.repeat) setVisibility(!hidden);
  else if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key)) {
    stage.nudge(
      Number(key === 'arrowright') - Number(key === 'arrowleft'),
      Number(key === 'arrowdown') - Number(key === 'arrowup'),
    );
  } else if (key === 'enter' && compact && e.target === el('stage')) openPanel();
  else return;
  e.preventDefault();
});
window.addEventListener('storage', (e) => {
  if (e.key !== preferenceKey) return;
  Object.assign(prefs, loadPreferences());
  const c = catalog.find((item) => item.id === prefs.character);
  if (c) {
    selected = c;
    stage.select(c);
  }
  stage.setPreferences(prefs.position, prefs.depth, prefs.walk);
  if (!compact) {
    renderShelf();
    renderSceneTools();
    if (view === 'library') renderLibrary();
  }
});
mount();
addEntry(
  'Studio opened',
  bridge ? 'Connected to local desktop tasks.' : 'Browser simulation is ready.',
  'moon',
);
void tasks.init();
void refreshLibrary();
window.addEventListener(
  'pagehide',
  (e) => {
    if (e.persisted) return;
    tasks.dispose();
    stage.dispose();
    clearInterval(clockTimer);
    clearTimeout(noticeTimer);
    clearTimeout(poseTimer);
  },
  { once: true },
);
