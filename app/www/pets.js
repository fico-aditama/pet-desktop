// The pets: drawing, behaviour, and which part of the screen they occupy. World units are screen pixels, y up.
import * as THREE from 'three';
import { creature } from './creature.js';
import { sprite, photo } from './flat.js';
import { crack } from './crack.js';

const ANIMALS = await (await fetch('animals.json')).json(),
  STRINGS = await (await fetch('strings.json')).json();
const rand = (a, b) => a + Math.random() * (b - a),
  pick = (a) => a[Math.floor(Math.random() * a.length)],
  clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  V = new THREE.Vector3();
const WORDS = { cat: ['Meow!', 'Meong!'], dog: ['Woof!', 'Guk!'], sheep: ['Baa!', 'Mbeek!'], dino: ['RAWR!', 'RAWR!'], mine: ['♥', '♥'] };
const SIDE = 1.2; // radians away from facing the viewer: a side view that still shows a bit of the face
const GRAVITY = 2300;
const PATIENCE = [18, 16], // seconds as a small pet, then between growing and the first crack
  KNOCK = 2.6;
const BUSY = ['held', 'fall', 'jump', 'remind'];

let W = innerWidth, H = innerHeight, area = { x: 0, y: 0 }, windows = [], cursor = { x: -1e4, y: -1e4 }, moved = 0; // moved: when the pointer last did
let set = { pets: {}, mine: [], stickers: [], size: 1, sound: true, climb: true, follow: 'off', lang: 'en' }, state = { music: false, away: false, hidden: false, quiet: false };
const pets = [],
  over = document.getElementById('over'),
  board = document.getElementById('stickers'),
  text = (k) => STRINGS[k][set.lang === 'id' ? 1 : 0];

const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
renderer.setClearColor(0, 0);
board.after(renderer.domElement);
const scene = new THREE.Scene(),
  cam = new THREE.OrthographicCamera(0, W, H, 0, -20000, 20000);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 2.1));
for (const [x, y, z, k] of [[-0.5, 1, 0.9, 2.4], [0.9, 0.4, 0.6, 0.8]]) {
  const l = new THREE.DirectionalLight(0xfff4e2, k);
  l.position.set(x, y, z);
  scene.add(l);
}
const fit = () => {
  W = innerWidth;
  H = innerHeight;
  renderer.setPixelRatio(devicePixelRatio);
  renderer.setSize(W, H);
  cam.right = W;
  cam.top = H;
  cam.updateProjectionMatrix();
  pin();
};

const shade = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,.5)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();

const sound = (name, takes, speed, volume) => {
  if (!set.sound || state.quiet) return;
  const a = new Audio(`sounds/${name}${1 + Math.floor(Math.random() * takes)}.mp3`);
  a.preservesPitch = false;
  a.playbackRate = speed;
  a.volume = volume;
  a.play().catch((e) => console.warn('sound', name, e.message));
};

// The parts of the window tops that can be seen, as places to stand: { id, y, a, b }.
const ledges = () => {
  if (!set.climb) return [];
  const out = [];
  windows.forEach((w, i) => {
    const y = H - (w.y - area.y);
    if (w.full || y > H - 60 || y < 60) return; // full screen, or no room above the title bar
    let free = [[Math.max(0, w.x - area.x), Math.min(W, w.x - area.x + w.w)]];
    for (const o of windows.slice(i + 1)) {
      const top = H - (o.y - area.y), a = o.x - area.x, b = a + o.w;
      if (y > top || y < top - o.h) continue;
      free = free.flatMap(([p, q]) => (b <= p || a >= q ? [[p, q]] : [[p, a], [b, q]].filter(([m, n]) => n > m)));
    }
    for (const [a, b] of free) if (b - a > 120) out.push({ id: w.id, y, a, b });
  });
  return out;
};

