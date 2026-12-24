import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CanvasView } from './CanvasView';
import { createEnvironment, softSpot } from './environment';
import { SoundFX } from './SoundFX';
import { Effects } from './effects';
import { Soldier, type BloodTone, type Blow, type Burst, type PlayerInput, type World } from './Soldier';
import { Debris } from './physics';
import { clamp, type Intersection, random, vec, Y, Z } from './contact';
import { missile } from './armory';
import { type Clip } from './motion';
import {
  army, type ArenaId, type Gear, isMountZone, type MountZone, type Projectile, type SoundKind, type Team, type UnitType, type Weapon, type Zone,
  MAX_ARMY, MOUNT_ZONES, PRESETS, SHOTS, UNIT_SPECS, UNIT_TYPES, WEAPONS, ZONES,
} from './units';

export type Mode = 'showcase' | 'duel' | 'battle';
export type Tool = 'wound' | 'sever' | 'kick' | 'arrow';
export type View = 'overview' | 'ground' | 'follow';
export type Outcome = Team | 'draw';
export type PlacementTool = 'place' | 'orbit';

interface Flight {
  object: THREE.Group;
  velocity: THREE.Vector3;
  team: Team;
  kind: Projectile;
  damage: number;
  penetration: number;
  splash?: number;
  fromPlayer?: boolean;
  age: number;
}

export interface CombatPopup {
  id: number;
  x: number;
  y: number;
  text: string;
  kind: 'normal' | 'headshot' | 'crit' | 'block' | 'parry';
  progress: number;
}

const goal = vec(), offset = vec(), axis = vec(), to = vec(), ray = vec();
const chasePos = vec(), chaseLook = vec(), projVec = vec();
const centerNdc = new THREE.Vector2(0, 0);
const groundPlane = new THREE.Plane(Y, 0);
const hitPoint = vec();
const timestep = 1 / 60;

function createRenderer() {
  const canvas = document.createElement('canvas');
  const options: WebGLContextAttributes = { antialias: true, powerPreference: 'high-performance' };
  const context = (canvas.getContext('webgl2', options) || canvas.getContext('webgl', options)) as WebGLRenderingContext | null;
  const ext = context?.getExtension('WEBGL_debug_renderer_info');
  const adapter: string = context && ext ? context.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
  if (!context || /swiftshader|llvmpipe|software rasterizer|microsoft basic render/i.test(adapter)) {
    context?.getExtension('WEBGL_lose_context')?.loseContext();
    return new CanvasView();
  }
  const renderer = new THREE.WebGLRenderer({ canvas, context, ...options });
  renderer.setPixelRatio(Math.min(1.75, window.devicePixelRatio));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  return renderer;
}

function gearForProjectile(shot: Projectile): Gear {
  switch (shot) {
    case 'arrow': return 'bow';
    case 'bolt': return 'crossbow';
    case 'ball': return 'musket';
    case 'fireball': return 'staff';
    case 'dragonFlame': return 'dragonBreath';
    case 'hex': return 'hexStaff';
    case 'bullet': return 'enfield';
    case 'plasma': return 'plasmaRifle';
    case 'boulder': return 'catapultArm';
    case 'harpoon': return 'ballistaBow';
    case 'cannonball': return 'cannonBarrel';
    case 'grenade': return 'handGrenade';
    case 'stone': return 'slingStone';
    case 'boomerang': return 'boomerangBlade';
    case 'flame': return 'flamethrowerGun';
    default: return 'arming';
  }
}

function unitSpacing(type: UnitType): number {
  const sp = UNIT_SPECS[type];
  if (sp.mount === 'dragon') return 3.6;
  if (sp.mount === 'elephant') return 2.95;
  if (sp.siege) return 2.55;
  if (sp.mount === 'horse') return 1.85;
  if (sp.scale >= 1.35) return 1.55;
  return 1.24;
}

export class Game implements World {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private renderer = createRenderer();
  private controls: OrbitControls;
  private scenery: ReturnType<typeof createEnvironment>;
  private effects: Effects;
  private audio = new SoundFX();
  private raycaster = new THREE.Raycaster();
  private resizeObserver: ResizeObserver;
  private spots: THREE.InstancedMesh;
  private pieces: Debris[] = [];
  private projectiles: Flight[] = [];
  private grounded: THREE.Group[] = [];
  private volley: { delay: number; zone: Zone }[] = [];
  private events: { id: number; team: Team; text: string; until: number }[] = [];
  private eventId = 0;
  private frame = 0;
  private elapsed = 0;
  private tick = 0;
  private previous = 0;
  private press: { x: number; y: number; id: number } | null = null;
  private moved = false;
  private orbiting = false;
  private customZoom = false;
  private userFramed = false;
  private readonly initialCamera = vec();
  private readonly initialTarget = vec();
  private jitter = 0;
  private hitStop = 0;
  private freezeWinner = 0;
  private deadTime = 0;
  private counter = { fired: 0, blocked: 0, hits: 0, severed: 0 };
  private timed = 0;
  private record: Record<Team, Soldier[]> = { blue: [], red: [] };
  private comp = { blue: PRESETS[0].blue, red: PRESETS[0].red };
  private matchup = { blue: 'samurai' as UnitType, red: 'knight' as UnitType };
  private heroPick: UnitType = 'spearman';
  private heroTeam: Team = 'blue';
  private stopped = false;
  private hudShown = true;
  private movingResolution = false;
  private disposed = false;

  // Direct WuWa-style action-RPG player control state
  controlled: Soldier | null = null;
  private keys = new Set<string>();
  private virtualKeys = new Set<string>();
  private mouseAttackHold = false;
  private mouseRightHold = false;
  private uiBlock = false;
  private attackQueued = false;
  private dodgeQueued = false;
  private jumpQueued = false;
  private skillQueued = false;
  private ultQueued = false;
  private controlYaw = 0;
  private controlPitch = 0.08;
  private controlZoom = 1;
  private zoomBlend = 0;
  private recoilVel = 0;
  private pointerLocked = false;
  private hoverLast: { x: number; y: number } | null = null;
  private edgeTurn = 0;
  private lockTarget: Soldier | null = null;
  private lockMarker: THREE.Group;
  private aimPoint = vec();
  private aimZone: Zone | MountZone | 'shield' | null = null;
  private aimTarget: Soldier | null = null;
  private slowMoTimer = 0;
  private slowMoScale = 1;
  private playerFeedback: { kind: 'hit' | 'headshot' | 'parry' | 'dodge' | 'ult' | 'rampage'; until: number } | null = null;
  private popups: { id: number; world: THREE.Vector3; text: string; kind: 'normal' | 'headshot' | 'crit' | 'block' | 'parry'; born: number; until: number }[] = [];
  private popupId = 0;
  private controlledDeadTimer = 0;

  // TABS-style click-and-drag battlefield troop placement
  brush: { team: Team; type: UnitType } = { team: 'blue', type: 'knight' };
  placementTool: PlacementTool = 'place';
  private painting = false;
  private paintPointerId: number | null = null;
  private lastPaintPos = vec();
  private rightDownPos: { x: number; y: number } | null = null;
  private savedLayout: { team: Team; type: UnitType; x: number; z: number }[] = [];
  private reticle: THREE.Group;
  private reticleRingMat: THREE.MeshBasicMaterial;
  private reticleDiscMat: THREE.MeshBasicMaterial;

  winner: Outcome | null = null;
  private outcome: Outcome | null = null;
  soldiers: Soldier[] = [];
  hero: Soldier | null = null;
  mode: Mode = 'showcase';
  tool: Tool = 'wound';
  melee: Gear = 'arming';
  shot: Projectile = 'arrow';
  view: View = 'overview';
  running = false;
  paused = false;
  speed = 1;
  screenShake = true;
  onChange: (() => void) | null = null;

