// A 3D animal: loads the model, blends its clips, turns its head and swings its tail.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Neck bones that turn the head: [head bone, how many bones below it help, tail bones for a model whose standing pose does not move].
const LIFE = {
  rexb: ['DEF-head', 4],
  raptor: ['Head_', 3],
  trice: ['head', 1],
  stego: ['Head_', 4],
  galli: ['bip_spine_2', 1, ['Bone010', 'Bone012', 'Bone013', 'Bone014', 'Bone015', 'Bone016']],
  pachy: ['Head_', 3],
  dilo: ['head', 2],
  carno: ['head', 2],
  styraco: ['head', 1],
  spino: ['head', 2],
  edmonto: ['head', 2],
  therizino: ['head', 2],
};
// elev = height in metres. pace = metres per second, tempo = clip speed that keeps the feet from sliding.
// clips = generic name -> clip name inside the file. tint = [brightness, saturation]. wet = roughness multiplier.
const DATA = {
  rexb: {
    elev: 5.2,
    clips: { idle: '01_Idle' },
    cut: { bite: ['04_Attack', 1.04, 2.5], roar: ['04_Attack', 0.35, 1.06] },
    bite: { clips: 'bite', tempo: 1.7 },
    roar: { clips: 'roar', tempo: 0.55, pingpong: 1, gape: 0.42 },
    walk: { clips: '02_Walk', tempo: 1, pace: 1.4 },
    run: { clips: '03_Run', tempo: 1, pace: 6 },
    head: 'DEF-head',
    jaw: 'DEF-jaw',
    tint: [1.15, 0.95],
    wet: 0.62,
  },
  raptor: {
    elev: 1.78,
    clips: { idle: 'Idle_01', roar: 'Roar_02' },
    walk: { clips: 'Walk', tempo: 0.85, pace: 1.6 },
    run: { clips: 'Sprint', tempo: 1.7, pace: 5.5 },
    head: 'Head_',
    jaw: 'Jaw_1',
    tint: [0.8, 0.3],
    wet: 0.5,
  },
  trice: {
    elev: 2.9,
    clips: { idle: 'idle', roar: 'roar' },
    walk: { clips: 'walk', tempo: 1.2, pace: 0.94 },
    run: { clips: 'run', tempo: 1, pace: 7.1 },
    head: 'head',
    tint: [1.1, 0.8],
    wet: 0.55,
  },
  stego: {
    elev: 3.7,
    clips: { idle: 'IdleB', roar: 'Roar', tail: 'TailWhip' },
    walk: { clips: 'Walk', tempo: 1, pace: 1.4 },
    head: 'Head_09',
    tint: [1, 0.7],
    wet: 0.55,
  },
  galli: {
    elev: 2.2,
    idle: { clips: 'ArmatureAction', tempo: 0 },
    walk: { clips: 'ArmatureAction', tempo: 1, pace: 1.6 },
    run: { clips: 'ArmatureAction', tempo: 3.1, pace: 5 },
    head: 'bip_head',
    tint: [1, 0.8],
    wet: 0.55,
  },
  pachy: {
    elev: 1.9,
    clips: { idle: 'IdleA', loaded: 'Ready', roar: 'Roar', headbutt: 'Headbutt' },
    walk: { clips: 'Walk', tempo: 1.2, pace: 0.98 },
    run: { clips: 'Charge', tempo: 1.6, pace: 4.65 },
    head: 'Head_09',
    tint: [0.95, 0.7],
    wet: 0.55,
  },
  dilo: {
    elev: 2.3,
    clips: { idle: 'idle', roar: 'roar', chomp: 'bite' },
    walk: { clips: 'walk', tempo: 1, pace: 1.43 },
    run: { clips: 'run', tempo: 0.9, pace: 7.1 },
    head: 'head',
    jaw: 'jaw',
    tint: [1.15, 0.8],
    wet: 0.5,
  },
  carno: {
    elev: 3,
    clips: { idle: 'idle', roar: 'roar', chomp: 'bite' },
    walk: { clips: 'walk', tempo: 1, pace: 1.65 },
    run: { clips: 'run', tempo: 1, pace: 9.6 },
    head: 'head',
    jaw: 'jaw',
    tint: [2, 0.9],
    wet: 0.5,
  },
  styraco: {
    elev: 2.85,
    clips: { idle: 'idle', roar: 'roar' },
    walk: { clips: 'walk', tempo: 1.3, pace: 0.67 },
    run: { clips: 'run', tempo: 1, pace: 4.7 },
    head: 'head',
    tint: [1.05, 0.8],
    wet: 0.6,
  },
  spino: {
    elev: 5.6,
    clips: { idle: 'idle', roar: 'roar', bite: 'bite' },
    walk: { clips: 'walk', tempo: 1, pace: 2.36 },
    run: { clips: 'run', tempo: 1, pace: 11.3 },
    head: 'head',
    jaw: 'jaw',
    tint: [1, 0.62],
    wet: 0.5,
  },
  edmonto: {
    elev: 4,
    clips: { idle: 'idle', roar: 'roar' },
    walk: { clips: 'walk', tempo: 1.3, pace: 1.29 },
    run: { clips: 'run', tempo: 1, pace: 9.2 },
    head: 'head',
    tint: [1.05, 0.8],
    wet: 0.6,
  },
  therizino: {
    elev: 6.3,
    clips: { idle: 'idle', roar: 'roar' },
    walk: { clips: 'walk', tempo: 0.7, pace: 1.35 },
    run: { clips: 'run', tempo: 0.62, pace: 5.7 },
    head: 'head',
    tint: [1.6, 1],
    wet: 0.65,
  },
};
const cache = {};
// The graphics card keeps its own copy of every picture: drop ours as soon as it has been sent, that saves about a gigabyte.
const release = (glb) => {
  const L = new Map();
  glb.scene.traverse((o) => {
    for (const m of [o.material].flat())
      for (const k in m) {
        const t = m[k];
        if (!t?.isTexture || !(t.source.data instanceof ImageBitmap)) continue;
        if (!L.has(t.source)) L.set(t.source, new Set());
        L.get(t.source).add(t);
      }
  });
  for (const [s, all] of L)
    for (const t of all)
      t.onUpdate = () => {
        t.onUpdate = null;
        all.delete(t);
        if (!all.size) s.data.close();
      };
  return glb;
};
const load = (label) => (cache[label] ||= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`models/${label}.glb`).then(release));