class Pet {
  constructor(label, body) {
    this.label = label;
    this.body = body;
    this.info = ANIMALS[label] || { kind: 'mine' };
    this.x = rand(0.15, 0.85) * W;
    this.y = H + 40; // arrives from above
    this.vx = this.vy = 0;
    this.face = pick([-1, 1]);
    this.yaw = this.face * SIDE;
    this.lean = this.bob = this.punch = 0;
    this.big = 1; // how many times its own size, while it nags
    this.ledge = null;
    this.beat = rand(0, 6);
    body.lively = true;
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }));
    scene.add(body.g, this.shadow);
    this.resize();
    if (body.flat) this.half = body.width / 2;
    else this.sample();
    this.go('fall');
  }
  leave() {
    scene.remove(this.body.g, this.shadow);
    this.body.dispose?.();
    this.shadow.geometry.dispose();
    this.shadow.material.dispose();
    this.word?.remove();
    clearTimeout(this.wordTimer);
    pets.splice(pets.indexOf(this), 1);
  }
  resize() {
    const { D, flat, paper } = this.body;
    // Pixel art keeps whole pixels. Real dinosaurs differ ten times in size; the square root keeps the order but leaves the small ones visible.
    this.own = paper ? (110 * set.size) / D.elev : flat ? Math.round(3 * set.size) : (105 * set.size * Math.sqrt(D.elev / 3)) / D.elev;
  }
  get s() {
    return this.own * this.big;
  }
  get tall() {
    return this.s * this.body.D.elev;
  }
  get kind() {
    return this.info.kind;
  }
  // Points on the skin, used to know exactly where the animal is on the screen.
  sample() {
    this.points = [];
    this.body.g.scale.setScalar(this.s);
    this.body.g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.body.g, true);
    this.half = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2 / this.s; // metres
    const all = [];
    this.body.g.traverse((o) => o.isMesh && all.push([o, o.geometry.attributes.position.count]));
    const total = all.reduce((n, [, c]) => n + c, 0);
    for (const [o, c] of all) for (let i = 0, step = Math.max(1, total / 350); i < c; i += step) this.points.push([o, Math.floor(i)]);
  }
  get floor() {
    return this.ledge ? this.ledge.y : 0;
  }
  get reach() {
    return this.half * this.s * 0.75;
  }
  clip(n, q) {
    const { body } = this, { D } = body;
    if (body.flat) return body.main(n, q);
    const has = D[n] || D.clips?.[n] || body.clips[n];
    if (n === 'run' && !has) return body.main('walk', { tempo: (D.walk.tempo || 1) * 2.4 });
    body.main(has ? n : 'idle', q);
  }
  go(mode, o = {}) {
    this.mode = mode;
    this.time = o.time ?? rand(3, 8);
    this.goal = o.goal;
    if (mode === 'walk' || mode === 'run' || mode === 'sleep') this.clip(mode);
    else if (mode === 'roar') this.clip('roar', { once: true, begin: 0 });
    else if (mode === 'jump' || mode === 'held') this.clip('run');
    else this.clip('idle', { still: mode !== 'idle' });
  }
  // Pixels per second. The clip and the speed belong together, so the feet do not slide.
  get pace() {
    const { D } = this.body, run = this.mode === 'run';
    return (run && D.run ? D.run.pace : D.walk.pace * (run ? 2.4 : 1)) * this.s;
  }
  say(seconds = 1.5) {
    this.word?.remove();
    clearTimeout(this.wordTimer);
    this.word = document.createElement('div');
    this.word.className = 'word';
    this.word.textContent = WORDS[this.kind][set.lang === 'id' ? 1 : 0];
    over.append(this.word);
    this.wordTimer = setTimeout(() => (this.word.remove(), (this.word = null)), seconds * 1000);
  }
  voice(volume = 0.35) {
    if (this.info.voice) sound(...this.info.voice, volume);
  }
  roar() {
    this.voice();
    this.say();
    this.go('roar', { time: this.body.flat ? 1.3 : 2.4 });
  }
  leap(to) {
    this.from = { x: this.x, y: this.y };
    this.to = to;
    this.face = Math.sign(to.x - this.x) || this.face;
    this.span = clamp(Math.hypot(to.x - this.x, to.y - this.y) / 900, 0.55, 1.1);
    this.ledge = null;
    this.go('jump', { time: this.span });
  }
  get follows() {
    return !state.quiet && !state.away && (set.follow === 'all' || (set.follow === 'one' && pets[0] === this));
  }
  get dozes() {
    return state.away || state.quiet;
  }
  decide() {
    const r = Math.random(), a = this.ledge ? this.ledge.a : 0, b = this.ledge ? this.ledge.b : W;
    if (this.dozes) return this.go('sleep', { time: 5 });
    if (state.music) return this.go('dance', { time: rand(6, 14) });
    if (r < 0.14 && !this.ledge) {
      const L = ledges().filter((l) => l.b - l.a > this.reach * 2 && Math.abs(clamp(this.x, l.a, l.b) - this.x) < 520 && l.y + this.tall < H);
      if (L.length) {
        const l = pick(L), m = Math.min(this.reach, (l.b - l.a) / 2);
        return this.leap({ x: clamp(this.x + rand(-200, 200), l.a + m, l.b - m), y: l.y, ledge: l });
      }
    }
    if (r < 0.2 && this.ledge) {
      this.ledge = null;
      this.vx = this.face * 120;
      this.vy = 420;
      return this.go('fall');
    }
    if (r < 0.3) {
      const prey = pets.find((p) => this.chases(p) && p.ledge?.id === this.ledge?.id && Math.abs(p.x - this.x) < 700 && ['idle', 'walk'].includes(p.mode));
      if (prey) {
        const away = Math.sign(prey.x - this.x) || 1;
        prey.go('run', { goal: away > 0 ? prey.right : prey.left, time: 9 });
        return this.go('run', { goal: clamp(prey.goal - away * (this.reach + prey.reach), this.left, this.right), time: 7 });
      }
    }
    if (r < 0.34) return this.roar();
    if (r < 0.66) return this.go('idle');
    this.go(r < 0.72 ? 'run' : 'walk', { goal: rand(Math.min(a + this.reach, b), Math.max(b - this.reach, a)), time: 25 });
  }
  chases(p) {
    if (p === this || p.info.hunter) return false;
    return this.info.hunter || (this.kind === 'dog' && ['cat', 'sheep', 'mine'].includes(p.kind)) || (this.kind === 'cat' && this.label !== p.label && p.kind === 'cat');
  }
  get left() {
    return (this.ledge ? this.ledge.a : 0) + this.reach;
  }
  get right() {
    return (this.ledge ? this.ledge.b : W) - this.reach;
  }
  get middle() {
    return this.ledge ? (this.ledge.a + this.ledge.b) / 2 : W / 2;
  }
  // The window it stands on may move, shrink, close or get covered.
  hold(all) {
    if (!this.ledge || this.mode === 'held') return;
    const w = windows.find((v) => v.id === this.ledge.id), dx = w && this.ledge.wx !== undefined ? w.x - this.ledge.wx : 0;
    const l = w && all.filter((v) => v.id === w.id).find((v) => this.x + dx >= v.a - 4 && this.x + dx <= v.b + 4);
    if (!l) {
      this.ledge = null;
      this.vx = this.vy = 0;
      return this.go('fall');
    }
    this.x += dx;
    if (this.goal !== undefined) this.goal += dx;
    this.y = l.y;
    this.ledge = { ...l, wx: w.x };
  }
  // Runs after the pointer, anywhere on the screen; the others run after the one in front.
  trail(d) {
    const i = pets.indexOf(this), front = set.follow === 'all' && i > 0 && pets[i - 1].mode === 'follow' ? pets[i - 1] : null;
    const tx = front ? front.x : clamp(cursor.x, 0, W), ty = front ? front.y : clamp(H - cursor.y - this.tall / 2, 0, H - this.tall);
    const dx = tx - this.x, dy = ty - this.y, far = Math.hypot(dx, dy), stop = front ? (this.reach + front.reach) * 1.1 : this.reach + 28;
    if (far > stop + (this.chasing ? 0 : 24)) {
      this.chasing = true;
      const speed = clamp((far - stop) * 2.4, 60, 620), go = Math.min(speed * d, far - stop);
      this.x += (dx / far) * go;
      this.y += (dy / far) * go;
      if (Math.abs(dx) > 12) this.face = Math.sign(dx);
      this.clip(speed > 150 ? 'run' : 'walk');
      this.still = 0;
    } else {
      this.chasing = false;
      if (!this.still) this.clip('idle', { still: true });
      const was = this.still || 0;
      this.still = was + d;
      if (was < 6 && this.still >= 6) this.clip('sleep');
    }
  }
  step(d) {
    this.time -= d;
    this.beat += d;
    let yaw = this.face * SIDE, lean = 0, bob = 0;
    const m = this.mode;
    if (this.follows && !BUSY.includes(m) && m !== 'follow') {
      this.ledge = null;
      this.still = 0;
      this.go('follow');
    }
    if (m === 'walk' || m === 'run') {
      const gap = this.goal - this.x;
      if (Math.abs(gap) < 6 || this.time < 0) this.go('idle');
      else {
        this.face = Math.sign(gap);
        yaw = this.face * SIDE;
        const turned = this.body.flat ? 1 : clamp((this.yaw * this.face) / SIDE, 0, 1); // walks on only as far as it has turned
        this.x += this.face * Math.min(Math.abs(gap), this.pace * d * turned);
      }
    } else if (m === 'follow') {
      if (!this.follows) {
        this.vx = this.vy = 0;
        this.go('fall');
      } else this.trail(d);
    } else if (m === 'remind') {
      yaw = nag.step(this, d);
    } else if (m === 'jump') {
      const k = clamp(1 - this.time / this.span, 0, 1), { from, to } = this;
      this.x = from.x + (to.x - from.x) * k;
      this.y = from.y + (to.y - from.y) * k + Math.sin(k * Math.PI) * 90;
      if (k >= 1) {
        const w = windows.find((v) => v.id === to.ledge.id);
        this.ledge = { ...to.ledge, wx: w?.x };
        this.go('idle', { time: 2 });
      }
    } else if (m === 'fall') {
      this.vy -= GRAVITY * d;
      const before = this.y;
      this.x += this.vx * d;
      this.y += this.vy * d;
      if (this.x < this.reach || this.x > W - this.reach) this.vx *= -0.4;
      this.x = clamp(this.x, Math.min(this.reach, W / 2), Math.max(W - this.reach, W / 2));
      const l = this.vy < 0 && ledges().filter((v) => v.y <= before && v.y >= this.y && this.x > v.a && this.x < v.b).sort((p, q) => q.y - p.y)[0];
      if (l || this.y <= 0) {
        if (this.vy < -900 && this.kind === 'dino') sound('thud', 2, 1, 0.2);
        this.y = l ? l.y : 0;
        this.ledge = l ? { ...l, wx: windows.find((v) => v.id === l.id)?.x } : null;
        this.squash = Math.min(0.16, -this.vy / 9000);
        this.vx = this.vy = 0;
        this.go('idle', { time: 1.5 });
        const inside = clamp(this.x, Math.min(this.left, this.middle), Math.max(this.right, this.middle));
        if (Math.abs(inside - this.x) > 6) this.go('walk', { goal: inside, time: 6 }); // half over the edge: step onto the window
      }
      lean = clamp(-this.vx / 4000, -0.3, 0.3);
    } else if (m === 'held') {
      lean = clamp((this.x - this.lastX) / d / -2500, -0.5, 0.5);
    } else if (m === 'dance') {
      const t = this.beat * Math.PI * 1.8; // about 108 beats a minute
      bob = Math.abs(Math.sin(t)) * this.tall * 0.07;
      lean = Math.sin(t) * 0.09;
      yaw = Math.sin(t / 4) * 0.9;
      if (this.body.flat) this.face = Math.sin(t / 4) < 0 ? -1 : 1;
      if (!state.music || this.time < 0) state.music && Math.random() < 0.8 ? this.go('dance', { time: rand(6, 14) }) : this.go('idle', { time: 1 });
    } else if (m === 'roar') {
      yaw = this.face * 0.75;
      if (this.time < 0) this.go('idle', { time: rand(1, 3) });
    } else if (m === 'sleep') {
      if (!this.dozes) this.go('idle', { time: rand(0.5, 3) });
    } else if (this.time < 0 || state.music || this.dozes) this.decide();

    if (![...BUSY, 'follow'].includes(this.mode)) this.y = this.floor;
    this.lastX = this.x;
    const k = Math.min(1, d * 7), { g, look, flat, paper } = this.body;
    if (paper) {
      // A picture has no legs: it rocks from side to side and hops a little.
      const t = this.beat * (['run', 'jump', 'held'].includes(this.mode) || this.chasing ? 15 : 9), going = ['walk', 'run', 'held'].includes(this.mode) || (this.mode === 'follow' && this.chasing) || (this.mode === 'remind' && nag.running);
      if (going) (lean += Math.sin(t) * 0.12), (bob += Math.abs(Math.sin(t)) * this.tall * 0.06);
      if (this.mode === 'sleep') lean = -this.face * 0.25;
    }
    this.yaw += (yaw - this.yaw) * k;
    this.lean += (lean - this.lean) * (paper ? Math.min(1, d * 18) : k);
    this.bob += (bob - this.bob) * Math.min(1, d * 20);
    this.squash = Math.max(0, (this.squash || 0) - d * 0.6);
    this.punch = Math.max(0, this.punch - d * 3);
    if (this.mode !== 'remind' && this.big !== 1) {
      this.big = Math.abs(this.big - 1) < 0.02 ? 1 : this.big + (1 - this.big) * Math.min(1, d * 6);
      this.body.large?.(this.big > 2);
    }

    // The head follows the pointer when it is near, and hangs down while asleep.
    const cx = cursor.x - this.x, cy = H - cursor.y - (this.y + this.tall * 0.8), near = Math.hypot(cx, cy) < 420 && ['idle', 'walk'].includes(this.mode);
    look[0] = near ? clamp((Math.sign(cx) !== this.face ? -this.face : 0) * 0.6, -0.6, 0.6) : 0;
    look[1] = this.mode === 'sleep' ? 0.75 : near ? clamp(-cy / 500, -0.4, 0.4) : 0;
    if (this.mode === 'sleep' && !flat) this.body.tempo = 0.35;
    this.body.advance(d);
    const hit = Math.sin(this.punch * Math.PI) * 0.13, s = this.s * (1 + hit); // a knock on the glass: towards the viewer and back
    g.position.set(this.x, this.y + this.bob + (flat ? 0 : 2), this.mode === 'remind' ? 14000 : (pets.indexOf(this) - pets.length / 2) * 300);
    g.rotation.set(0, flat ? 0 : this.yaw, this.lean, 'ZYX');
    g.scale.set(flat ? s * this.face : s, s * (1 - this.squash), flat ? 1 : s);
    const [fa, fb] = this.feet || [this.x, this.x + 1]; // under the feet only: that is where the window has a shape
    this.shadow.position.set((fa + fb) / 2, this.floor + 4, g.position.z - 140);
    this.shadow.scale.set(fb - fa + 24, 12 * set.size, 1);
    this.shadow.material.opacity = ['held', 'jump', 'follow'].includes(this.mode) || this.big > 1.5 ? 0 : 1 - clamp((this.y - this.floor) / 300, 0, 1);
    if (this.word) put(this.word, this.x, this.y + this.bob + this.tall);
  }
  // Narrow strips that follow the outline: the rest of the screen stays clickable.
  outline(out) {
    const pad = this.big > 1.5 ? 60 : this.mode === 'follow' ? 34 : 14, rect = (a, low, b, high) => {
      const x = Math.floor(clamp(a - pad, 0, W)), y = Math.floor(clamp(H - high - pad, 0, H)), r = { x, y, width: Math.ceil(clamp(b + pad, 0, W)) - x, height: Math.ceil(clamp(H - low + pad, 0, H)) - y };
      if (r.width > 0 && r.height > 0) out.push(r);
    };
    if (this.body.flat) {
      const [a, low, b, high] = this.body.box, s = this.s, l = this.face < 0 ? -b : a, r = this.face < 0 ? -a : b, y = this.y + this.bob, tilt = Math.abs(Math.sin(this.lean)) * high * s;
      this.feet = [this.x + l * s, this.x + r * s];
      return rect(this.x + l * s - tilt, y + low * s, this.x + r * s + tilt, y + high * s);
    }
    const strip = 18 * Math.max(1, Math.round(this.big)), cols = new Map(), low = this.y + this.tall * 0.12, feet = [Infinity, -Infinity];
    for (const [o, i] of this.points) {
      o.getVertexPosition(i, V).applyMatrix4(o.matrixWorld);
      if (V.y < low) (feet[0] = Math.min(feet[0], V.x)), (feet[1] = Math.max(feet[1], V.x));
      const c = Math.floor(V.x / strip), r = cols.get(c);
      if (!r) cols.set(c, [V.y, V.y]);
      else (r[0] = Math.min(r[0], V.y)), (r[1] = Math.max(r[1], V.y));
    }
    if (feet[1] > feet[0]) this.feet = this.feet ? this.feet.map((v, i) => v + (feet[i] - v) * 0.35) : feet;
    for (const [c, [a, b]] of cols) rect(c * strip, a, (c + 1) * strip, b);
  }
  // The highest point that is drawn now: a dinosaur that lifts its head is taller than its usual height.
  get top() {
    if (this.body.flat) return this.y + this.body.box[3] * this.s;
    let top = 0;
    for (const [o, i] of this.points) top = Math.max(top, o.getVertexPosition(i, V).applyMatrix4(o.matrixWorld).y);
    return top;
  }
  hit(x, y) {
    const r = [];
    this.outline(r);
    return r.some((q) => x >= q.x && x <= q.x + q.width && y >= q.y && y <= q.y + q.height);
  }
}