  constructor(private container: HTMLElement) {
    const width = container.clientWidth || window.innerWidth, height = container.clientHeight || window.innerHeight;
    const renderer = this.renderer;
    renderer.setSize(width, height);
    const canvas = renderer.domElement;
    canvas.tabIndex = 0;
    canvas.style.outline = 'none';
    canvas.setAttribute('aria-label', '3D battlefield. Click and drag to place troops, right-drag to rotate, scroll to zoom.');
    this.camera = new THREE.PerspectiveCamera(34.8, width / height, .051, 312);
    this.camera.layers.enable(1);
    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, {
      minDistance: 1.43, maxDistance: 85, maxPolarAngle: Math.PI * .499,
      enableDamping: true, dampingFactor: .117, enablePan: false, rotateSpeed: .701, zoomSpeed: .911,
    });
    this.controls.addEventListener('start', this.startOrbit);
    this.controls.addEventListener('end', this.endOrbit);
    this.scenery = createEnvironment(this.scene);
    this.effects = new Effects(this.scene);
    this.spots = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), softSpot(), 2 * MAX_ARMY);
    this.spots.frustumCulled = false;
    this.scene.add(this.spots);

    // 3D glowing battlefield placement reticle
    this.reticle = new THREE.Group();
    this.reticleRingMat = new THREE.MeshBasicMaterial({ color: 0x3b8dff, transparent: true, opacity: .92, side: THREE.DoubleSide, depthWrite: false });
    this.reticleDiscMat = new THREE.MeshBasicMaterial({ color: 0x3b8dff, transparent: true, opacity: .24, side: THREE.DoubleSide, depthWrite: false });
    const ringMesh = new THREE.Mesh(new THREE.RingGeometry(.52, .68, 32).rotateX(-Math.PI / 2), this.reticleRingMat);
    const discMesh = new THREE.Mesh(new THREE.CircleGeometry(.52, 32).rotateX(-Math.PI / 2), this.reticleDiscMat);
    this.reticle.add(ringMesh, discMesh);
    this.reticle.position.y = .045;
    this.reticle.visible = false;
    this.scene.add(this.reticle);

    // 3D WuWa-style spinning golden lock-on diamond reticle
    this.lockMarker = new THREE.Group();
    const lockOuter = new THREE.Mesh(
      new THREE.RingGeometry(.22, .3, 4),
      new THREE.MeshBasicMaterial({ color: 0xffd84d, side: THREE.DoubleSide, transparent: true, opacity: .95, depthTest: false }),
    );
    const lockInner = new THREE.Mesh(
      new THREE.CircleGeometry(.08, 4),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: .95, depthTest: false }),
    );
    lockOuter.renderOrder = 999;
    lockInner.renderOrder = 1000;
    this.lockMarker.add(lockOuter, lockInner);
    this.lockMarker.visible = false;
    this.scene.add(this.lockMarker);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    container.appendChild(canvas);
    canvas.addEventListener('pointerdown', this.down);
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerup', this.up);
    canvas.addEventListener('pointercancel', this.cancel);
    canvas.addEventListener('pointerleave', this.leave);
    canvas.addEventListener('contextmenu', this.contextMenu);
    canvas.addEventListener('wheel', this.zoom, { passive: true });
    window.addEventListener('pointerdown', this.unlockAudio);
    document.addEventListener('keydown', this.onKeyDown, { capture: true });
    document.addEventListener('keyup', this.onKeyUp, { capture: true });
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    window.addEventListener('blur', this.clearInputs);
    document.addEventListener('visibilitychange', this.visibility);
    this.showcaseUnit();
    this.loop(performance.now());
  }

  get showcase() { return this.mode === 'showcase'; }
  get arena(): ArenaId { return this.scenery.arena; }
  setArena(id: ArenaId) {
    this.scenery.setArena(id);
    this.onChange?.();
  }
  get soundOn() { return this.audio.enabled; }
  set soundOn(value: boolean) {
    this.audio.enabled = value;
    if (value) { this.audio.unlock(); this.audio.play('spring'); }
  }
  get goreMul() { return this.effects.intensity; }
  set goreMul(value: number) {
    this.effects.intensity = value;
    if (!value) this.effects.clear();
  }
  private get isBattlePainting() {
    return this.mode === 'battle' && !this.running && !this.controlled && this.placementTool === 'place';
  }
  private syncControlsMode() {
    if (this.isBattlePainting) {
      this.controls.mouseButtons.LEFT = null as unknown as THREE.MOUSE;
      this.controls.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
    } else {
      this.controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
      this.controls.mouseButtons.RIGHT = THREE.MOUSE.PAN;
    }
    if (!this.isBattlePainting) this.reticle.visible = false;
    this.updateReticleAppearance();
  }
  private updateReticleAppearance() {
    const col = this.brush.team === 'blue' ? 0x3b8dff : 0xff4543;
    this.reticleRingMat.color.setHex(col);
    this.reticleDiscMat.color.setHex(col);
    const scale = unitSpacing(this.brush.type) * .68;
    this.reticle.scale.set(scale, 1, scale);
  }
  setBrush(team: Team, type: UnitType) {
    this.brush = { team, type };
    this.placementTool = 'place';
    this.syncControlsMode();
    this.onChange?.();
  }
  setPlacementTool(tool: PlacementTool) {
    this.placementTool = tool;
    this.syncControlsMode();
    this.onChange?.();
  }
  private syncCompFromField() {
    const blue = army({});
    const red = army({});
    for (const s of this.record.blue) blue[s.type]++;
    for (const s of this.record.red) red[s.type]++;
    this.comp = { blue, red };
  }
  private placeUnitAt(team: Team, type: UnitType, x: number, z: number, fx = true): boolean {
    if (this.record[team].length >= MAX_ARMY) return false;
    const sp = unitSpacing(type);
    const minDistSq = (sp * .62) ** 2;
    for (const s of this.soldiers) {
      const dx = s.root.position.x - x;
      const dz = s.root.position.z - z;
      if (dx * dx + dz * dz < minDistSq) return false;
    }
    const facing = team === 'blue' ? Math.PI * .5 : -Math.PI * .5;
    this.spawn(team, type, x, z, facing);
    this.syncCompFromField();
    if (fx) {
      this.effect('step', vec(x, .05, z));
      this.sound('step');
    }
    return true;
  }
  quickAddUnit(team: Team, type: UnitType) {
    if (this.mode !== 'battle' || this.running) return;
    if (this.record[team].length >= MAX_ARMY) return;
    const s = team === 'blue' ? -1 : 1;
    const count = this.record[team].length;
    const sp = unitSpacing(type);
    for (let attempt = 0; attempt < 40; attempt++) {
      const col = (count + attempt) % 6;
      const row = Math.floor((count + attempt) / 6);
      const x = s * (3.2 + row * Math.max(1.5, sp));
      const z = (col - 2.5) * Math.max(1.4, sp);
      if (this.placeUnitAt(team, type, x, z, true)) {
        this.onChange?.();
        return;
      }
    }
  }
  removeOneUnit(team: Team, type: UnitType) {
    if (this.mode !== 'battle' || this.running) return;
    const list = this.record[team];
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].type === type) {
        this.removeSoldier(list[i]);
        this.onChange?.();
        return;
      }
    }
  }
  clearTeam(team: Team) {
    if (this.mode !== 'battle' || this.running) return;
    for (const s of [...this.record[team]]) this.removeSoldier(s);
    this.onChange?.();
  }
  private removeSoldier(s: Soldier) {
    s.root.removeFromParent();
    const idx = this.soldiers.indexOf(s);
    if (idx >= 0) this.soldiers.splice(idx, 1);
    const tIdx = this.record[s.team].indexOf(s);
    if (tIdx >= 0) this.record[s.team].splice(tIdx, 1);
    this.syncCompFromField();
  }

  private unlockAudio = () => { this.audio.unlock(); };
  private visibility = () => { this.previous = performance.now(); this.clearInputs(); };
  private startOrbit = () => { this.orbiting = true; };
  private endOrbit = () => { this.orbiting = false; };
  private zoom = (e: WheelEvent) => {
    if (this.controlled) {
      this.controlZoom = clamp(this.controlZoom + Math.sign(e.deltaY) * .1, .65, 1.85);
      return;
    }
    this.customZoom = true;
  };
  private leave = () => {
    this.reticle.visible = false;
    this.hoverLast = null;
    this.edgeTurn = 0;
  };
  private contextMenu = (e: MouseEvent) => { if (this.controlled || this.mode === 'battle') e.preventDefault(); };
  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (!this.pointerLocked) {
      this.hoverLast = null;
      this.edgeTurn = 0;
    }
    this.onChange?.();
  };
  private requestLock() {
    try {
      const fn = this.renderer.domElement.requestPointerLock as (() => Promise<void> | void) | undefined;
      const res = fn?.call(this.renderer.domElement);
      if (res && typeof (res as Promise<void>).catch === 'function') (res as Promise<void>).catch(() => {});
    } catch { /* fallback hover-look handles camera seamlessly */ }
  }
  private exitLock() {
    try {
      if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock?.();
    } catch { /* ignore */ }
  }
  private clearInputs = () => {
    this.keys.clear();
    this.virtualKeys.clear();
    this.mouseAttackHold = false;
    this.mouseRightHold = false;
    this.uiBlock = false;
    this.hoverLast = null;
    this.edgeTurn = 0;
    this.painting = false;
    this.paintPointerId = null;
  };

  private normalizeKey(e: KeyboardEvent): string | null {
    const c = e.code;
    const k = e.key.toLowerCase();
    if (c === 'KeyW' || c === 'ArrowUp' || k === 'w' || k === 'arrowup') return 'w';
    if (c === 'KeyS' || c === 'ArrowDown' || k === 's' || k === 'arrowdown') return 's';
    if (c === 'KeyA' || c === 'ArrowLeft' || k === 'a' || k === 'arrowleft') return 'a';
    if (c === 'KeyD' || c === 'ArrowRight' || k === 'd' || k === 'arrowright') return 'd';
    if (c === 'ShiftLeft' || c === 'ShiftRight' || k === 'shift') return 'shift';
    if (c === 'AltLeft' || c === 'AltRight' || k === 'alt') return 'alt';
    if (c === 'Space' || k === ' ') return 'space';
    if (c === 'KeyJ' || k === 'j') return 'j';
    if (c === 'KeyK' || k === 'k') return 'k';
    if (c === 'KeyF' || k === 'f') return 'f';
    if (c === 'KeyC' || k === 'c') return 'c';
    if (c === 'KeyQ' || k === 'q') return 'q';
    if (c === 'KeyE' || k === 'e') return 'e';
    if (c === 'KeyR' || k === 'r') return 'r';
    if (c === 'Digit1' || k === '1') return '1';
    if (c === 'Digit2' || k === '2') return '2';
    if (c === 'Digit3' || k === '3') return '3';
    if (c === 'Escape' || k === 'escape') return 'escape';
    if (c === 'Tab' || k === 'tab') return 'tab';
    return null;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.querySelector('dialog[open]')) return;
    if (!this.controlled) return;
    const nk = this.normalizeKey(e);
    if (!nk) return;
    if (nk === 'escape') {
      e.preventDefault();
      if (this.pointerLocked) this.exitLock();
      else this.releaseControl();
      return;
    }
    if (nk === 'alt') {
      this.keys.add('alt');
      if (this.pointerLocked) this.exitLock();
      this.hoverLast = null;
      this.edgeTurn = 0;
      return;
    }
    if (nk === 'tab') {
      e.preventDefault();
      this.cycleControlled();
      return;
    }
    if (nk === '1' || nk === '2' || nk === '3') {
      e.preventDefault();
      this.selectSquadSlot(Number(nk) - 1);
      return;
    }
    if (nk === 'w' || nk === 'a' || nk === 's' || nk === 'd' || nk === 'space') {
      e.preventDefault();
    }
    const fresh = !this.keys.has(nk);
    this.keys.add(nk);
    if (fresh) {
      if (nk === 'j') this.attackQueued = true;
      if (nk === 'shift') this.dodgeQueued = true;
      if (nk === 'space') this.jumpQueued = true;
      if (nk === 'e') this.skillQueued = true;
      if (nk === 'r') this.ultQueued = true;
      if (nk === 'q') this.toggleLockOn();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    const nk = this.normalizeKey(e);
    if (nk) this.keys.delete(nk);
  };

  setVirtualKey(key: 'w' | 'a' | 's' | 'd' | 'shift', down: boolean) {
    if (down) this.virtualKeys.add(key);
    else this.virtualKeys.delete(key);
  }

  toggleLockOn() {
    if (!this.controlled) return;
    if (this.lockTarget && !this.lockTarget.dead) {
      this.lockTarget = null;
      this.lockMarker.visible = false;
      this.onChange?.();
      return;
    }
    const enemies = this.soldiers.filter(s => !s.dead && s !== this.controlled && (s.team !== this.controlled!.team || s.rampaging));
    const fwdX = Math.sin(this.controlYaw);
    const fwdZ = Math.cos(this.controlYaw);
    let best: Soldier | null = null;
    let bestScore = Infinity;
    for (const enemy of enemies) {
      if (enemy.dead) continue;
      const dx = enemy.root.position.x - this.controlled.root.position.x;
      const dz = enemy.root.position.z - this.controlled.root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 30) continue;
      const dot = dist > .01 ? (dx * fwdX + dz * fwdZ) / dist : 1;
      const score = dist * (1.4 - dot * .55);
      if (score < bestScore) { bestScore = score; best = enemy; }
    }
    this.lockTarget = best;
    if (best) this.sound('spring');
    this.onChange?.();
  }

  selectSquadSlot(slot: number) {
    if (!this.controlled || this.showcase) return;
    const allies = this.record[this.controlled.team].filter(s => !s.dead && !s.rampaging);
    const pick = allies[slot];
    if (pick && pick !== this.controlled) this.controlUnit(pick);
  }

  slowMo(duration: number, scale: number) {
    this.slowMoTimer = Math.max(this.slowMoTimer, duration);
    this.slowMoScale = Math.min(this.slowMoScale, scale);
  }

  recoil(amount: number) {
    this.controlPitch = clamp(this.controlPitch - amount, -.72, .88);
    this.recoilVel += amount * .45;
  }

  damagePopup(point: THREE.Vector3, text: string, kind: 'normal' | 'headshot' | 'crit' | 'block' | 'parry') {
    const now = performance.now();
    this.popups.push({
      id: ++this.popupId,
      world: point.clone(),
      text,
      kind,
      born: now,
      until: now + (kind === 'headshot' || kind === 'parry' ? 980 : 720),
    });
    if (this.popups.length > 14) this.popups.shift();
  }

  onPlayerFeedback(kind: 'hit' | 'headshot' | 'parry' | 'dodge' | 'ult' | 'rampage') {
    this.playerFeedback = { kind, until: performance.now() + (kind === 'hit' ? 240 : kind === 'headshot' ? 780 : kind === 'rampage' ? 1600 : 950) };
    this.onChange?.();
  }

  onRampage(s: Soldier) {
    if (this.controlled === s) {
      this.onPlayerFeedback('rampage');
      this.releaseControl();
    }
    this.onChange?.();
  }

  controlUnit(target?: Soldier | null): void {
    if (!this.showcase && !this.running && !this.winner) {
      if (!this.record.blue.length || !this.record.red.length) return;
      this.start();
    }
    const pick = target && !target.dead && !target.rampaging
      ? target
      : this.showcase
        ? this.hero
        : this.record.blue.find(s => !s.dead && !s.rampaging) ?? this.record.red.find(s => !s.dead && !s.rampaging) ?? null;
    if (!pick) return;
    if ((pick.dead || pick.rampaging) && this.showcase) {
      this.showcaseUnit();
      return this.controlUnit(this.hero);
    }
    if (this.controlled) {
      this.controlled.controlled = false;
      this.controlled.setPlayerInput(null);
    }
    this.controlled = pick;
    pick.controlled = true;
    pick.manual = null;
    this.paused = false;
    this.controlYaw = pick.root.rotation.y;
    this.controlPitch = .06;
    this.controlZoom = 1;
    this.zoomBlend = 0;
    this.recoilVel = 0;
    this.controlledDeadTimer = 0;
    this.controls.enabled = false;
    this.reticle.visible = false;
    this.clearInputs();
    // 100% Manual Camera & Aiming by default (press Q anytime for optional Lock-On!)
    this.lockTarget = null;
    this.aimZone = null;
    this.aimTarget = null;
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.renderer.domElement.focus({ preventScroll: true });
    this.audio.unlock();
    this.event(pick.team, `Controlling ${pick.name}`);
    this.onChange?.();
  }

  cycleControlled() {
    if (!this.controlled) return;
    const teamList = this.record[this.controlled.team].filter(s => !s.dead && !s.rampaging);
    const pool = teamList.length > 1 ? teamList : this.soldiers.filter(s => !s.dead && !s.rampaging);
    if (!pool.length) return;
    const idx = pool.indexOf(this.controlled);
    const next = pool[(idx + 1) % pool.length];
    this.controlUnit(next);
  }

  releaseControl() {
    if (!this.controlled) return;
    this.exitLock();
    this.controlled.controlled = false;
    this.controlled.setPlayerInput(null);
    if (this.showcase && this.hero) {
      this.hero.play('idle');
    }
    this.controlled = null;
    this.lockTarget = null;
    this.lockMarker.visible = false;
    this.controls.enabled = true;
    this.syncControlsMode();
    this.clearInputs();
    this.resetCamera();
    this.onChange?.();
  }

  triggerControlAction(action: 'attack' | 'dodge' | 'skill' | 'ult' | 'block' | 'lock' | 'jump', active = true) {
    if (!this.controlled) return;
    if (action === 'attack' && active) this.attackQueued = true;
    else if (action === 'dodge' && active) this.dodgeQueued = true;
    else if (action === 'skill' && active) this.skillQueued = true;
    else if (action === 'ult' && active) this.ultQueued = true;
    else if (action === 'jump' && active) this.jumpQueued = true;
    else if (action === 'lock' && active) this.toggleLockOn();
    else if (action === 'block') this.uiBlock = active;
  }

  sound(kind: SoundKind, gain = 1, pan = 0) { this.audio.play(kind, gain, pan); }
  effect(kind: Burst, point: THREE.Vector3, dir?: THREE.Vector3, scale?: number) { this.effects.emit(kind, point, dir, scale); }
  muzzleFlash(origin: THREE.Vector3, dir: THREE.Vector3, caliber: 'pistol' | 'rifle' | 'smg' | 'musket' | 'cannon' = 'rifle') {
    this.effects.muzzleFlash(origin, dir, caliber);
  }
  spill(point: THREE.Vector3, size: number, tone: BloodTone = 'red') { this.effects.spot(point, size, true, tone); }
  streak(point: THREE.Vector3, dir: THREE.Vector3, size: number, tone: BloodTone = 'red') { this.effects.streak(point, dir, size, tone); }
  ring(point: THREE.Vector3, colorHex?: number, maxScale?: number, duration?: number) { this.effects.ring(point, colorHex, maxScale, duration); }
  slash(from: THREE.Vector3, to: THREE.Vector3, colorHex?: number, width?: number) { this.effects.slash(from, to, colorHex, width); }
  event(team: Team, text: string) {
    this.events.push({ team, text, id: ++this.eventId, until: performance.now() + 2250 });
    if (this.events.length > 4) this.events.shift();
  }
  impact(amount: number) {
    this.counter.hits++;
    this.shake(amount);
    if (this.mode !== 'battle' && amount > .058) this.hitStop = Math.min(.068, amount * .55);
  }
  shake(amount: number) {
    if (this.screenShake) this.jitter = Math.max(this.jitter, Math.min(.14, amount) * (this.mode === 'battle' && !this.controlled ? .22 : .64));
  }
  drop(object: THREE.Object3D, dir: THREE.Vector3, flesh: boolean, power: number) {
    this.scene.attach(object);
    if (flesh) this.counter.severed++;
    this.pieces.push(new Debris(object, dir, flesh, power));
    if (this.pieces.length > 132) this.pieces.shift()!.object.removeFromParent();
  }

  toppleMount(object: THREE.Object3D, side: number, restY: number, duration = 0.85, slideDist = 0.28) {
    this.scene.attach(object);
    this.pieces.push(Debris.topple(object, side, restY, duration, slideDist));
    if (this.pieces.length > 132) this.pieces.shift()!.object.removeFromParent();
  }

  private launch(kind: Projectile, team: Team, origin: THREE.Vector3, aim: THREE.Vector3, damage: number, penetration: number, accurate: boolean, splash?: number, fromPlayer = false) {
    const object = missile(this.scene, kind, team);
    const { speed, spread, gravity } = SHOTS[kind];
    const g = gravity ?? 9.81;
    const time = Math.max(.028, origin.distanceTo(aim) / speed);
    const error = fromPlayer ? .003 : accurate ? .021 : clamp(speed * time * spread, .053, .779);
    const velocity = aim.clone().sub(origin);
    velocity.x += random(-error, error);
    velocity.y += random(-error, error) * .732 + .5 * g * time * time;
    velocity.z += random(-error, error);
    velocity.divideScalar(time);
    object.position.copy(origin);
    object.quaternion.setFromUnitVectors(Z, ray.copy(velocity).normalize());
    this.projectiles.push({ kind, team, object, velocity, damage, penetration, splash, fromPlayer, age: 0 });
    this.counter.fired++;
  }

  shoot(shooter: Soldier, kind: Projectile, origin: THREE.Vector3, target: THREE.Vector3, damage: number, penetration: number, splash?: number) {
    this.launch(kind, shooter.team, origin, target, damage, penetration, shooter.controlled, splash, shooter.controlled);
  }

  explode(point: THREE.Vector3, radius: number, kind: 'fire' | 'hex' | 'plasma' | 'dragon' = 'fire', team: Team = 'blue') {
    this.effects.explode(point, radius, kind, team);
    this.sound(kind === 'hex' ? 'magic' : kind === 'plasma' ? 'plasma' : kind === 'dragon' ? 'fireRoar' : 'explosion');
    if (kind === 'dragon') this.sound('explosion');
    this.shake(clamp(radius * .05, .06, .16));
  }

  private detonate(point: THREE.Vector3, radius: number, damage: number, team: Team, kind: Projectile) {
    const fxKind = kind === 'hex' ? 'hex' : kind === 'plasma' ? 'plasma' : kind === 'dragonFlame' ? 'dragon' : 'fire';
    this.explode(point, radius, fxKind, team);
    const enemies = this.soldiers.filter(t => !t.dead && (t.team !== team || t.rampaging));
    const r2 = radius * radius;
    for (const target of enemies) {
      const d2 = target.root.position.distanceToSquared(point);
      if (d2 > r2) continue;
      const dist = Math.sqrt(d2);
      const falloff = 1 - (dist / radius) * .72;
      const dir = target.root.position.clone().sub(point).setY(.35).normalize();
      const hitZone: Zone | MountZone = (target.isBeast || target.rampaging) ? 'mountBody' : 'torso';
      if ((kind === 'fireball' || kind === 'dragonFlame' || kind === 'boulder' || kind === 'grenade') && !target.isDragon && target.type !== 'titan') {
        target.burnTimer = Math.max(target.burnTimer, kind === 'dragonFlame' ? 4.2 : 2.6);
      }
      target.receive(
        { zone: hitZone, t: 0, point: target.center(hitZone), normal: dir.clone().negate(), part: isMountZone(hitZone) ? 'mount' : 'rider' },
        {
          dir,
          damage: damage * falloff * .82,
          force: clamp(radius * 3.8 * falloff, 3.2, 14),
          penetration: .75,
          kind: 'blunt',
          projectile: kind,
        },
      );
    }
  }

  private fly(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const a = this.projectiles[i];
      const from = a.object.position;
      const g = SHOTS[a.kind].gravity ?? 9.81;
      a.age += dt;
      to.copy(from).addScaledVector(a.velocity, dt);
      to.y -= .5 * g * dt * dt;
      a.velocity.y -= g * dt;
      const dir = ray.copy(a.velocity).normalize();
      if (a.kind === 'shuriken' || a.kind === 'boulder' || a.kind === 'grenade' || a.kind === 'stone' || a.kind === 'boomerang') {
        a.object.rotation.x += dt * (a.kind === 'boomerang' ? 4 : 14);
        a.object.rotation.y += dt * (a.kind === 'boomerang' ? 24 : 18);
      } else {
        a.object.quaternion.setFromUnitVectors(Z, dir);
      }
      if (a.kind === 'flame') {
        this.effect('fire', from, dir, 0.35);
      }
      const hitRadius = a.kind === 'boulder' || a.kind === 'dragonFlame' ? .42 : a.kind === 'flame' ? .36 : a.kind === 'cannonball' || a.kind === 'grenade' ? .24 : a.kind === 'fireball' || a.kind === 'hex' ? .18 : a.kind === 'boomerang' ? .22 : a.kind === 'stone' ? .09 : .024;
      let best: { target: Soldier; hit: Intersection } | undefined;
      for (const target of this.soldiers) {
        if (target.team === a.team && !target.rampaging) continue;
        if (target.root.position.distanceToSquared(from) > 30 || (target.dead && !this.showcase)) continue;
        const hit = target.contact(from, to, hitRadius);
        if (hit && (!best || hit.t < best.hit.t)) best = { target, hit };
      }
      const nonSticking = a.kind === 'ball' || a.kind === 'bullet' || a.kind === 'fireball' || a.kind === 'dragonFlame' || a.kind === 'hex' || a.kind === 'plasma' || a.kind === 'boulder' || a.kind === 'cannonball' || a.kind === 'grenade' || a.kind === 'stone' || a.kind === 'boomerang' || a.kind === 'flame';
      if (best) {
        const { target, hit } = best;
        const { zone, point } = hit;
        from.copy(point).addScaledVector(dir, .069);
        const anchor = zone === 'shield' ? target.shield : isMountZone(zone) ? target.mountJoint(zone) : target.joint(zone);
        const impactForce = a.kind === 'cannonball' || a.kind === 'boulder' ? 14 : a.kind === 'dragonFlame' || a.kind === 'grenade' ? 11.5 : a.kind === 'harpoon' ? 9.5 : a.kind === 'ball' || a.kind === 'bullet' || a.kind === 'plasma' ? 6.8 : a.kind === 'stone' || a.kind === 'boomerang' ? 3.8 : a.kind === 'flame' ? 2.4 : a.kind === 'arrow' ? 2.62 : 4.2;
        const dmgKind = a.kind === 'boulder' || a.kind === 'cannonball' || a.kind === 'fireball' || a.kind === 'dragonFlame' || a.kind === 'grenade' || a.kind === 'stone' || a.kind === 'boomerang' || a.kind === 'flame' ? 'blunt' : 'pierce';
        const impact = target.receive(hit, {
          dir, damage: a.damage, kind: dmgKind, projectile: a.kind, penetration: a.penetration, force: impactForce, fromPlayer: a.fromPlayer,
        });
        if (a.kind === 'flame' && !target.isDragon && target.type !== 'titan') {
          target.burnTimer = Math.max(target.burnTimer, 4.4);
          if (Math.random() < 0.42) this.effects.burnZones.push({ x: target.root.position.x, z: target.root.position.z, radius: 1.5, life: 4.5, maxLife: 4.5, spawnTimer: 0, smokeTimer: 0, lightTimer: 0, team: a.team, dps: 16 });
        }
        if (a.fromPlayer && this.controlled && !this.controlled.dead && impact !== 'deflect') {
          const isHead = zone === 'head' || zone === 'mountHead';
          this.controlled.ultCharge = Math.min(100, this.controlled.ultCharge + (isHead ? 24 : 14));
          this.onPlayerFeedback(isHead ? 'headshot' : 'hit');
        }
        if (impact === 'block') this.counter.blocked++;
        if (a.splash) this.detonate(point, a.splash, a.damage, a.team, a.kind);
        if (a.kind === 'boomerang' && a.age < 0.9) {
          // Bounce & boomerang back smoothly toward the thrower!
          a.velocity.negate().multiplyScalar(0.85);
          a.velocity.y = Math.max(a.velocity.y, 1.8);
          a.age = 0.92;
          continue;
        }
        if (nonSticking || !anchor || target.stuck > 24) a.object.removeFromParent();
        else if (impact === 'deflect' || (impact === 'block' && (target.type === 'knight' || target.type === 'dwarf' || target.type === 'paladin') && a.kind !== 'pilum' && a.kind !== 'harpoon')) {
          this.drop(a.object, dir.clone().reflect(hit.normal), false, 1.982);
        } else {
          anchor.attach(a.object);
          target.stuck++;
        }
      } else if (to.y <= .013 && Math.hypot(to.x, to.z) < 34) {
        from.lerp(to, clamp((from.y - .014) / (from.y - to.y)));
        if (a.splash) this.detonate(from, a.splash, a.damage, a.team, a.kind);
        else {
          this.effect('dust', from, undefined, .445);
          if (a.kind === 'arrow' || a.kind === 'bolt' || a.kind === 'pilum' || a.kind === 'harpoon' || a.kind === 'shuriken') {
            this.sound('arrowWood', .58);
          }
        }
        if (nonSticking) a.object.removeFromParent();
        else {
          this.grounded.push(a.object);
          if (this.grounded.length > 117) this.grounded.shift()!.removeFromParent();
        }
      } else if (a.age > 5.5 || to.y < -1 || to.lengthSq() > 2400) a.object.removeFromParent();
      else {
        // Close-range Doppler arrow/bolt whiz past the camera!
        if ((a.kind === 'arrow' || a.kind === 'bolt' || a.kind === 'harpoon') && a.age > .08 && a.age < 1.2) {
          const camD2 = from.distanceToSquared(this.camera.position);
          if (camD2 < 11.5 && Math.random() < .18) this.sound('arrowWhiz', .55);
        }
        from.copy(to);
        if (a.kind === 'ball' || a.kind === 'bullet') this.effect('trail', from);
        else if (a.kind === 'fireball' || a.kind === 'boulder' || a.kind === 'dragonFlame' || a.kind === 'flame') {
          this.effect('fire', from, undefined, a.kind === 'dragonFlame' ? .85 : a.kind === 'flame' ? .58 : .42);
        }
        else if (a.kind === 'grenade') {
          this.effect('smoke', from, undefined, .24);
          if (Math.random() < .6) this.effect('spark', from, undefined, .2);
        }
        else if (a.kind === 'hex') this.effect('hex', from, undefined, .32);
        else if (a.kind === 'plasma') this.effect('plasma', from, undefined, .28);
        else if (a.kind === 'cannonball') this.effect('smoke', from, undefined, .38);
        continue;
      }
      this.projectiles.splice(i, 1);
    }
  }

  private clear(mode: Mode) {
    if (this.controlled) {
      this.controlled.controlled = false;
      this.controlled = null;
      this.controls.enabled = true;
      this.clearInputs();
    }
    for (const s of this.soldiers) s.root.removeFromParent();
    for (const a of [...this.projectiles, ...this.pieces]) a.object.removeFromParent();
    for (const arrow of this.grounded) arrow.removeFromParent();
    this.soldiers = [];
    this.record = { blue: [], red: [] };
    this.pieces = [];
    this.events = [];
    this.popups = [];
    this.volley = [];
    this.grounded = [];
    this.projectiles = [];
    this.hero = null;
    this.timed = this.deadTime = this.elapsed = this.jitter = this.hitStop = 0;
    this.counter = { fired: 0, blocked: 0, hits: 0, severed: 0 };
    this.mode = mode;
    this.view = 'overview';
    this.running = this.paused = false;
    this.winner = this.outcome = null;
    this.camera.fov = 34.8;
    this.camera.updateProjectionMatrix();
    this.effects.clear();
    this.scenery.setScene(this.showcase, this.heroTeam);
    this.syncControlsMode();
  }

  private spawn(team: Team, type: UnitType, x: number, z: number, angle: number) {
    const unit = new Soldier(team, type, this, x, z, angle);
    this.soldiers.push(unit);
    this.record[team].push(unit);
    return unit;
  }

  showcaseUnit(type = this.heroPick, team = this.heroTeam) {
    this.heroPick = type;
    this.heroTeam = team;
    this.clear('showcase');
    this.hero = this.spawn(team, type, 0, 0, .113);
    this.hero.play('idle');
    this.resetCamera();
  }

  duel(blue = this.matchup.blue, red = this.matchup.red, fight = false) {
    this.matchup = { blue, red };
    this.clear('duel');
    const big = UNIT_SPECS[blue].mount || UNIT_SPECS[red].mount || UNIT_SPECS[blue].siege || UNIT_SPECS[red].siege;
    const gap = big ? 2.15 : .997;
    for (const team of ['blue', 'red'] as const) {
      const s = team === 'blue' ? -1 : 1;
      this.spawn(team, this.matchup[team], s * gap, 0, -s * .59);
    }
    this.resetCamera();
    if (fight) this.start();
  }

  battle(blue = this.comp.blue, red = this.comp.red, fight = false) {
    this.comp = { blue: { ...blue }, red: { ...red } };
    this.savedLayout = [];
    this.clear('battle');
    for (const team of ['blue', 'red'] as const) {
      const s = team === 'blue' ? -1 : 1;
      const units = UNIT_TYPES.flatMap(t => Array<UnitType>(this.comp[team][t]).fill(t));
      const priority = (u: UnitType) => {
        const sp = UNIT_SPECS[u];
        if (sp.siege) return 5;
        if (sp.sidearm) return 4;
        if (sp.mount) return 1;
        if (sp.shield) return 0;
        return u === 'spearman' ? 2 : 3;
      };
      units.sort((a, b) => priority(a) - priority(b));
      const width = Math.min(9, Math.ceil(Math.sqrt(units.length * 2.5)));
      let row = 0;
      const groups = [
        units.filter(t => !UNIT_SPECS[t].sidearm && !UNIT_SPECS[t].siege),
        units.filter(t => UNIT_SPECS[t].sidearm && !UNIT_SPECS[t].siege),
        units.filter(t => !!UNIT_SPECS[t].siege),
      ];
      for (const group of groups) {
        for (let i = 0; i < group.length; i += width) {
          const line = group.slice(i, i + width);
          const hasBig = line.some(t => UNIT_SPECS[t].mount === 'elephant' || UNIT_SPECS[t].mount === 'dragon' || UNIT_SPECS[t].siege);
          const colStep = hasBig ? 2.65 : 1.42;
          line.forEach((type, j) => {
            const sp = UNIT_SPECS[type];
            const d = 2.65 + row * (hasBig ? 2.3 : 1.42) + (sp.siege ? 1.8 : sp.sidearm ? .5 : 0);
            this.spawn(team, type, d * s, (j - (line.length - 1) * .5) * colStep, -s * Math.PI * .5);
          });
          row++;
        }
      }
    }
    this.syncControlsMode();
    this.resetCamera();
    if (fight) this.start();
  }

  private restoreBattleLayout(play = false) {
    this.clear('battle');
    for (const item of this.savedLayout) {
      this.spawn(item.team, item.type, item.x, item.z, item.team === 'blue' ? Math.PI * .5 : -Math.PI * .5);
    }
    this.syncCompFromField();
    this.syncControlsMode();
    this.resetCamera();
    if (play) this.start();
  }

  start() {
    if (this.showcase || !this.record.blue.length || !this.record.red.length) return;
    if (this.winner) { this.reset(true); return; }
    if (this.mode === 'battle') {
      // Save the user's exact painted troop formation for Rematch/Reset!
      this.savedLayout = this.soldiers.map(s => ({ team: s.team, type: s.type, x: s.root.position.x, z: s.root.position.z }));
    }
    this.running = true;
    this.paused = false;
    this.syncControlsMode();
    if (this.mode === 'duel') {
      const ranged = this.soldiers.some(s => s.spec.sidearm || s.spec.siege);
      const thrown = this.soldiers.some(s => s.type === 'legionary' || s.type === 'ninja');
      const mounted = this.soldiers.some(s => !!s.spec.mount);
      for (const unit of this.soldiers) {
        const s = unit.team === 'blue' ? -1 : 1;
        unit.root.position.x = s * (ranged ? 7.2 : mounted ? 5.6 : thrown ? 4.2 : 2.15);
        unit.root.rotation.y = -s * Math.PI * .5;
        unit.boxes.refresh();
      }
    } else {
      // Preserve exact painted troop coordinates! Simply face the opposing side.
      for (const unit of this.soldiers) {
        const s = unit.team === 'blue' ? -1 : 1;
        unit.root.rotation.y = -s * Math.PI * .5;
        unit.boxes.refresh();
      }
    }
    this.setView('follow');
    this.sound('horn');
  }

  reset(play = false) {
    if (this.showcase) this.showcaseUnit();
    else if (this.mode === 'duel') this.duel(this.matchup.blue, this.matchup.red, play);
    else if (this.savedLayout.length) this.restoreBattleLayout(play);
    else this.battle(this.comp.blue, this.comp.red, play);
  }

  playClip(clip: Clip) {
    if (!this.hero) return;
    if (this.controlled) this.releaseControl();
    if (this.hero.dead && clip !== 'die') this.showcaseUnit();
    this.paused = false;
    if (clip === 'die') this.hero.die();
    else this.hero.play(clip);
  }

  private hit(s: Soldier, hit: Intersection, dir: THREE.Vector3, tool: Tool) {
    if (tool === 'arrow') {
      offset.crossVectors(dir, THREE.Object3D.DEFAULT_UP);
      const lateral = hit.point.clone().sub(s.root.position).dot(offset);
      const origin = hit.point.clone().addScaledVector(dir, -8.793).addScaledVector(offset, lateral > 0 ? 3.47 : -3.47);
      origin.y = Math.max(1.211, origin.y + 1.633);
      const gear = gearForProjectile(this.shot);
      const w: Weapon = WEAPONS[gear];
      const [damage, pen, splash] = this.shot === 'pilum'
        ? [48, .58, undefined]
        : this.shot === 'shuriken'
          ? [34, .42, undefined]
          : [w.damage, w.penetration, w.splash];
      this.launch(this.shot, s.team === 'blue' ? 'red' : 'blue', origin, hit.point.clone().addScaledVector(dir, .061), damage, pen, true, splash);
      const releasePan = lateral > 0 ? .52 : -.52;
      this.sound(
        this.shot === 'fireball' || this.shot === 'hex' ? 'magic'
          : this.shot === 'dragonFlame' ? 'fireRoar'
          : this.shot === 'plasma' ? 'plasma'
          : this.shot === 'cannonball' ? 'cannon'
          : this.shot === 'boulder' ? 'catapult'
          : this.shot === 'ball' ? 'musketShot'
          : this.shot === 'bullet' ? 'rifleShot'
          : this.shot === 'grenade' ? 'grenadeThrow'
          : this.shot === 'pilum' || this.shot === 'shuriken' ? 'throwBlade'
          : this.shot === 'harpoon' ? 'ballista'
          : this.shot === 'bolt' ? 'crossbow'
          : 'bow',
        1,
        releasePan,
      );
      if (this.shot === 'arrow' || this.shot === 'bolt' || this.shot === 'harpoon') {
        window.setTimeout(() => {
          if (this.showcase && this.audio.enabled) this.sound('arrowWhiz', .72, releasePan * .45);
        }, this.shot === 'arrow' ? 115 : 70);
      }
      const reloadCue: SoundKind | null =
        this.shot === 'arrow' ? 'bowDraw'
          : this.shot === 'bolt' ? 'crossbowReload'
          : this.shot === 'harpoon' ? 'ballistaReload'
          : this.shot === 'ball' ? 'musketReload'
          : this.shot === 'bullet' ? 'rifleReload'
          : this.shot === 'cannonball' ? 'cannonReload'
          : this.shot === 'plasma' ? 'plasmaReload'
          : null;
      if (reloadCue) {
        const delay = this.shot === 'bullet' ? 280 : this.shot === 'cannonball' ? 520 : this.shot === 'ball' ? 420 : 340;
        window.setTimeout(() => {
          if (this.showcase && this.audio.enabled) this.sound(reloadCue, .68, releasePan * .7);
        }, delay);
      }
      return;
    }
    const kick = tool === 'kick';
    const gear = tool === 'sever' ? 'dane' : kick ? 'fists' : this.melee;
    const w = WEAPONS[gear];
    if (tool === 'sever') this.sound('heavySlash', .85);
    else if (kick) this.sound('clubSwing', .85);
    else this.sound(w.kind === 'blunt' ? 'clubSwing' : w.kind === 'pierce' ? 'stab' : w.cost > 26 ? 'heavySlash' : 'swordSlash', .8);
    const blow: Blow = {
      dir, gear, manual: true, kind: w.kind, force: kick ? 10.27 : gear === 'maul' || gear === 'club' ? 11.4 : w.damage * .139,
      sever: tool === 'sever', damage: kick ? 21 : tool === 'sever' ? 15 : w.damage, penetration: w.penetration,
    };
    if (kick) this.effect('dust', hit.point, hit.normal, .498);
    s.receive(hit, blow);
  }

  target(zone: Zone | MountZone, mode = this.tool) {
    if (!this.hero) return;
    if (isMountZone(zone) ? this.hero.missingMount(zone) : this.hero.missing(zone)) return;
    const anchor = this.hero.center(zone);
    const dir = anchor.clone().sub(this.camera.position).normalize();
    this.hit(this.hero, { zone, t: 0, point: anchor.addScaledVector(dir, zone === 'torso' || zone === 'mountBody' ? -.18 : -.094), normal: dir.clone().negate(), part: isMountZone(zone) ? 'mount' : 'rider' }, dir, mode);
  }

  arrowVolley() {
    if (!this.hero || this.volley.length) return;
    this.volley = (['armL', 'shinR', 'torso', 'foreR', 'legL', 'head', 'torso', 'armR'] as Zone[]).map((zone, i) => ({ delay: i * .104, zone }));
  }

  private groundPoint(e: PointerEvent): THREE.Vector3 | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2((e.clientX - rect.left) * 2 / rect.width - 1, 1 - (e.clientY - rect.top) * 2 / rect.height);
    this.raycaster.setFromCamera(ndc, this.camera);
    if (!this.raycaster.ray.intersectPlane(groundPlane, hitPoint)) return null;
    hitPoint.clampLength(0, 22);
    hitPoint.y = 0;
    return hitPoint;
  }

  private removeSoldierAtCursor(e: PointerEvent): boolean {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2((e.clientX - rect.left) * 2 / rect.width - 1, 1 - (e.clientY - rect.top) * 2 / rect.height);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.soldiers.map(s => s.root), true);
    for (const h of hits) {
      let node: THREE.Object3D | null = h.object;
      while (node && !node.userData.actor) node = node.parent;
      const actor = node?.userData.actor as Soldier | undefined;
      if (actor) {
        this.removeSoldier(actor);
        this.sound('thud');
        this.onChange?.();
        return true;
      }
    }
    // Also fallback to proximity check on ground plane for effortless erasing
    const pt = this.groundPoint(e);
    if (pt) {
      let closest: Soldier | null = null;
      let best = 1.15 * 1.15;
      for (const s of this.soldiers) {
        const d2 = (s.root.position.x - pt.x) ** 2 + (s.root.position.z - pt.z) ** 2;
        if (d2 < best) { best = d2; closest = s; }
      }
      if (closest) {
        this.removeSoldier(closest);
        this.sound('thud');
        this.onChange?.();
        return true;
      }
    }
    return false;
  }

  private down = (e: PointerEvent) => {
    if (this.controlled) {
      this.renderer.domElement.focus({ preventScroll: true });
      if (e.button === 1) {
        e.preventDefault();
        this.toggleLockOn();
        return;
      }
      if (e.button === 2) {
        this.dodgeQueued = true;
        this.mouseRightHold = true;
        return;
      }
      if (e.button === 0 && e.isPrimary) {
        // WuWa Instant Attack on Left-Click + engage 360° Free Mouse Camera!
        this.attackQueued = true;
        this.mouseAttackHold = true;
        if (!this.pointerLocked && !this.isKeyDown('alt') && e.pointerType === 'mouse') {
          this.requestLock();
        }
      }
      return;
    }
    // TABS-style Click-and-Drag Battlefield Painting in Battle Setup!
    if (this.mode === 'battle' && !this.running) {
      if (e.button === 2) {
        this.rightDownPos = { x: e.clientX, y: e.clientY };
        return;
      }
      if (this.isBattlePainting && e.button === 0 && e.isPrimary) {
        if (e.shiftKey) {
          this.removeSoldierAtCursor(e);
          return;
        }
        const pt = this.groundPoint(e);
        if (pt) {
          this.painting = true;
          this.paintPointerId = e.pointerId;
          this.lastPaintPos.copy(pt);
          if (this.placeUnitAt(this.brush.team, this.brush.type, pt.x, pt.z, true)) {
            this.onChange?.();
          }
        }
        return;
      }
    }
    if (e.pointerType === 'touch' && !e.isPrimary) this.customZoom = this.userFramed = true;
    if (this.press || e.button !== 0 || !e.isPrimary) { this.cancel(); return; }
    this.press = { x: e.clientX, y: e.clientY, id: e.pointerId };
    this.moved = false;
  };
  private cancel = () => {
    this.press = null;
    this.mouseAttackHold = false;
    this.mouseRightHold = false;
    this.painting = false;
    this.paintPointerId = null;
    this.rightDownPos = null;
  };
  private move = (e: PointerEvent) => {
    if (this.controlled && !this.winner) {
      const sensMul = this.isKeyDown('f') ? .62 : 1;
      if (this.pointerLocked) {
        // Pure 360° Free-Look Camera with full vertical head-to-foot manual aim range!
        this.controlYaw -= e.movementX * .0026 * sensMul;
        this.controlPitch = clamp(this.controlPitch + e.movementY * .0022 * sensMul, -.68, .88);
        this.edgeTurn = 0;
        return;
      }
      if (!this.isKeyDown('alt')) {
        // Seamless Hover-Look Camera fallback (works even in iframes or before pointer lock!)
        if (this.hoverLast) {
          const dx = e.clientX - this.hoverLast.x;
          const dy = e.clientY - this.hoverLast.y;
          if (Math.abs(dx) < 90 && Math.abs(dy) < 90) {
            this.controlYaw -= dx * .004 * sensMul;
            this.controlPitch = clamp(this.controlPitch + dy * .003 * sensMul, -.68, .88);
          }
        }
        this.hoverLast = { x: e.clientX, y: e.clientY };
        const rect = this.renderer.domElement.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
        this.edgeTurn = nx < .12 ? (1 - nx / .12) * 1.9 : nx > .88 ? -((nx - .88) / .12) * 1.9 : 0;
      }
      return;
    }
    // Update 3D placement reticle & paint smoothly along mouse drag path!
    if (this.isBattlePainting) {
      const pt = this.groundPoint(e);
      if (pt) {
        this.reticle.position.set(pt.x, .045, pt.z);
        this.reticle.visible = true;
        if (this.painting && this.paintPointerId === e.pointerId) {
          const sp = unitSpacing(this.brush.type);
          const dist = pt.distanceTo(this.lastPaintPos);
          if (dist >= sp) {
            const steps = Math.min(8, Math.floor(dist / sp));
            let placedAny = false;
            const stepVec = ray.subVectors(pt, this.lastPaintPos).normalize();
            for (let i = 1; i <= steps; i++) {
              const nx = this.lastPaintPos.x + stepVec.x * sp * i;
              const nz = this.lastPaintPos.z + stepVec.z * sp * i;
              if (this.placeUnitAt(this.brush.team, this.brush.type, nx, nz, true)) placedAny = true;
            }
            this.lastPaintPos.addScaledVector(stepVec, sp * steps);
            if (placedAny) this.onChange?.();
          }
        }
      } else {
        this.reticle.visible = false;
      }
      return;
    }
    if (this.press && Math.hypot(e.clientX - this.press.x, e.clientY - this.press.y) > 5) {
      this.moved = true;
      this.userFramed = true;
    }
  };
  private up = (e: PointerEvent) => {
    if (this.controlled) {
      if (e.button === 2) {
        this.mouseRightHold = false;
        return;
      }
      if (e.button === 0) {
        this.mouseAttackHold = false;
      }
      return;
    }
    if (this.mode === 'battle' && !this.running) {
      if (e.button === 2 && this.rightDownPos) {
        const d = Math.hypot(e.clientX - this.rightDownPos.x, e.clientY - this.rightDownPos.y);
        this.rightDownPos = null;
        if (d < 6) this.removeSoldierAtCursor(e);
        return;
      }
      if (this.painting && this.paintPointerId === e.pointerId) {
        this.painting = false;
        this.paintPointerId = null;
        return;
      }
    }
    if (!this.press || this.press.id !== e.pointerId || this.moved) { this.cancel(); return; }
    this.cancel();
    if (this.winner || (!this.running && !this.showcase)) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2((e.clientX - rect.left) * 2 / rect.width - 1, 1 - (e.clientY - rect.top) * 2 / rect.height);
    this.raycaster.setFromCamera(ndc, this.camera);
    const dir = this.raycaster.ray.direction;
    const results = this.raycaster.intersectObjects([...this.soldiers.map(s => s.root), ...this.pieces.map(d => d.object)], true);
    for (const { object, point, face } of results) {
      if (!object.visible) continue;
      const piece = object.userData.piece as Debris;
      if (piece) {
        piece.push(dir, 3.96);
        this.sound('thud');
        return;
      }
      if (![...ZONES, ...MOUNT_ZONES, 'shield'].includes(object.name)) continue;
      let node: THREE.Object3D | null = object;
      while (node && !node.userData.actor) node = node.parent;
      const actor = node?.userData.actor as Soldier;
      if (!actor) continue;
      const normal = face ? face.normal.clone().transformDirection(object.matrixWorld) : dir.clone().negate();
      const zoneName = object.name as Intersection['zone'];
      this.hit(actor, { point, normal, t: 0, zone: zoneName, part: isMountZone(zoneName) ? 'mount' : 'rider' }, dir.clone(), this.tool);
      this.onChange?.();
      return;
    }
  };

  private separate() {
    for (let i = 0; i < this.soldiers.length; i++) {
      const a = this.soldiers[i];
      if (a.dead) continue;
      const mntA = a.activeMount;
      const radA = mntA === 'dragon' ? 1.85 : mntA === 'elephant' ? 1.55 : a.spec.siege ? 1.35 : mntA === 'horse' ? 1.1 : .48 * a.spec.scale;
      for (let j = i + 1; j < this.soldiers.length; j++) {
        const b = this.soldiers[j];
        if (b.dead) continue;
        const mntB = b.activeMount;
        const radB = mntB === 'dragon' ? 1.85 : mntB === 'elephant' ? 1.55 : b.spec.siege ? 1.35 : mntB === 'horse' ? 1.1 : .48 * b.spec.scale;
        const d = offset.subVectors(a.root.position, b.root.position).setY(0).lengthSq();
        const limit = (radA + radB) * (a.team === b.team && !a.rampaging && !b.rampaging ? 1.05 : a.fallen || b.fallen ? .78 : .94);
        if (d > limit * limit) continue;
        if (d < 1e-7) offset.set(0, 0, 1);
        offset.setLength((limit - Math.sqrt(d)) * .248);
        const total = a.effectiveMass + b.effectiveMass;
        a.root.position.addScaledVector(offset, b.effectiveMass / total);
        b.root.position.addScaledVector(offset, -a.effectiveMass / total);
      }
    }
  }

  private checkWinner(dt: number) {
    if (this.outcome) {
      this.freezeWinner -= dt;
      if (this.freezeWinner <= 0 && !this.winner) {
        this.winner = this.outcome;
        this.exitLock();
        this.clearInputs();
        this.onChange?.();
      }
      return;
    }
    const blue = this.record.blue.some(s => !s.dead);
    const red = this.record.red.some(s => !s.dead);
    if (blue && red) return;
    if (this.projectiles.length && this.deadTime < 1.4) { this.deadTime += dt; return; }
    this.outcome = blue ? 'blue' : red ? 'red' : 'draw';
    for (const unit of this.soldiers) {
      if (!unit.dead) {
        unit.bleeding = 0;
        unit.mountBleed = 0;
      }
    }
    this.freezeWinner = 1.15;
  }

  private isKeyDown(k: string) {
    return this.keys.has(k) || this.virtualKeys.has(k);
  }

  private computeManualAim() {
    const u = this.controlled;
    if (!u) return;
    this.raycaster.setFromCamera(centerNdc, this.camera);
    const rayOrigin = this.raycaster.ray.origin;
    const rayDir = this.raycaster.ray.direction;
    const maxDist = 48;
    const rayEnd = to.copy(rayOrigin).addScaledVector(rayDir, maxDist);

    // Test exact anatomical hitboxes (rider AND mount parts!) of all living enemies & rampaging beasts under center crosshair!
    let bestT = Infinity;
    let bestHit: Intersection | null = null;
    let bestEnemy: Soldier | null = null;
    for (const enemy of this.soldiers) {
      if (enemy.dead || enemy === u) continue;
      if (enemy.team === u.team && !enemy.rampaging) continue;
      const hit = enemy.contact(rayOrigin, rayEnd, .045);
      if (hit && hit.t < bestT) {
        bestT = hit.t;
        bestHit = hit;
        bestEnemy = enemy;
      }
    }
    if (bestHit && bestEnemy) {
      this.aimPoint.copy(bestHit.point);
      this.aimZone = bestHit.zone;
      this.aimTarget = bestEnemy;
      return;
    }
    this.aimZone = null;
    this.aimTarget = null;
    // Fallback: intersect ground plane if aiming downward, else project 36m straight down the crosshair
    if (rayDir.y < -.02 && this.raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
      if (hitPoint.distanceToSquared(rayOrigin) <= maxDist * maxDist) {
        this.aimPoint.copy(hitPoint);
        return;
      }
    }
    this.aimPoint.copy(rayOrigin).addScaledVector(rayDir, 36);
  }

  private updatePlayerInput(dt: number) {
    if (!this.controlled) return;
    if (this.winner) {
      this.controlled.setPlayerInput(null);
      return;
    }
    if (this.controlled.dead) {
      this.controlled.setPlayerInput(null);
      if (!this.showcase) {
        this.controlledDeadTimer += dt;
        if (this.controlledDeadTimer > 1.35) {
          const next = this.record[this.controlled.team].find(s => !s.dead);
          if (next) this.controlUnit(next);
          else this.releaseControl();
        }
      }
      return;
    }
    // Auto-switch lock-on target if current locked enemy died
    if (this.lockTarget && this.lockTarget.dead) {
      this.lockTarget = null;
    }
    this.computeManualAim();
    const fwdIn = (this.isKeyDown('w') ? 1 : 0) - (this.isKeyDown('s') ? 1 : 0);
    const rightIn = (this.isKeyDown('d') ? 1 : 0) - (this.isKeyDown('a') ? 1 : 0);
    const sinY = Math.sin(this.controlYaw);
    const cosY = Math.cos(this.controlYaw);
    // Camera-relative WuWa movement: Forward = (sinY, cosY), Right = (-cosY, sinY)
    const moveX = fwdIn * sinY - rightIn * cosY;
    const moveZ = fwdIn * cosY + rightIn * sinY;
    const input: PlayerInput = {
      moveX,
      moveZ,
      sprint: this.isKeyDown('shift') || this.mouseRightHold,
      attack: this.attackQueued,
      attackHold: this.mouseAttackHold || this.isKeyDown('j'),
      dodge: this.dodgeQueued,
      jump: this.jumpQueued,
      skill: this.skillQueued,
      ult: this.ultQueued,
      block: this.uiBlock || this.isKeyDown('c') || this.isKeyDown('k'),
      zoomAim: this.isKeyDown('f'),
      aimYaw: this.controlYaw,
      aimPitch: this.controlPitch,
      aimPoint: this.aimPoint.clone(),
      aimZone: this.aimZone,
      aimTarget: this.aimTarget,
      lockTarget: this.lockTarget,
    };
    this.attackQueued = false;
    this.dodgeQueued = false;
    this.jumpQueued = false;
    this.skillQueued = false;
    this.ultQueued = false;
    this.controlled.setPlayerInput(input);
  }

  private step(dt: number) {
    this.updatePlayerInput(dt);
    if (this.hero && this.volley.length) {
      for (const launch of this.volley) launch.delay -= dt;
      while (this.volley[0]?.delay <= 0) {
        const { zone } = this.volley.shift()!;
        const a = this.volley.length * 2.472;
        const origin = vec(Math.cos(a) * 10, 4.15, Math.sin(a) * 10);
        this.launch('arrow', this.hero.team === 'red' ? 'blue' : 'red', origin, this.hero.center(zone), 18, .33, true);
        this.sound('bow');
      }
    }
    if (this.running) {
      if (!this.outcome) this.timed += dt;
      this.separate();
    }
    const targetsFor = (s: Soldier) => {
      if (s.rampaging) return this.soldiers.filter(o => o !== s && !o.dead);
      const foes = this.record[s.team === 'blue' ? 'red' : 'blue'];
      const rampagers = this.soldiers.filter(o => o.rampaging && o !== s && !o.dead && o.team === s.team);
      return rampagers.length ? [...foes, ...rampagers] : foes;
    };
    for (const s of this.soldiers) s.animate(dt, this.running, targetsFor(s));
    for (let j = 0; j < this.soldiers.length; j++) {
      const s = this.soldiers[this.tick % 2 === 0 ? j : this.soldiers.length - 1 - j];
      s.resolve(dt, targetsFor(s));
    }
    this.fly(dt);
    for (const piece of this.pieces) {
      if (piece.update(dt) && piece.age < 1.8) {
        if (piece.isMount) {
          const groundPt = piece.object.position.clone().setY(.05);
          this.effect('dust', groundPt, Y, 2.2);
          this.sound('smash', 1.15);
          this.sound('bodyFall', 1.0);
          this.shake(.13);
        } else {
          this.effect('step', piece.object.position);
          if (piece.flesh) this.effects.spot(piece.object.position, .095);
        }
      }
    }
    this.effects.update(dt, this.camera);
    // Enemies stepping through active ground fire patches catch fire!
    if (this.effects.burnZones.length > 0 && !this.paused) {
      for (const bz of this.effects.burnZones) {
        const r2 = bz.radius * bz.radius;
        for (const s of this.soldiers) {
          if (s.dead || s.isDragon || s.type === 'titan') continue;
          const dx = s.root.position.x - bz.x;
          const dz = s.root.position.z - bz.z;
          if (dx * dx + dz * dz < r2 && s.burnTimer < 1.2) {
            s.burnTimer = 2.1;
          }
        }
      }
    }
    if (this.running) this.checkWinner(dt);
    this.tick++;
  }

  setHUD(visible: boolean) {
    this.hudShown = visible;
    if (this.phoneLayout && !this.customZoom) this.resetCamera();
    else this.frameOffset();
  }

  private get phoneLayout() {
    return this.camera.aspect <= .8 || (this.container.clientWidth < 880 && (this.container.clientHeight > 550 || this.container.clientWidth <= 560));
  }

  private get trayHeight() { return clamp(this.container.clientHeight * .25, 177, 224); }

  private frameOffset() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.clearViewOffset();
    if (this.hudShown && this.phoneLayout && !this.controlled) {
      const rise = this.running ? -45 : (this.trayHeight - 53) / 2;
      this.camera.setViewOffset(w, h, 0, rise, w, h);
    }
  }

  private resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.movingResolution = false;
    this.renderer.setSize(w, h);
    this.frameOffset();
    if (!this.controlled) this.resetCamera();
  }

  private bounds() {
    goal.set(0, 0, 0);
    const alive = this.soldiers.filter(s => !s.dead && !s.fallen);
    const focus = this.mode === 'duel' || !alive.length ? this.soldiers : alive;
    for (const s of focus) goal.add(s.root.position);
    goal.divideScalar(Math.max(1, focus.length));
    goal.y = this.mode === 'duel' ? 1.146 : .83;
    let x = 0, z = 0;
    for (const s of focus) {
      x = Math.max(x, Math.abs(s.root.position.x - goal.x));
      z = Math.max(z, Math.abs(s.root.position.z - goal.z));
    }
    const duel = this.mode === 'duel';
    const mobile = this.phoneLayout;
    let width = this.camera.aspect;
    if (this.mode === 'battle' && width < .85 && this.view !== 'ground') {
      const wide = (z + 1.21 + .143 * x) * 3.22 / Math.max(.422, width) + x * .476;
      return Math.max(12.5, wide, (x + 1.72) * (this.running ? 3.046 : 4.013));
    }
    if (!this.running && this.hudShown) {
      const screen = this.container.clientWidth;
      const h = this.container.clientHeight;
      if (!mobile) {
        const pane = clamp(Math.min(screen * .228, h * .365), h < 550 ? h * .37 : 244, 336);
        width -= (pane * 2 + screen * .04) / h;
      }
      if (duel) return Math.max(6.473, (mobile ? 6.426 : 6.566) / width);
      return Math.max(8.4, (x + 1.378) * 3.26 / width + z * .49, (z + 1.2) * 2.53);
    }
    const zoom = mobile && this.hudShown ? 1.056 : 1;
    return zoom * Math.max(duel ? 5.892 : 7.936, (x + (duel ? 1.126 : 1.89)) * 3.457 / width, (z + 1.724) * (duel ? 2.833 : 3.467));
  }

  resetCamera() {
    this.customZoom = false;
    this.userFramed = false;
    this.controls.enableDamping = false;
    this.controls.update();
    this.controls.enableDamping = true;
    this.frameOffset();
    const ground = this.view === 'ground';
    const aspect = this.camera.aspect;
    if (this.showcase && this.hero) {
      const small = this.phoneLayout && this.hudShown;
      const sp = this.hero.spec;
      const bigMul = sp.mount === 'dragon' ? 2.35 : sp.mount === 'elephant' ? 1.95 : sp.mount === 'horse' ? 1.48 : sp.siege ? 1.55 : 1;
      const scale = sp.scale * bigMul;
      const wide = this.heroPick === 'chieftain' || this.heroPick === 'samurai' || bigMul > 1;
      const phoneDistance = 4.33 / Math.max(.22, 1 - (this.trayHeight + 177) / this.container.clientHeight);
      const fit = small ? Math.max(6.906, phoneDistance) : this.container.clientHeight < 739 ? 5.941 : 5.748;
      const distance = Math.max((ground ? 4.61 : fit) * scale, (wide ? 2.67 : 2.39) * scale / aspect);
      const centerY = sp.mount === 'dragon' ? 1.95 : sp.mount === 'elephant' ? 2.15 : sp.mount === 'horse' ? 1.55 : (ground ? 1.281 : 1.139) * sp.scale;
      this.controls.target.set(0, centerY, 0);
      this.camera.position.set(ground ? -distance * .54 : 0, centerY + (ground ? -.2 : .18) * scale, ground ? .831 * distance : distance);
    } else {
      const d = this.bounds();
      const h = ground ? .117 : this.mode === 'duel' ? .078 : this.running ? .618 : .96;
      this.controls.target.copy(goal);
      if (this.mode === 'battle' && aspect < .85 && !ground) this.camera.position.set(-1, 1.179, .139);
      else this.camera.position.set(ground ? -.32 : 0, h, 1);
      this.camera.position.setLength(this.mode === 'battle' && !this.running ? Math.max(d, 22) : d).add(goal);
    }
    this.controls.update();
    this.initialCamera.copy(this.camera.position);
    this.initialTarget.copy(this.controls.target);
    this.onChange?.();
  }

  setView(view: View) {
    this.view = view;
    if (!this.controlled) this.resetCamera();
  }

  private follow(dt: number, raw = dt) {
    if (this.controlled) {
      const u = this.controlled;
      // Smooth recoil recovery
      if (this.recoilVel > .0002) {
        const stepRec = this.recoilVel * Math.min(1, raw * 9);
        this.controlPitch = clamp(this.controlPitch + stepRec, -.68, .88);
        this.recoilVel -= stepRec;
      }
      // Smooth Precision ADS Zoom (F) & dynamic FOV kick on dashes
      const zoomWanted = this.isKeyDown('f') && !this.winner ? 1 : 0;
      this.zoomBlend += (zoomWanted - this.zoomBlend) * (1 - Math.exp(-raw * 14));
      const desiredFov = zoomWanted ? 22.5 : u.dodgeTimer > 0 ? 40.5 : 34.8;
      if (Math.abs(this.camera.fov - desiredFov) > .04) {
        this.camera.fov += (desiredFov - this.camera.fov) * (1 - Math.exp(-raw * 12));
        this.camera.updateProjectionMatrix();
      }
      // Gentle screen-edge turn when unlocked for seamless 360° camera look
      if (!this.pointerLocked && Math.abs(this.edgeTurn) > .01 && !this.isKeyDown('alt') && !this.winner) {
        this.controlYaw += this.edgeTurn * raw;
      }
      // Optional Q Lock-On camera assist & 3D diamond reticle tracking (OFF by default for 100% manual aim)
      if (this.lockTarget && !this.lockTarget.dead) {
        const dx = this.lockTarget.root.position.x - u.root.position.x;
        const dz = this.lockTarget.root.position.z - u.root.position.z;
        const desiredYaw = Math.atan2(dx, dz);
        const diff = desiredYaw - this.controlYaw;
        const shortest = Math.atan2(Math.sin(diff), Math.cos(diff));
        this.controlYaw += shortest * (1 - Math.exp(-raw * 5.2));
        const chest = this.lockTarget.center('torso');
        this.lockMarker.position.copy(chest);
        this.lockMarker.lookAt(this.camera.position);
        this.lockMarker.children[0].rotation.z += raw * 2.8;
        this.lockMarker.visible = true;
      } else {
        this.lockMarker.visible = false;
      }
      // Over-the-right-shoulder 3rd-person shooter camera so player body NEVER blocks center crosshair!
      const scale = u.spec.scale;
      const mnt = u.activeMount;
      const baseDist = mnt === 'dragon' ? 11.4 : mnt === 'elephant' ? 9.4 : mnt === 'horse' || u.spec.siege ? 6.8 : 4.65 * scale;
      const dist = baseDist * this.controlZoom * (1 - this.zoomBlend * .38) * (u.dodgeTimer > 0 ? 1.08 : 1);
      const shoulderHeight = (u.dead ? .6 : mnt === 'dragon' ? 2.8 : mnt === 'elephant' ? 3.1 : mnt === 'horse' ? 2.25 : 1.56 * scale) + u.jumpY * .75;
      const rightOffset = (mnt === 'dragon' ? 1.3 : mnt === 'elephant' ? 1.1 : .68 * scale) * (1 - this.zoomBlend * .15);
      const sinY = Math.sin(this.controlYaw);
      const cosY = Math.cos(this.controlYaw);
      // Camera right vector = (-cosY, 0, sinY)
      const pivotX = u.root.position.x - cosY * rightOffset;
      const pivotY = shoulderHeight;
      const pivotZ = u.root.position.z + sinY * rightOffset;

      // True spherical camera aim vector: pitch < 0 tilts UP to aim at heads/giants/dragons, pitch > 0 tilts DOWN!
      const cp = Math.cos(this.controlPitch);
      const sp = Math.sin(this.controlPitch);
      const dirX = sinY * cp;
      const dirY = -sp;
      const dirZ = cosY * cp;

      chasePos.set(
        pivotX - dirX * dist,
        Math.max(.42, pivotY - dirY * dist),
        pivotZ - dirZ * dist,
      );
      // Look straight along the exact camera ray so center crosshair is 100% 1:1 with mouse pitch & yaw!
      chaseLook.set(
        chasePos.x + dirX * 24,
        chasePos.y + dirY * 24,
        chasePos.z + dirZ * 24,
      );
      const blend = 1 - Math.exp(-Math.max(raw, 1 / 60) * 18);
      this.camera.position.lerp(chasePos, blend);
      this.controls.target.lerp(chaseLook, blend);
      this.camera.lookAt(this.controls.target);
      return;
    }
    if (Math.abs(this.camera.fov - 34.8) > .05) {
      this.camera.fov += (34.8 - this.camera.fov) * (1 - Math.exp(-raw * 10));
      this.camera.updateProjectionMatrix();
    }
    this.lockMarker.visible = false;
    if (this.orbiting || this.paused || this.stopped) return;
    if (this.hero && this.view === 'overview' && !this.userFramed && !this.customZoom) {
      const s = this.hero;
      goal.copy(this.initialTarget);
      offset.copy(this.initialCamera);
      if (s.fallen || s.dead) {
        goal.copy(s.root.position).setY(.417);
        offset.set(.485, .335, .814).setLength(this.initialCamera.distanceTo(this.initialTarget) * .881).add(goal);
      } else if (s.anim === 'attack' || s.anim === 'cheer') {
        const stageWidth = this.camera.aspect * (this.phoneLayout || !this.hudShown ? 1 : .496);
        const attack = s.anim === 'attack';
        const longWeapon = WEAPONS[s.gear].tip > 1.11;
        const angle = attack ? -clamp(.77 * stageWidth, .27, .742) : -.156;
        const balance = attack ? (longWeapon ? .714 : .328) * clamp(stageWidth / .77, .38, 1) : 0;
        const shift = to.set(Math.cos(angle), 0, -Math.sin(angle)).multiplyScalar(balance * s.spec.scale);
        offset.applyAxisAngle(THREE.Object3D.DEFAULT_UP, angle);
        offset.multiplyScalar(attack ? longWeapon ? 1.232 : 1.128 : 1.338).add(shift);
        goal.add(shift);
        goal.y += attack ? .168 : .538;
      }
      const blend = 1 - Math.exp(-dt * 3.972);
      this.controls.target.lerp(goal, blend);
      this.camera.position.lerp(offset, blend);
      return;
    }
    if (this.view !== 'follow') return;
    const d = this.showcase ? 0 : this.bounds();
    if (this.hero) goal.copy(this.hero.root.position).setY(this.hero.dead ? .422 : this.hero.fallen ? .721 : 1.064 * this.hero.spec.scale);
    offset.copy(this.camera.position).sub(this.controls.target);
    if (!this.showcase && !this.customZoom) {
      const dist = Math.max(d, this.mode === 'battle' ? 9 : this.outcome ? 8.43 : 5.813);
      offset.setLength(THREE.MathUtils.damp(offset.length(), dist, 2.19, dt));
    }
    this.controls.target.lerp(goal, 1 - Math.exp(-dt * 3.61));
    this.camera.position.copy(this.controls.target).add(offset);
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    this.frame = requestAnimationFrame(this.loop);
    const raw = Math.max(0, Math.min((now - (this.previous || now)) / 1000, .18));
    this.previous = now;
    this.hitStop -= raw;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - raw);
      if (this.slowMoTimer <= 0) this.slowMoScale = 1;
    }
    const timeMul = this.slowMoTimer > 0 ? this.slowMoScale : 1;
    const dt = this.paused || this.stopped || this.hitStop > 0 ? 0 : raw * this.speed * timeMul;
    this.elapsed += dt;
    while (this.elapsed >= timestep) {
      this.step(timestep);
      this.elapsed -= timestep;
    }
    this.follow(dt, raw);
    if (!this.controlled) this.controls.update();
    const saved = axis.copy(this.camera.position);
    if (this.jitter > .0005 && !this.paused) {
      this.camera.position.x += random(-1, 1) * this.jitter;
      this.camera.position.y += random(-1, 1) * this.jitter;
      this.jitter *= Math.exp(-raw * 18);
    }
    this.spots.count = this.soldiers.length;
    this.soldiers.forEach((s, i) => {
      const m = this.spots.matrix;
      const mnt = s.activeMount;
      const sx = mnt === 'dragon' ? 3.2 : mnt === 'elephant' ? 2.4 : s.spec.siege ? 2.05 : mnt === 'horse' ? 1.25 : .983 * s.spec.scale;
      const sz = mnt === 'dragon' ? 3.8 : mnt === 'elephant' ? 3.2 : s.spec.siege ? 2.45 : mnt === 'horse' ? 2.15 : (s.dead || s.fallen ? 2.12 : .687);
      m.makeScale(sx, 1, sz).setPosition(s.root.position.x, .012, s.root.position.z);
      this.spots.setMatrixAt(i, m);
      m.identity();
    });
    this.spots.instanceMatrix.needsUpdate = true;
    if (this.renderer instanceof CanvasView) {
      const fast = this.orbiting || !!this.controlled || (this.running && !this.paused && !this.winner && !this.stopped);
      if (fast !== this.movingResolution) {
        const factor = fast ? (this.phoneLayout ? .794 : this.mode === 'battle' ? .5 : .619) : 1;
        this.renderer.setSize(this.container.clientWidth * factor, this.container.clientHeight * factor);
        this.movingResolution = fast;
      }
    }
    this.scenery.update(dt, this.camera);
    this.renderer.render(this.scene, this.camera);
    this.camera.position.copy(saved);
  };

  stats() {
    const count = (team: Team) => {
      const units = this.record[team];
      const alive = units.reduce((n, s) => n + (s.dead ? 0 : 1), 0);
      const hp = units.reduce((n, s) => n + s.totalHP, 0);
      const max = units.reduce((n, s) => n + s.totalMaxHP, 0);
      return { alive, total: units.length, hp, max };
    };
    const s = this.hero;
    const c = this.controlled;
    const now = performance.now();
    const feedback = this.playerFeedback && now < this.playerFeedback.until ? this.playerFeedback.kind : null;
    const squad = c && !this.showcase
      ? this.record[c.team].filter(u => !u.dead && !u.rampaging).slice(0, 3).map((u, idx) => ({
        slot: idx + 1, id: u.id, name: u.name, type: u.type, active: u === c, hpPct: Math.max(0, u.hp / u.spec.hp),
      }))
      : [];
    // Project active 3D combat damage/headshot/parry popups to viewport coordinates
    const popups: CombatPopup[] = [];
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      if (now >= p.until) {
        this.popups.splice(i, 1);
        continue;
      }
      const progress = clamp((now - p.born) / Math.max(1, p.until - p.born));
      projVec.copy(p.world);
      projVec.y += progress * .75;
      projVec.project(this.camera);
      if (projVec.z >= -1 && projVec.z <= 1) {
        popups.push({
          id: p.id,
          x: (projVec.x * .5 + .5) * 100,
          y: (-projVec.y * .5 + .5) * 100,
          text: p.text,
          kind: p.kind,
          progress,
        });
      }
    }

    return {
      mode: this.mode, paused: this.paused, running: this.running, winner: this.winner, view: this.view,
      arena: this.arena,
      brush: { ...this.brush },
      placementTool: this.placementTool,
      comp: { blue: { ...this.comp.blue }, red: { ...this.comp.red } },
      blue: count('blue'), red: count('red'), duration: this.timed, counter: { ...this.counter },
      events: this.events.filter(e => now < e.until),
      popups,
      controlled: c ? {
        id: c.id, name: c.name, type: c.type, team: c.team, dead: c.dead,
        hp: Math.max(0, c.hp), maxHp: c.spec.hp, stamina: c.stamina, gear: c.gear, status: c.status,
        hasRiderMount: c.hasRiderMount, mountHp: Math.max(0, c.mountHP), mountMaxHp: c.mountMaxHP,
        mountLabel: c.mountLabel, mountDead: c.mountDead, rampaging: c.rampaging,
        isRanged: 'projectile' in WEAPONS[c.gear],
        comboStep: c.comboStep,
        skillCooldown: c.skillCooldown,
        dodgeCooldown: c.dodgeCooldown,
        ultCharge: c.ultCharge,
        perfectCounter: c.perfectCounterTimer > 0,
        pointerLocked: this.pointerLocked,
        zoomAim: this.isKeyDown('f'),
        aimZone: (this.aimZone === 'head' || this.aimZone === 'mountHead') ? 'head' : this.aimZone === 'shield' ? 'shield' : this.aimZone ? 'body' : null,
        aimTargetName: this.aimTarget && !this.aimTarget.dead ? this.aimTarget.name : null,
        lockedTargetName: this.lockTarget && !this.lockTarget.dead ? this.lockTarget.name : null,
        feedback,
        squad,
        moveKeys: { w: this.isKeyDown('w'), a: this.isKeyDown('a'), s: this.isKeyDown('s'), d: this.isKeyDown('d') },
      } : null,
      hero: s ? {
        health: s.health, mountHealth: s.mountHealth, status: s.status, dead: s.dead,
        hp: Math.max(0, s.hp), maxHp: s.spec.hp, stamina: s.stamina,
        hasRiderMount: s.hasRiderMount, mountHp: Math.max(0, s.mountHP), mountMaxHp: s.mountMaxHP,
        mountLabel: s.mountLabel, mountDead: s.mountDead, riderDead: s.riderDead, rampaging: s.rampaging,
        shield: s.shieldHP, gear: s.gear, stuck: s.stuck, lastHit: s.lastHit && s.lastHit.age < 1.864 ? s.lastHit : null,
      } : null,
    };
  }

  suspend(on: boolean) { this.stopped = on; }

  dispose() {
    this.disposed = true;
    this.exitLock();
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.audio.dispose();
    window.removeEventListener('pointerdown', this.unlockAudio);
    document.removeEventListener('keydown', this.onKeyDown, { capture: true });
    document.removeEventListener('keyup', this.onKeyUp, { capture: true });
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    window.removeEventListener('blur', this.clearInputs);
    document.removeEventListener('visibilitychange', this.visibility);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.down);
    canvas.removeEventListener('pointermove', this.move);
    canvas.removeEventListener('pointerup', this.up);
    canvas.removeEventListener('pointercancel', this.cancel);
    canvas.removeEventListener('pointerleave', this.leave);
    canvas.removeEventListener('contextmenu', this.contextMenu);
    canvas.removeEventListener('wheel', this.zoom);
    this.scene.traverse(o => {
      if (o instanceof THREE.DirectionalLight) o.shadow.dispose();
      if (o instanceof THREE.InstancedMesh) o.dispose();
      if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Sprite) {
        o.geometry.dispose();
        if (o.material.map) o.material.map.dispose();
        o.material.dispose();
      }
    });
    this.renderer.dispose();
    canvas.remove();
  }

  allies(team: Team) {
    return this.record[team];
  }
}

export type Stats = ReturnType<Game['stats']>;

// Prevent stale pre-edit Game closures in React useRef when 3D model/unit modules hot-reload.
const hot = (import.meta as ImportMeta & { hot?: { accept: (cb: () => void) => void } }).hot;
if (hot) {
  hot.accept(() => {
    window.location.reload();
  });
}