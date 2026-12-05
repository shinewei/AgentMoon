const paths = {
  moon: 'M19.5 15.7A8.8 8.8 0 0 1 8.3 4.5 8.8 8.8 0 1 0 19.5 15.7Z',
  studio: 'M3 4h18v13H3zM8 21h8m-4-4v4',
  people:
    'M15 20v-2c0-3-2-5-6-5s-6 2-6 5v2m6-10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 1 0 0 7m8-6a3 3 0 0 1 0 6m1 4c2 .2 3.5 1.5 3.5 4v2',
  journal: 'M4 4h12a3 3 0 0 1 3 3v14H6a2 2 0 0 1-2-2Zm0 14a2 2 0 0 1 2-2h13M8 8h7m-7 4h5',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0m-9-5v5l3 2',
  expand: 'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5',
  heart: 'M12 20 4.4 12.4C-1.5 6.3 6.7-.6 12 6.9c5.3-7.5 13.5-.6 7.6 5.5Z',
  walk: 'M14.5 5a1.6 1.6 0 1 1 0-3.2 1.6 1.6 0 1 1 0 3.2M5 13l4-4 4-1 2 4 4 1m-7-5-2 7 4 3 1 4m-5-7-4 6',
  dock: 'M4 16v3h16v-3M12 3v11m-4-4 4 4 4-4',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  hidden:
    'M3 3l18 18M2 12s2-4 6-6m4-1c6 0 10 7 10 7s-1.3 2.3-3.5 4.2M15 18.6c-1 .3-2 .4-3 .4-6 0-10-7-10-7',
  play: 'M6 3.8v16.4L20 12Z',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  check: 'm4 12 5 5L20 6',
  sparkle: 'M12 2c0 6-3 9-9 10 6 1 9 4 9 10 1-6 4-9 10-10-6-1-9-4-10-10Z',
  folder: 'M3 6h6l2 2h10v12H3z',
  keyboard: 'M2 5h20v14H2zM6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M7 15h10',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0m-9-1v6m0-10v.2',
  prompt: 'm5 7 5 5-5 5m8 0h6',
  stack: 'm3 8 9-5 9 5-9 5Zm0 5 9 5 9-5m-18 5 9 5 9-5',
  image: 'M3 4h18v16H3Zm1 13 5-5 4 4 3-3 5 4M15 9h.1',
  pin: 'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0Zm-5 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  close: 'm5 5 14 14m0-14L5 19',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.1M3 12h.1M3 18h.1',
  alert: 'M12 3 2 20h20ZM12 9v5m0 3v.2',
  grid: 'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
  monitor: 'M2 4h20v14H2zM8 21h8m-4-3v3',
  volume: 'M3 9h4l5-4v14l-5-4H3zM15 9a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12',
} as const;
export type Icon = keyof typeof paths;
export const icon = (name: Icon, size = 16): string =>
  `<canvas class="icon" data-icon="${name}" aria-hidden="true" width="48" height="48" style="width:${size}px;height:${size}px"></canvas>`;
export function paintIcons(root: ParentNode = document): void {
  for (const canvas of root.querySelectorAll<HTMLCanvasElement>('canvas[data-icon]')) {
    const path = paths[canvas.dataset.icon as Icon];
    const c = canvas.getContext('2d');
    if (!path || !c) continue;
    c.clearRect(0, 0, 48, 48);
    c.save();
    c.scale(2, 2);
    c.strokeStyle = getComputedStyle(canvas).color;
    c.lineWidth = 1.65;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.stroke(new Path2D(path));
    c.restore();
  }
}