// Puts a speech bubble above a point, inside the screen, with its tail towards the point.
const put = (el, x, y) => {
  const w = el.offsetWidth, h = el.offsetHeight, left = clamp(x - w / 2, 6, Math.max(6, W - w - 6));
  el.style.left = left + 'px';
  el.style.top = clamp(H - y - h - 14, 6, H - h - 10) + 'px';
  el.style.setProperty('--tail', clamp(x - left, 22, w - 22) + 'px');
};

// A reminder: one pet comes to the pointer; ignored, it becomes a giant, knocks on the glass and cracks it.
const nag = {
  start(r) {
    nag.stop();
    const all = pets.filter((p) => p.mode !== 'held'), able = all.filter((p) => p.label === r.who);
    Object.assign(nag, { r, clock: 0, stage: 0, knocks: 0, wait: 0, top: 0, cracks: [], pet: pick(able.length ? able : all) });
    const b = (nag.bubble = document.createElement('div')), p = document.createElement('p');
    b.className = 'bubble';
    p.textContent = r.text;
    b.append(p);
    for (const how of ['done', 'snooze']) {
      const k = document.createElement('button');
      k.textContent = text(how);
      k.dataset.how = how;
      k.onclick = () => {
        const { pet } = nag;
        desk.answer(r.id, how);
        nag.stop();
        if (pet && how === 'done') pet.roar();
      };
      b.append(k);
    }
    over.append(b);
    const { pet } = nag;
    if (!pet) return put(b, W / 2, 20);
    pet.ledge = null;
    pet.go('remind');
    nag.goal = cursor.x > -1e3 ? cursor.x + (pet.x < cursor.x ? -190 : 190) : W / 2; // next to the pointer, not under it
    pet.voice();
  },
  stop() {
    const { pet } = nag;
    nag.bubble?.remove();
    for (const c of nag.cracks || []) {
      c.style.opacity = 0;
      setTimeout(() => c.remove(), 500);
    }
    nag.pet = nag.bubble = nag.r = null;
    nag.cracks = [];
    if (pet?.mode === 'remind') (pet.vx = pet.vy = 0), pet.go('fall');
  },
  // Somebody touched it: it shrinks and waits a little longer.
  soothe() {
    Object.assign(nag, { clock: 0, stage: 0, knocks: 0, wait: 0, top: 0, goal: nag.pet.x });
    nag.bubble.classList.remove('big');
    nag.pet.say(1);
    nag.pet.clip('idle', { still: true });
  },
  step(p, d) {
    nag.clock += d;
    const fast = nag.r.fast ? 0.28 : 1,
      aimed = nag.bubble.matches(':hover') && performance.now() - moved < 2500; // somebody is about to press a button: hold still
    if (nag.stage === 0 && !aimed && nag.clock > PATIENCE[0] * fast) {
      nag.stage = 1;
      nag.clock = 0;
      nag.goal = clamp(p.x, W * 0.3, W * 0.7);
      nag.bubble.classList.add('big');
    }
    // As high as a bit more than half of the screen, but never wider than most of it.
    const { D, width } = p.body, most = Math.min((H * 0.6) / (p.own * D.elev), (W * 0.62) / (p.own * (width || D.elev))), want = nag.stage ? most : 1;
    p.big += (want - p.big) * Math.min(1, d * (nag.stage ? 3.2 : 6));
    const room = Math.min(p.reach, W / 2), goal = clamp(nag.goal, room, W - room), gap = goal - p.x, speed = Math.max(170, p.body.D.run ? p.body.D.run.pace * p.own : 170) * (nag.stage ? 1.2 : 1);
    nag.running = Math.abs(gap) > 8 && !aimed;
    p.y += (0 - p.y) * Math.min(1, d * 9);
    if (nag.running) {
      p.face = Math.sign(gap);
      p.x += p.face * Math.min(Math.abs(gap), speed * d);
      p.clip(nag.stage ? 'walk' : 'run');
    } else if (!nag.stage) p.clip('idle', { still: true });
    else {
      const [rest] = p.body.giant || ['idle'];
      nag.wait -= d;
      if (nag.wait < 0) nag.knock(p, nag.clock > PATIENCE[1] * fast);
      else if (nag.wait < KNOCK - 1.6) p.clip(rest, { still: true });
    }
    p.body.large?.(p.big > 2);
    nag.top = Math.max(p.top, nag.top - d * 220); // up at once, down slowly: it does not flutter with the head
    if (!aimed) put(nag.bubble, p.x, nag.top);
    return nag.stage && !nag.running ? 0.3 * p.face : p.face * (nag.running ? SIDE : 0.6);
  },
  knock(p, hard) {
    nag.wait = KNOCK * (nag.r.fast ? 0.7 : 1);
    nag.knocks++;
    p.punch = 1;
    p.clip(p.body.giant?.[1] || 'roar', { once: true, begin: 0 });
    sound('thud', 2, 1, 0.7);
    if (nag.knocks % 2) p.voice(0.6);
    if (!hard || nag.cracks.length >= 5) return;
    const size = rand(230, 380), c = crack(size), side = nag.cracks.length % 2 ? 1 : -1;
    c.style.left = clamp(p.x + side * rand(0.4, 1) * Math.max(p.reach, 240) - size / 2, 0, W - size) + 'px';
    c.style.top = clamp(H - p.tall * rand(0.35, 1) - size / 2, 0, H - size) + 'px';
    over.prepend(c);
    nag.cracks.push(c);
  },
};

