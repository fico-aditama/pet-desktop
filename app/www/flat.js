// Flat animals: pixel art from a sheet of frames, or one picture of the user's own pet that waddles like a paper puppet.
// They offer the same handles as the 3D ones in creature.js: g, D, main(), advance(), look, tempo.
import * as THREE from 'three';

const CELL = [72, 36],
  COLUMNS = 13,
  ROWS = 11;
// name -> [row, pictures per second, stops at the last one]
const MOVES = { idle: [0, 7], walk: [1, 10], run: [2, 14], roar: [3, 6], sit: [4, 1], lie: [5, 7, 1], sleep: [6, 1], lick: [7, 5], groom: [8, 5], itch: [9, 7], stretch: [10, 7, 1] };
const PACE = { cat: [13, 48], dog: [17, 56], sheep: [12, 46] }; // walk and run, in pixels of the drawing per second
const RESTING = ['idle', 'idle', 'sit', 'lick', 'groom', 'itch', 'stretch'];
const cache = {};

const picture = async (url) => {
  const image = await createImageBitmap(await (await fetch(url)).blob());
  const c = new OffscreenCanvas(image.width, image.height), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(image, 0, 0);
  return { c, x };
};
/** The box around the visible pixels: [left, bottom, right, top], from the middle of the feet, y up. */
const visible = (x, left, top, w, h) => {
  const { data } = x.getImageData(left, top, w, h);
  let a = w, b = h, c = 0, d = 0;
  for (let i = 0; i < w * h; i++)
    if (data[i * 4 + 3] > 60) (a = Math.min(a, i % w)), (c = Math.max(c, (i % w) + 1)), (b = Math.min(b, (i / w) | 0)), (d = Math.max(d, ((i / w) | 0) + 1));
  return c ? [a - w / 2, h - d, c - w / 2, h - b] : [0, 0, 1, 1];
};
/** Pixel art eight times as large with round corners instead of stairs (the EPX rule, three times): for an animal that fills the screen. */
const smooth = (c) => {
  for (let turn = 0; turn < 3; turn++) {
    const w = c.width, h = c.height, from = new Uint32Array(c.getContext('2d').getImageData(0, 0, w, h).data.buffer), to = new Uint32Array(w * h * 4);
    for (let y = 0, i = 0; y < h; y++)
      for (let x = 0; x < w; x++, i++) {
        const p = from[i], a = y ? from[i - w] : p, b = x < w - 1 ? from[i + 1] : p, l = x ? from[i - 1] : p, d = y < h - 1 ? from[i + w] : p, o = y * w * 4 + x * 2;
        to[o] = l === a && l !== d && a !== b ? a : p;
        to[o + 1] = a === b && a !== l && b !== d ? b : p;
        to[o + w * 2] = d === l && d !== b && l !== a ? l : p;
        to[o + w * 2 + 1] = b === d && b !== a && d !== l ? d : p;
      }
    c = new OffscreenCanvas(w * 2, h * 2);
    c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(to.buffer), w * 2, h * 2), 0, 0);
  }
  return c;
};
/** Only the given rows of a sheet, below each other. */
const rowsOf = (c, rows) => {
  const o = new OffscreenCanvas(c.width, rows.length * CELL[1]), x = o.getContext('2d');
  rows.forEach((r, i) => x.drawImage(c, 0, r * CELL[1], c.width, CELL[1], 0, i * CELL[1], c.width, CELL[1]));
  return o;
};
const plane = (w, h, map) => {
  const geometry = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.02, side: THREE.DoubleSide, toneMapped: false }));
  const g = new THREE.Group();
  g.add(mesh);
  return { g, geometry, material: mesh.material };
};
const texture = (c) => {
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
};

export const sprite = async (id, animal) => {
  const shared = await (cache[id] ||= picture(`sprites/${id}.png`).then(({ c, x }) => {
    const map = texture(c);
    map.magFilter = map.minFilter = THREE.NearestFilter;
    map.generateMipmaps = false;
    const boxes = animal.frames.map((n, row) => Array.from({ length: n }, (_, i) => visible(x, i * CELL[0], row * CELL[1], ...CELL)));
    return { c, map, boxes };
  }));
  const { map, boxes } = shared;
  const { g, geometry, material } = plane(...CELL, map),
    uv = geometry.attributes.uv,
    [walk, run] = PACE[animal.kind],
    has = (n) => animal.frames[MOVES[n][0]] > 0;
  const giant = animal.kind === 'cat' ? ['sit', 'lick'] : ['idle', 'roar'],
    big = [...giant, 'walk']; // drawn smoothly when it is a giant
  let move = 'idle', clock = 0, shown = '', large = false;
  const o = {
    g, flat: true, look: [0, 0], tempo: 1, D: { elev: animal.height, walk: { pace: walk }, run: { pace: run } }, clips: {}, width: animal.width,
    main(n, q = {}) {
      if (n === 'idle' && !q.still) n = RESTING.filter(has)[Math.floor(Math.random() * RESTING.filter(has).length)];
      if (n === 'sleep') n = 'lie';
      if (!has(n)) n = 'idle';
      if (n === move && n !== 'roar') return;
      (move = n), (clock = 0), (o.tempo = 1);
    },
    // A cat sits facing you and lifts a paw; the others stand and call.
    giant,
    large(on) {
      if (on) shared.round ||= texture(smooth(rowsOf(shared.c, big.map((n) => MOVES[n][0]))));
      large = on;
    },
    advance(d) {
      clock += d * o.tempo;
      if (move === 'lie' && clock > 1.2) (move = 'sleep'), (clock = 0);
      const [row, fps, once] = MOVES[move], n = animal.frames[row], i = Math.floor(clock * fps), column = once ? Math.min(i, n - 1) : i % n, round = large && big.includes(move), key = `${row},${column},${round}`;
      if (key === shown) return;
      shown = key;
      o.box = boxes[row][column];
      material.map = round ? shared.round : map;
      const [r, rows] = round ? [big.indexOf(move), big.length] : [row, ROWS], a = column / COLUMNS, b = (column + 1) / COLUMNS, top = 1 - r / rows, low = 1 - (r + 1) / rows;
      uv.setXY(0, a, top), uv.setXY(1, b, top), uv.setXY(2, a, low), uv.setXY(3, b, low);
      uv.needsUpdate = true;
    },
    dispose: () => geometry.dispose(),
  };
  o.advance(0);
  return o;
};

export const photo = async (mine) => {
  const { c, x } = await (cache[mine.id] ||= picture(`pictures/${mine.file}`).then(async ({ c }) => {
    const k = Math.min(1, 900 / Math.max(c.width, c.height)), s = new OffscreenCanvas(Math.max(1, Math.round(c.width * k)), Math.max(1, Math.round(c.height * k))), x = s.getContext('2d');
    x.drawImage(c, 0, 0, s.width, s.height);
    return { c: s, x };
  }));
  const box = visible(x, 0, 0, c.width, c.height),
    { g, geometry } = plane(c.width, c.height, texture(c));
  geometry.translate(-(box[0] + box[2]) / 2, -box[1], 0); // stands on its feet, also when the picture has empty edges
  const w = box[2] - box[0], h = box[3] - box[1];
  return { g, flat: true, paper: true, look: [0, 0], tempo: 1, clips: {}, width: w, D: { elev: h, walk: { pace: h * 0.45 }, run: { pace: h * 2 } }, box: [-w / 2, 0, w / 2, h], main() {}, advance() {}, dispose: () => geometry.dispose() };
};
