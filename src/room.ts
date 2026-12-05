// Draw a low-resolution room once. The live layer adds steam, starlight and the companion.
export const roomWidth = 480;
export const roomHeight = 240;
export function createRoom(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = roomWidth;
  canvas.height = roomHeight;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  const poly = (points: number[][], color: string) => {
    c.fillStyle = color;
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fill();
  };
  const circle = (x: number, y: number, r: number, color: string) => {
    for (let row = -r; row <= r; row++) {
      const wide = Math.floor(Math.sqrt(r * r - row * row));
      rect(x - wide, y + row, wide * 2 + 1, 1, color);
    }
  };
  let seed = 9862;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const sky = c.createLinearGradient(0, 0, 0, 185);
  sky.addColorStop(0, '#19182e');
  sky.addColorStop(0.38, '#373454');
  sky.addColorStop(0.72, '#766080');
  sky.addColorStop(1, '#c18a96');
  c.fillStyle = sky;
  c.fillRect(0, 0, 480, 190);
  const glow = c.createRadialGradient(279, 52, 10, 279, 52, 95);
  glow.addColorStop(0, 'rgba(241,199,168,.25)');
  glow.addColorStop(1, 'rgba(213,178,194,0)');
  c.fillStyle = glow;
  c.fillRect(110, 0, 290, 182);
  // Full harvest moon with reflected patches of cooler lunar maria.
  circle(279, 52, 26, '#d3ada3');
  circle(279, 51, 25, '#f6d5ae');
  circle(278, 51, 23, '#ffe5bd');
  [
    [267, 39, 3],
    [271, 36, 2],
    [288, 47, 4],
    [286, 50, 3],
    [272, 62, 4],
    [276, 64, 2],
    [290, 58, 2],
  ].forEach(([x, y, r]) => circle(x, y, r, '#f3d5b3'));
  for (let i = 0; i < 105; i++) {
    const x = Math.floor(random() * 480),
      y = Math.floor(random() * 125);
    if (Math.hypot(x - 279, y - 52) < 31) continue;
    rect(x, y, 1, 1, random() > 0.5 ? '#c9bcce' : '#827e9e');
    if (i % 18 === 0) {
      rect(x - 2, y, 5, 1, '#bfb2cd');
      rect(x, y - 2, 1, 5, '#c9bed7');
    }
  }
  for (let i = 0; i < 24; i++) {
    const x = Math.floor(random() * 490) - 20,
      y = Math.floor(random() * 70) + 40;
    const width = 9 + Math.floor(random() * 32);
    rect(x, y, width, 1, '#74688566');
    rect(x + 5, y - 1, width * 0.62, 1, '#82728c55');
  }
  // Three layers of the sleeping neighborhood. Each roof and lit window has a fixed seed.
  for (let layer = 0; layer < 3; layer++) {
    const wall = ['#645a7f', '#48445f', '#343348'][layer];
    const edge = ['#79708c', '#5a506c', '#464055'][layer];
    for (let x = -2; x < 480;) {
      const w = 8 + Math.floor(random() * (11 + layer * 4));
      const y = 128 + layer * 14 - Math.floor(random() * (32 - layer * 4));
      rect(x, y, w, 188 - y, wall);
      rect(x, y, w, 1, edge);
      if (random() > 0.5) {
        rect(x + 3, y - 3, w * 0.55, 3, wall);
        if (random() > 0.7) rect(x + 5, y - 9, 1, 6, edge);
      }
      for (let wy = y + 4; wy < 184; wy += 5)
        for (let wx = x + 2; wx < x + w - 2; wx += 4) {
          if (random() > 0.59)
            rect(
              wx,
              wy,
              random() > 0.4 ? 2 : 1,
              2,
              random() > 0.55 ? ['#a28594', '#ae8b90', '#bd947f'][layer] : edge,
            );
        }
      x += w + Math.floor(random() * 3);
    }
  }
  // Timber window frame, two sliding panels and a broad illuminated sill.
  for (const x of [59, 191, 354, 423]) {
    rect(x, 0, 6, 176, '#292637');
    rect(x + 1, 0, 1, 175, '#514356');
    rect(x + 5, 0, 1, 175, '#1f2033');
  }
  rect(0, 22, 480, 4, '#332d41');
  rect(0, 26, 480, 1, '#655366');
  rect(0, 166, 480, 4, '#2a2736');
  rect(0, 170, 480, 3, '#826574');
  rect(0, 173, 480, 7, '#453746');
  // Folds of curtains on either side of the tall window.
  for (const right of [false, true]) {
    c.save();
    if (right) {
      c.translate(480, 0);
      c.scale(-1, 1);
    }
    poly(
      [
        [0, 0],
        [64, 0],
        [58, 27],
        [46, 62],
        [35, 93],
        [27, 113],
        [37, 162],
        [31, 170],
        [20, 165],
        [12, 169],
        [0, 162],
      ],
      '#383044',
    );
    poly(
      [
        [13, 0],
        [33, 0],
        [28, 48],
        [20, 90],
        [17, 110],
        [21, 161],
        [12, 166],
      ],
      '#504054',
    );
    poly(
      [
        [41, 0],
        [56, 0],
        [49, 34],
        [33, 73],
        [24, 108],
        [20, 109],
        [32, 52],
      ],
      '#665066',
    );
    poly(
      [
        [0, 0],
        [14, 0],
        [9, 57],
        [5, 95],
        [0, 104],
      ],
      '#483949',
    );
    poly(
      [
        [4, 108],
        [28, 104],
        [27, 109],
        [4, 114],
      ],
      '#9a785f',
    );
    rect(25, 108, 1, 14, '#b08c70');
    rect(24, 120, 3, 5, '#c39a72');
    c.restore();
  }
  // Planks with quiet grain, staggered seams, and a warm lip.
  const wood = c.createLinearGradient(0, 177, 0, 240);
  wood.addColorStop(0, '#ac7b78');
  wood.addColorStop(0.45, '#95676a');
  wood.addColorStop(1, '#614851');
  c.fillStyle = wood;
  c.fillRect(0, 178, 480, 62);
  rect(0, 178, 480, 2, '#c39188');
  rect(0, 186, 480, 1, '#805d67');
  rect(0, 204, 480, 1, '#795660');
  rect(0, 230, 480, 2, '#533e48');
  rect(0, 232, 480, 2, '#93696a');
  for (let i = 0; i < 175; i++) {
    const x = Math.floor(random() * 480),
      y = 181 + Math.floor(random() * 48);
    rect(x, y, 2 + Math.floor(random() * 25), 1, random() > 0.5 ? '#d7a29850' : '#583d4a52');
  }
  // Glass jar and trailing houseplant, beside a few well-read books.
  function leaf(x: number, y: number, dx: number, dy: number, shade: string) {
    poly(
      [
        [x, y],
        [x + dx * 0.3, y + dy * 0.7 - 2],
        [x + dx, y + dy],
        [x + dx * 0.73, y + dy * 0.35 + 2],
      ],
      shade,
    );
  }
  poly(
    [
      [1, 156],
      [28, 156],
      [25, 179],
      [9, 180],
    ],
    '#674f59',
  );
  rect(0, 155, 30, 4, '#a57c72');
  rect(5, 160, 3, 13, '#977068');
  rect(22, 160, 3, 15, '#4e414c');
  for (let j = 0; j < 15; j++) {
    const x = 6 + Math.floor(random() * 17),
      y = 121 + Math.floor(random() * 29);
    poly(
      [
        [14, 156],
        [x, y],
        [x + 1, y + 1],
        [16, 156],
      ],
      '#444850',
    );
    leaf(
      x,
      y,
      Math.floor(random() * 22) - 11,
      -3 - Math.floor(random() * 8),
      ['#727c72', '#536668', '#869084'][j % 3],
    );
  }
  function book(x: number, y: number, w: number, h: number, cover: string, pages: string) {
    rect(x + 2, y + 2, w, h, '#533f50');
    rect(x, y, w, h, cover);
    rect(x + 3, y + 2, w - 4, h - 4, pages);
    rect(x + 4, y + h - 3, w - 6, 1, '#a98b86');
    rect(x, y, 2, h, '#554657');
  }
  book(23, 183, 63, 7, '#594e63', '#c9ac9c');
  book(28, 177, 61, 6, '#96776e', '#cbb29b');
  book(24, 169, 55, 8, '#706c81', '#d1bca9');
  rect(32, 171, 12, 1, '#b6a2a1');
  rect(71, 175, 3, 6, '#c79287');
  // Notebook spread open on the left. Short ink strokes echo the window light.
  poly(
    [
      [91, 185],
      [110, 182],
      [121, 185],
      [137, 181],
      [152, 188],
      [128, 193],
      [119, 191],
      [99, 193],
    ],
    '#6f505a',
  );
  poly(
    [
      [91, 183],
      [112, 180],
      [121, 183],
      [137, 179],
      [150, 186],
      [128, 191],
      [119, 189],
      [99, 191],
    ],
    '#d6b39d',
  );
  poly(
    [
      [121, 183],
      [137, 179],
      [150, 186],
      [128, 191],
    ],
    '#e6c5a8',
  );
  for (let i = 0; i < 3; i++) {
    rect(100 + i * 2, 184 + i, 11, 1, '#a98d87');
    rect(127 + i * 2, 183 + i, 8, 1, '#b29588');
  }
  // Dome reading lamp, warm filament and a pool of light across the desk.
  const lampGlow = c.createRadialGradient(398, 142, 3, 398, 156, 77);
  lampGlow.addColorStop(0, 'rgba(255,192,112,.38)');
  lampGlow.addColorStop(0.55, 'rgba(247,174,112,.13)');
  lampGlow.addColorStop(1, 'rgba(247,174,112,0)');
  c.fillStyle = lampGlow;
  c.fillRect(307, 81, 173, 135);
  rect(405, 130, 4, 49, '#5e4b50');
  rect(406, 131, 1, 46, '#d0a07d');
  rect(404, 173, 7, 6, '#6f5753');
  poly(
    [
      [394, 178],
      [411, 176],
      [421, 180],
      [420, 183],
      [391, 183],
      [389, 181],
    ],
    '#58464b',
  );
  rect(394, 179, 19, 2, '#ae8070');
  poly(
    [
      [382, 130],
      [385, 122],
      [390, 116],
      [395, 113],
      [399, 111],
      [408, 112],
      [417, 119],
      [422, 128],
      [424, 132],
      [383, 133],
    ],
    '#815d64',
  );
  poly(
    [
      [384, 130],
      [387, 121],
      [393, 116],
      [401, 113],
      [407, 113],
      [415, 120],
      [420, 128],
      [419, 130],
    ],
    '#bd8a79',
  );
  poly(
    [
      [388, 127],
      [391, 120],
      [398, 116],
      [401, 116],
      [395, 121],
      [393, 127],
    ],
    '#d8a888',
  );
  rect(382, 131, 43, 3, '#e8ae81');
  rect(385, 134, 36, 2, '#f8d6a2');
  rect(397, 136, 12, 2, '#fee1ac');
  rect(402, 108, 3, 4, '#c69d84');
  // A celadon teacup and small Mid-Autumn mooncake on a saucer.
  rect(357, 178, 4, 1, '#b6aaa0');
  rect(359, 179, 2, 5, '#c4b2a4');
  rect(356, 183, 4, 2, '#aa9c94');
  poly(
    [
      [341, 176],
      [357, 176],
      [356, 187],
      [353, 190],
      [345, 189],
      [342, 186],
    ],
    '#b9aea1',
  );
  rect(341, 176, 16, 2, '#e4cbb0');
  rect(343, 177, 12, 1, '#71565a');
  rect(344, 179, 2, 6, '#dbbfaa');
  rect(337, 190, 25, 2, '#73535b');
  rect(340, 189, 19, 1, '#cfaa92');
  rect(366, 188, 20, 2, '#b49991');
  rect(369, 184, 14, 4, '#b37b5c');
  rect(370, 182, 12, 2, '#e1ac79');
  rect(373, 181, 6, 2, '#e8ba85');
  rect(373, 183, 2, 2, '#c39269');
  rect(378, 183, 2, 2, '#c39269');
  book(437, 186, 48, 7, '#58586a', '#ba9e93');
  book(443, 181, 43, 5, '#947067', '#c2ac98');
  return canvas;
}