// ---- Who is there
const loading = {};
const make = (id) => {
  const mine = set.mine.find((m) => m.id === id);
  return mine ? photo(mine) : ANIMALS[id].kind === 'dino' ? creature(id) : sprite(id, ANIMALS[id]);
};
const sync = async () => {
  for (const id of new Set(pets.map((p) => p.label))) {
    const here = pets.filter((p) => p.label === id);
    for (const p of here.slice(set.pets[id] || 0)) {
      if (p === nag.pet) nag.pet = null;
      if (p === held) held = down = null;
      p.leave();
    }
  }
  for (const [id, n] of Object.entries(set.pets)) {
    for (let i = pets.filter((p) => p.label === id).length + (loading[id] || 0); i < n; i++) {
      loading[id] = (loading[id] || 0) + 1;
      make(id)
        .then((body) => pets.filter((p) => p.label === id).length < (set.pets[id] || 0) && pets.push(new Pet(id, body)))
        .catch((e) => console.error('pet', id, e))
        .finally(() => loading[id]--);
    }
  }
};

// ---- Stickers
const pin = () => {
  for (const el of [...board.children]) if (!set.stickers.some((s) => s.id === el.dataset.id)) el.remove();
  for (const s of set.stickers) {
    let el = [...board.children].find((c) => c.dataset.id === s.id);
    if (!el) {
      el = new Image();
      el.dataset.id = s.id;
      el.src = `pictures/${s.file}`;
      el.draggable = false;
      board.append(el);
    }
    if (carried?.el === el) continue;
    el.style.left = s.x * W + 'px';
    el.style.top = s.y * H + 'px';
    el.style.width = s.w + 'px';
  }
};
let carried = null, wheel;
const keep = (el) => desk.moveSticker(el.dataset.id, { x: parseFloat(el.style.left) / W, y: parseFloat(el.style.top) / H, w: parseFloat(el.style.width) });

