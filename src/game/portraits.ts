import * as THREE from 'three';
import { createModel } from './model';
import { isBeastMount, UNIT_SPECS, type Team, type UnitType } from './units';

// Shared offscreen studio photo booth that captures REAL 3D bust/face portraits
// for every warrior directly from `createModel(type, team)` — only 1 WebGL context total!
const W = 228;
const H = 184;

const cache = new Map<string, string>();
const queue: Array<{ key: string; type: UnitType; team: Team }> = [];
const queued = new Set<string>();
const listeners = new Map<string, Set<(url: string) => void>>();

let renderer: THREE.WebGLRenderer | null | undefined = undefined;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let rafId = 0;

function ensureBooth(): boolean {
  if (renderer !== undefined) return renderer !== null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const gl = (canvas.getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true })
      || canvas.getContext('webgl', { alpha: true, antialias: true, preserveDrawingBuffer: true })) as WebGLRenderingContext | null;
    if (!gl) {
      renderer = null;
      return false;
    }
    const r = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true, preserveDrawingBuffer: true });
    r.setPixelRatio(1);
    r.setSize(W, H, false);
    r.setClearColor(0x000000, 0);
    r.outputColorSpace = THREE.SRGBColorSpace;
    renderer = r;

    scene = new THREE.Scene();
    const hemi = new THREE.HemisphereLight(0xe6f4ff, 0x4b5c73, 1.5);
    const key = new THREE.DirectionalLight(0xfff5e0, 2.2);
    key.position.set(2.8, 3.6, 5.2);
    const fill = new THREE.DirectionalLight(0xaad8ff, 0.95);
    fill.position.set(-3.2, 1.8, 3.0);
    const rim = new THREE.DirectionalLight(0xffffff, 0.85);
    rim.position.set(-1.5, 3.4, -4.0);
    scene.add(hemi, key, fill, rim);

    camera = new THREE.PerspectiveCamera(28, W / H, 0.05, 50);
    return true;
  } catch {
    renderer = null;
    return false;
  }
}

const tmpBox = new THREE.Box3();
const tmpCenter = new THREE.Vector3();
const tmpSize = new THREE.Vector3();

function capture(type: UnitType, team: Team): string | null {
  if (!ensureBooth() || !renderer || !scene || !camera) return null;
  const spec = UNIT_SPECS[type];
  const m = createModel(type, team);
  // Heroic slight 3/4 turn so helmet, plume, mask, eyes, horns & shoulders pop!
  const isSiege = !!spec.siege;
  const isBeast = isBeastMount(spec.mount);
  const isElephant = type === 'elephant';
  const isHorseMount = spec.mount === 'horse';

  m.root.rotation.y = isSiege ? -0.58 : isBeast || isElephant ? -0.34 : -0.22;
  // Slightly lower arms so weapons/shields don't block the actual face
  if (!isSiege && !isBeast) {
    m.R.shoulder.rotation.set(0.32, 0.1, -0.34);
    m.L.shoulder.rotation.set(0.28, -0.1, 0.36);
    if (m.off) m.off.visible = false;
    if (m.main && !isHorseMount) m.main.visible = false;
  }
  scene.add(m.root);
  m.root.updateMatrixWorld(true);

  if (isSiege && m.siege) {
    tmpBox.setFromObject(m.siege.group);
    tmpBox.getCenter(tmpCenter);
    tmpBox.getSize(tmpSize);
    const radius = Math.max(tmpSize.x, tmpSize.y, tmpSize.z) * 0.66;
    const dist = radius / Math.tan((camera.fov * Math.PI) / 360) * 1.18;
    camera.position.set(tmpCenter.x, tmpCenter.y + tmpSize.y * 0.22, tmpCenter.z + dist);
    camera.lookAt(tmpCenter.x, tmpCenter.y, tmpCenter.z);
  } else if (isBeast && m.mount?.head) {
    tmpBox.setFromObject(m.mount.head);
    tmpBox.getCenter(tmpCenter);
    tmpBox.getSize(tmpSize);
    const d = Math.max(tmpSize.x, tmpSize.y, tmpSize.z) * (type === 'dragon' ? 2.25 : 2.35);
    camera.position.set(tmpCenter.x + 0.1, tmpCenter.y + 0.12, tmpCenter.z + d);
    camera.lookAt(tmpCenter.x, tmpCenter.y - 0.04, tmpCenter.z);
  } else if (isElephant && m.mount?.head) {
    tmpBox.setFromObject(m.mount.head);
    tmpBox.getCenter(tmpCenter);
    tmpBox.getSize(tmpSize);
    const d = Math.max(tmpSize.x, tmpSize.y) * 2.35;
    camera.position.set(tmpCenter.x, tmpCenter.y + 0.08, tmpCenter.z + d);
    camera.lookAt(tmpCenter.x, tmpCenter.y - 0.12, tmpCenter.z);
  } else {
    // Frame the ACTUAL 3D warrior head, face, helmet, horns/plume & upper shoulders!
    tmpBox.setFromObject(m.head);
    tmpBox.getCenter(tmpCenter);
    tmpBox.getSize(tmpSize);
    const s = spec.scale;
    // Include upper shoulders in framing below chin
    const bustCenterY = tmpCenter.y - 0.11 * s;
    const halfH = Math.max(0.32 * s, (tmpBox.max.y - bustCenterY) * 1.12);
    const dist = halfH / Math.tan((camera.fov * Math.PI) / 360);
    camera.position.set(tmpCenter.x, bustCenterY + 0.04 * s, tmpCenter.z + dist * 1.06);
    camera.lookAt(tmpCenter.x, bustCenterY, tmpCenter.z);
  }

  renderer.render(scene, camera);
  let url: string | null = null;
  try {
    url = renderer.domElement.toDataURL('image/webp', 0.9);
    if (!url.startsWith('data:image/webp')) url = renderer.domElement.toDataURL('image/png');
  } catch {
    url = null;
  }

  scene.remove(m.root);
  return url;
}

function pump() {
  rafId = 0;
  // Render up to 3 portraits per frame for instant appearance without UI jank
  let count = 0;
  while (queue.length > 0 && count < 3) {
    const job = queue.shift()!;
    queued.delete(job.key);
    const url = capture(job.type, job.team);
    if (url) {
      cache.set(job.key, url);
      const subs = listeners.get(job.key);
      if (subs) {
        for (const cb of subs) cb(url);
        listeners.delete(job.key);
      }
    }
    count++;
  }
  if (queue.length > 0) rafId = requestAnimationFrame(pump);
}

export function getCachedPortrait(type: UnitType, team: Team): string | null {
  return cache.get(`${type}:${team}`) ?? null;
}

export function requestPortrait(type: UnitType, team: Team, cb: (url: string) => void): () => void {
  const key = `${type}:${team}`;
  const hit = cache.get(key);
  if (hit) {
    cb(hit);
    return () => {};
  }
  let set = listeners.get(key);
  if (!set) {
    set = new Set();
    listeners.set(key, set);
  }
  set.add(cb);
  if (!queued.has(key)) {
    queued.add(key);
    queue.push({ key, type, team });
    if (!rafId) rafId = requestAnimationFrame(pump);
  }
  return () => {
    const s = listeners.get(key);
    if (s) {
      s.delete(cb);
      if (s.size === 0) listeners.delete(key);
    }
  };
}