const polish = (m, label, D) => {
  if (m.userData.polish) return;
  if (/ornea/.test(m.name)) {
    m.userData.polish = 1;
    m.roughness = 0.05;
    m.transparent = true;
    m.opacity = 0.14;
    m.depthWrite = false;
    return;
  }
  m.userData.polish = 1;
  m.roughness = 1;
  m.metalness = 0;
  m.envMapIntensity = 0.8;
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
      float gray = dot(diffuseColor.rgb, vec3(.3,.59,.11)); diffuseColor.rgb = mix(vec3(gray)*vec3(1.02,1.,.88), diffuseColor.rgb, ${D.tint[1].toFixed(2)}) * ${D.tint[0].toFixed(2)};`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor * ${D.wet.toFixed(2)} + .12, .2, 1.);`,
      );
  };
  m.customProgramCacheKey = () => label;
}; // onBeforeCompile has the same source for every animal; without this key three.js would reuse the first animal's shader.

// Vertices without a normal produce NaN pixels, which bloom spreads into black squares.
const fixNormals = (g) => {
  if (g.userData.repaired) return;
  g.userData.repaired = true;
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++)
    if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.01)) {
      n.setXYZ(i, 0, 1, 0);
      n.needsUpdate = true;
    }
};

export const creature = async (label) => {
  const D = DATA[label],
    glb = await load(label),
    content = clone(glb.scene),
    g = new THREE.Group(),
    spin = new THREE.Group();
  g.add(spin);
  spin.add(content);
  spin.rotation.y = D.spin || 0;
  const bone = {};
  content.traverse((o) => {
    bone[o.name] = o;
    if (!o.isMesh) return;
    fixNormals(o.geometry);
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
    polish(o.material, label, D);
  });
  const K = D.clips || {},
    seek = (k) => k && Object.entries(bone).find(([n]) => n.startsWith(k))?.[1],
    mix = new THREE.AnimationMixer(content),
    clips = {};
  for (const c of [
    ...glb.animations,
    ...Object.entries(D.cut || {}).map(([n, [origin, a, b]]) =>
      THREE.AnimationUtils.subclip(
        glb.animations.find((c) => c.name === origin),
        n,
        a * 60,
        b * 60,
        60,
      ),
    ),
  ]) {
    const a = mix.clipAction(c);
    a.play();
    a.setEffectiveWeight(0);
    clips[c.name] = a;
  }
  const nm = (n) => D[n]?.clips || K[n] || n,
    idle = nm('idle');
  if (clips[idle]) {
    clips[idle].setEffectiveWeight(1);
    mix.update(0);
  }
  content.updateMatrixWorld(true);
  const uk = new THREE.Box3().setFromObject(content, true).getSize(new THREE.Vector3());
  content.scale.multiplyScalar(D.elev / uk.y);
  const weight = Object.fromEntries(Object.keys(clips).map((k) => [k, 0]));
  let goal = { [idle]: 1 },
    speed = 4;
  const o = {
    g,
    D,
    clips,
    bone,
    head: seek(D.head),
    jaw: seek(D.jaw),
    tempo: D.idle?.tempo ?? 1,
    motion: 'idle',
    // main(name, {once, tempo, begin, cut}): cut = switch instantly.
    main(n, q = {}) {
      if (o.motion === n && !q.begin && q.begin !== 0) return;
      o.motion = n;
      speed = q.cut ? 1e3 : q.speed || 4;
      o.tempo = q.tempo ?? D[n]?.tempo ?? 1;
      goal = { [nm(n)]: 1 };
      for (const k in goal) {
        const a = clips[k];
        a.setLoop(q.once ? THREE.LoopOnce : D[n]?.pingpong ? THREE.LoopPingPong : THREE.LoopRepeat, q.once ? 1 : Infinity);
        a.clampWhenFinished = true;
        a.paused = false;
        a.enabled = true;
        if (q.begin !== undefined) a.time = q.begin;
      }
    },
    advance(d) {
      unbend();
      for (const k in clips) {
        weight[k] += ((goal[k] || 0) - weight[k]) * Math.min(1, speed * d);
        clips[k].enabled = weight[k] > 0.001;
        clips[k].setEffectiveWeight(weight[k]);
        if (goal[k]) clips[k].timeScale = o.tempo;
      }
      spin.position.y = D.y || 0;
      spin.position.z = D.z || 0;
      mix.update(d);
      if (D.roar?.gape) gapeJaw(d);
      if (o.lively) bend(d);
      o.after?.();
    },
    clock: () => Math.max(...Object.keys(goal).map((k) => clips[k].time)),
    headPos: (v = new THREE.Vector3()) => (o.head ? o.head.getWorldPosition(v) : null),
  };
  // This clip set has no roar: open the jaw wider, rotating around the animal's side axis.
  let ng = 0;
  const qa = new THREE.Quaternion(),
    qb = new THREE.Quaternion(),
    qc = new THREE.Quaternion(),
    sb = new THREE.Vector3(),
    sc = new THREE.Vector3();
  // On top of the clips: the head turns to o.look = [yaw, pitch] (radians, + = left, down) and the tail swings.
  o.look = [0, 0];
  o.lively = false;
  const [hn, hk, tn] = LIFE[label] || [],
    neck = [],
    tail = (tn || []).map(seek).filter(Boolean),
    bent = [],
    now = [0, 0];
  for (let b = seek(hn), i = 0; b?.isBone && i <= hk; b = b.parent, i++) neck.unshift(b);
  let life = Math.random() * 50;
  const unbend = () => {
    for (const [b, q] of bent) b.quaternion.copy(q);
    bent.length = 0;
  };
  // How far the head is turned [sideways, tilted] compared with its rest pose, in the animal's own space.
  const MAX_TURN = 0.62,
    ahead = new THREE.Vector3(),
    rest = new THREE.Quaternion();
  // The rest pose is the average of the idle clip, taken before the animal ever moves.
  if (neck.length && clips[idle]) {
    const n = 12,
      sum = new THREE.Vector4();
    for (let i = 0; i < n; i++) {
      clips[idle].time = (clips[idle].getClip().duration * i) / n;
      mix.update(0);
      g.updateMatrixWorld(true);
      neck.at(-1).getWorldQuaternion(qb);
      const w = sum.x * qb.x + sum.y * qb.y + sum.z * qb.z + sum.w * qb.w < 0 ? -1 : 1;
      sum.set(sum.x + qb.x * w, sum.y + qb.y * w, sum.z + qb.z * w, sum.w + qb.w * w);
    }
    clips[idle].time = 0;
    rest.set(sum.x, sum.y, sum.z, sum.w).normalize().invert();
  }
  const headTurn = () => {
    const b = neck.at(-1);
    if (!b) return [0, 0];
    o.g.getWorldQuaternion(qa);
    b.updateWorldMatrix(true, false);
    b.getWorldQuaternion(qb).premultiply(qa.clone().invert());
    qb.multiply(rest);
    ahead.set(0, 0, 1).applyQuaternion(qb);
    sb.set(1, 0, 0).applyQuaternion(qb);
    const r = [Math.atan2(ahead.x, ahead.z), Math.asin(clamp(sb.y, -1, 1))];
    ahead.applyQuaternion(qa);
    return r;
  };
  const turnBone = (b, yaw, pitch) => {
    bent.push([b, b.quaternion.clone()]);
    o.g.getWorldQuaternion(qa);
    b.parent.getWorldQuaternion(qb).invert();
    sb.set(0, 1, 0).applyQuaternion(qa).applyQuaternion(qb).normalize();
    sc.set(1, 0, 0).applyQuaternion(qa).applyQuaternion(qb).normalize();
    b.quaternion.premultiply(qc.setFromAxisAngle(sb, yaw)).premultiply(qc.setFromAxisAngle(sc, pitch));
  };
  const bend = (d) => {
    life += d;
    const k = Math.min(1, d * 1.8),
      still = tail.length && o.motion === 'idle';
    now[0] += (o.look[0] - now[0]) * k;
    now[1] += (o.look[1] - now[1]) * k;
    const yaw = now[0] + (still ? 0.05 * Math.sin(life * 0.6) : 0),
      pitch = now[1] + (still ? 0.045 * Math.sin(life * 1.3) : 0);
    // The clip itself may already turn the head: the sum stays within what a neck can do, and the head stays level.
    const [y0] = headTurn(),
      y1 = clamp(yaw, Math.min(0, -MAX_TURN - y0), Math.max(0, MAX_TURN - y0));
    if (Math.abs(y1) + Math.abs(pitch) > 0.01) for (const b of neck) turnBone(b, y1 / neck.length, pitch / neck.length);
    if (neck.length) {
      const [, r] = headTurn(),
        e = r - clamp(r, -0.05, 0.05);
      if (Math.abs(e) > 0.01) {
        const b = neck.at(-1);
        bent.push([b, b.quaternion.clone()]);
        b.parent.getWorldQuaternion(qb).invert();
        sb.copy(ahead).applyQuaternion(qb).normalize();
        b.quaternion.premultiply(qc.setFromAxisAngle(sb, -e));
      }
    }
    if (still) tail.forEach((b, i) => turnBone(b, 0.07 * Math.sin(life * 0.9 - i * 0.55), 0.02 * Math.sin(life * 0.7 - i * 0.4)));
  };
  const gapeJaw = (d) => {
    ng += ((o.motion === 'roar' ? 1 : 0) - ng) * Math.min(1, d * 5);
    if (ng < 0.01 || !o.jaw) return;
    o.g.updateMatrixWorld(true);
    sb.set(1, 0, 0).applyQuaternion(o.g.getWorldQuaternion(qa));
    o.jaw.parent.getWorldQuaternion(qb).invert();
    sb.applyQuaternion(qb).normalize();
    o.jaw.quaternion.premultiply(qa.setFromAxisAngle(sb, ng * D.roar.gape));
  };
  o.advance(1);
  return o;
};