// ---- News from the main program
desk.on('area', (a) => (area = a));
desk.on('settings', (v) => {
  const grown = v.size !== set.size;
  set = v;
  if (grown) for (const p of pets) p.resize();
  if (!set.climb) for (const p of pets) p.ledge && p.hold([]);
  sync();
  pin();
});
desk.on('state', (v) => Object.assign(state, v));
desk.on('windows', (v) => {
  windows = v;
  const all = ledges();
  for (const p of pets) p.hold(all);
});
desk.on('cursor', (p) => ((cursor = p), (moved = performance.now())));
desk.on('remind', (r) => nag.start(r));
desk.on('unremind', () => nag.stop());
desk.on('call', () => {
  pets.forEach((p, i) => {
    if (BUSY.includes(p.mode) || p.mode === 'follow') return;
    if (p.ledge) (p.ledge = null), p.go('fall');
    else p.go('run', { goal: clamp(W / 2 + (i - (pets.length - 1) / 2) * Math.min(170 * set.size, (W * 0.9) / pets.length), p.reach, W - p.reach), time: 20 });
  });
});

// ---- The mouse: click = pet it, drag = pick it up and throw it, right click = menu.
let held = null, down = null;
const petAt = (e) => (e.target.closest?.('.bubble') ? null : [...pets].reverse().sort((a, b) => (b.mode === 'remind') - (a.mode === 'remind')).find((q) => q.hit(e.clientX, e.clientY)));
addEventListener('pointerdown', (e) => {
  const p = petAt(e), el = !p && e.target.closest?.('#stickers img');
  if (e.button === 2) return p ? desk.menu('pet', p.label) : el && desk.menu('sticker', el.dataset.id);
  if (e.button || !(p || el)) return;
  document.body.setPointerCapture(e.pointerId);
  if (el) return void (carried = { el, dx: parseFloat(el.style.left) - e.clientX, dy: parseFloat(el.style.top) - e.clientY });
  down = { p, x: e.clientX, y: e.clientY, dx: p.x - e.clientX, dy: p.y - (H - e.clientY), trail: [] };
});
let last = '', since = 0;
addEventListener('pointermove', (e) => {
  // It also fires once when something moves under a pointer that stands still: only two different places shortly after each other count.
  const here = `${e.screenX},${e.screenY}`, now = performance.now();
  if (here !== last && now - since < 400) moved = now;
  last = here;
  since = now;
  if (carried) {
    carried.el.style.left = clamp(e.clientX + carried.dx, 0, W) + 'px';
    carried.el.style.top = clamp(e.clientY + carried.dy, 0, H) + 'px';
  }
  if (!down || down.p.mode === 'remind') return;
  if (!held && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) {
    held = down.p;
    held.ledge = null;
    held.go('held');
  }
  if (!held) return;
  held.x = clamp(e.clientX + down.dx, 0, W);
  held.y = Math.max(0, H - e.clientY + down.dy);
  down.trail.push([performance.now(), held.x, held.y]);
  if (down.trail.length > 6) down.trail.shift();
});
const drop = () => {
  if (carried) keep(carried.el);
  if (held) {
    const [a, b] = [down.trail[0], down.trail.at(-1)], t = a && b ? (b[0] - a[0]) / 1000 : 0, fresh = b && performance.now() - b[0] < 90;
    held.vx = t && fresh ? clamp((b[1] - a[1]) / t, -1600, 1600) : 0;
    held.vy = t && fresh ? clamp((b[2] - a[2]) / t, -1600, 1600) : 0;
    held.go('fall');
  } else if (down?.p.mode === 'remind') nag.soothe();
  else if (down?.p.mode === 'follow') down.p.voice(), down.p.say();
  else if (down && !['fall', 'jump'].includes(down.p.mode)) down.p.roar();
  held = down = carried = null;
};
addEventListener('pointerup', (e) => e.button === 0 && drop());
addEventListener('pointercancel', drop);
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('wheel', (e) => {
  const el = e.target.closest?.('#stickers img');
  if (!el) return;
  el.style.width = clamp(parseFloat(el.style.width) * (e.deltaY < 0 ? 1.08 : 0.93), 40, 1200) + 'px';
  clearTimeout(wheel);
  wheel = setTimeout(() => keep(el), 300);
});

const boxOf = (el, pad = 2) => {
  const b = el.getBoundingClientRect(), x = Math.max(0, Math.floor(b.left - pad)), y = Math.max(0, Math.floor(b.top - pad));
  return { x, y, width: Math.min(W, Math.ceil(b.right + pad)) - x, height: Math.min(H, Math.ceil(b.bottom + pad)) - y };
};
const solid = (r) => r.width > 0 && r.height > 0;

addEventListener('resize', fit);
fit();
let before = performance.now(), shaped = 0, key = '';
const frame = (now) => {
  // 30 pictures a second, 15 when everybody stands still, 8 while they sleep. The timer lets the screen rest in between.
  const covered = state.hidden || windows.at(-1)?.full, lively = nag.r || held || carried, fast = lively || pets.some((p) => p.mode === 'follow' && p.chasing);
  const gap = covered || !(pets.length || set.stickers.length || nag.r) ? 500 : lively ? 33 : pets.every((p) => p.mode === 'sleep') ? 125 : pets.every((p) => ['idle', 'sleep'].includes(p.mode) || (p.mode === 'follow' && !p.chasing)) ? 66 : 33;
  setTimeout(() => requestAnimationFrame(frame), gap - 4);
  if (covered) return void (before = now);
  const d = Math.min(0.13, (now - before) / 1000);
  before = now;
  for (const p of pets) p.step(d);
  renderer.render(scene, cam);
  if (now - shaped > (fast ? 30 : 90)) {
    shaped = now;
    let hit = [], draw = [...over.querySelectorAll('.word, .crack')].map((el) => boxOf(el, 10));
    if (held || carried) hit = [{ x: 0, y: 0, width: W, height: H }]; // while carried it moves too fast to follow
    else {
      for (const p of pets) p.outline(hit);
      for (const el of board.children) hit.push(boxOf(el));
      if (nag.bubble) hit.push(boxOf(nag.bubble, 14));
    }
    hit = hit.filter(solid);
    draw = draw.filter(solid);
    const k = JSON.stringify([hit, draw]);
    if (k !== key) desk.shape(hit, draw), (key = k);
  }
};
requestAnimationFrame(frame);
window.pd = { pets, state, nag, ledges, scene, cam, renderer, make, get set() { return set; } };
desk.ready();
