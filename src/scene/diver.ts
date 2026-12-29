import * as THREE from 'three';
import type { Look } from '../game/visitor';

/** Palettes for the procedural diving suits. */
const SUITS = [0xff7a2f, 0xf2c230, 0x1fb5a8, 0xd9363e, 0xe8edf2, 0x2b4c9b, 0x6f7f3a, 0xc2448f];
const TRIMS = [0x20252c, 0xaab4bc, 0x3a3f47, 0x0f6b74, 0x7a2d16];
const SKINS = [0xf3d2b8, 0xe2b08c, 0xc68e63, 0x9c6741, 0x6e4528, 0x4a2e1c];
const HAIRS = [0x1b1410, 0x3b2314, 0x7a4a24, 0xc89b54, 0xb8461f, 0x8a8f96, 0xe9e2d0];

export type DiverState = 'walkIn' | 'idle' | 'walkOut' | 'flush' | 'lunge' | 'gone';

/** Shared geometries: built once, reused by every diver. */
const G = {
  torso: new THREE.CapsuleGeometry(0.28, 0.42, 6, 16),
  pelvis: new THREE.CapsuleGeometry(0.22, 0.12, 4, 12),
  limb: new THREE.CapsuleGeometry(0.085, 0.36, 4, 10),
  thigh: new THREE.CapsuleGeometry(0.118, 0.44, 4, 12),
  pad: new THREE.SphereGeometry(1, 14, 10),
  plate: new THREE.BoxGeometry(0.42, 0.3, 0.08, 1, 1, 1),
  pack: new THREE.BoxGeometry(0.4, 0.5, 0.14),
  glove: new THREE.SphereGeometry(0.11, 12, 10),
  boot: new THREE.CapsuleGeometry(0.1, 0.16, 4, 10),
  head: new THREE.SphereGeometry(0.155, 24, 18),
  eye: new THREE.SphereGeometry(0.024, 10, 8),
  helmet: new THREE.SphereGeometry(0.29, 32, 24),
  shellBack: new THREE.SphereGeometry(0.3, 32, 24, Math.PI, Math.PI, 0, Math.PI),
  collar: new THREE.TorusGeometry(0.22, 0.05, 12, 32),
  cageRing: new THREE.TorusGeometry(0.295, 0.012, 6, 40),
  tank: new THREE.CapsuleGeometry(0.1, 0.42, 4, 14),
  valve: new THREE.CylinderGeometry(0.025, 0.025, 0.1, 8),
  lamp: new THREE.CylinderGeometry(0.05, 0.06, 0.08, 14),
  lens: new THREE.CircleGeometry(0.045, 16),
  belt: new THREE.TorusGeometry(0.27, 0.035, 8, 28),
  hairCap: new THREE.SphereGeometry(0.165, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
  bun: new THREE.SphereGeometry(0.07, 12, 10),
  mohawk: new THREE.BoxGeometry(0.04, 0.08, 0.26),
  long: new THREE.CapsuleGeometry(0.15, 0.12, 4, 12),
  mouth: new THREE.CapsuleGeometry(0.012, 0.04, 2, 6),
  brow: new THREE.BoxGeometry(0.05, 0.012, 0.012),
  chestLight: new THREE.BoxGeometry(0.12, 0.05, 0.02),
};

G.mouth.rotateZ(Math.PI / 2);

const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0xbfefff,
  transparent: true,
  opacity: 0.16,
  roughness: 0.04,
  metalness: 0,
  clearcoat: 1,
  clearcoatRoughness: 0.05,
  envMapIntensity: 1.6,
  depthWrite: false,
  side: THREE.FrontSide,
});
const brassMat = new THREE.MeshStandardMaterial({ color: 0xc9a15a, metalness: 0.9, roughness: 0.32 });
const steelMat = new THREE.MeshStandardMaterial({ color: 0x9aa6b2, metalness: 0.85, roughness: 0.35 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.6 });
const lensMat = new THREE.MeshBasicMaterial({ color: 0xfff3c8 });

export class Diver {
  readonly group = new THREE.Group();
  /** The whole body sits inside this so walking, bobbing and tumbling don't fight each other. */
  private body = new THREE.Group();
  private head = new THREE.Group();
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private legL = new THREE.Group();
  private legR = new THREE.Group();
  private eyeMat: THREE.MeshStandardMaterial;
  private valve = new THREE.Object3D();
  private target = new THREE.Vector3();
  private speed = 2.6;
  private turnTo = 0;
  private walkPhase = Math.random() * 10;
  private t = Math.random() * 10;
  private flushT = 0;
  private flushFrom = new THREE.Vector3();
  private onArrive: (() => void) | null = null;
  state: DiverState = 'walkIn';
  /** Eye glow 0..1 (lamp on a Driftborn). */
  eyeGlow = 0;
  private eyeGlowNow = 0;
  readonly materials: THREE.Material[] = [];

  constructor(
    readonly look: Look,
    readonly cold: boolean,
  ) {
    const L = look;
    const suit = L.golden
      ? new THREE.MeshStandardMaterial({
          color: 0xffc84a,
          metalness: 1,
          roughness: 0.22,
          emissive: 0x3a2200,
          emissiveIntensity: 0.6,
        })
      : new THREE.MeshStandardMaterial({
          color: SUITS[L.suit % SUITS.length],
          roughness: 0.62,
          metalness: 0.05,
        });
    const trim = new THREE.MeshStandardMaterial({
      color: L.golden ? 0xfff2c4 : TRIMS[L.trim % TRIMS.length],
      roughness: 0.45,
      metalness: 0.2,
    });
    const skin = new THREE.MeshStandardMaterial({ color: SKINS[L.skin % SKINS.length], roughness: 0.7 });
    const hair = new THREE.MeshStandardMaterial({ color: HAIRS[L.hair % HAIRS.length], roughness: 0.85 });
    this.eyeMat = new THREE.MeshStandardMaterial({
      color: 0x101010,
      roughness: 0.2,
      emissive: 0x9dff6a,
      emissiveIntensity: 0,
    });
    this.materials.push(suit, trim, skin, hair, this.eyeMat);

    const heatBody = cold ? 0.12 : 0.72;
    const heatHead = cold ? 0.16 : 1;

    const mesh = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      heat: number,
      parent: THREE.Object3D,
      shadow = true,
    ): THREE.Mesh => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = shadow;
      m.userData.heat = heat;
      parent.add(m);
      return m;
    };

    const s = L.build;
    this.body.scale.set(s, L.height, s);
    this.group.add(this.body);

    // Torso and hips.
    const torso = mesh(G.torso, suit, heatBody, this.body);
    torso.position.y = 1.18;
    torso.scale.set(1.18, 1, 0.92);
    const pelvis = mesh(G.pelvis, suit, heatBody * 0.9, this.body);
    pelvis.position.y = 0.86;
    pelvis.scale.set(1.15, 1, 1);
    const plate = mesh(G.plate, trim, heatBody * 0.6, this.body);
    plate.position.set(0, 1.3, 0.22);
    plate.rotation.x = -0.12;
    const pack = mesh(G.pack, trim, heatBody * 0.4, this.body);
    pack.position.set(0, 1.22, -0.24);
    const belt = mesh(G.belt, trim, heatBody * 0.6, this.body);
    belt.position.y = 0.92;
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1, 0.85, 1);
    const chest = mesh(
      G.chestLight,
      new THREE.MeshBasicMaterial({ color: L.golden ? 0xfff0a0 : 0x5cf2ff }),
      0.5,
      this.body,
      false,
    );
    chest.position.set(0.09, 1.33, 0.275);
    chest.rotation.x = -0.12;

    // Tanks on the back.
    const tankMat = L.golden ? brassMat : steelMat;
    const tanks = L.tank === 1 ? [-0.11, 0.11] : [0];
    for (const x of tanks) {
      const tk = mesh(G.tank, tankMat, cold ? 0.08 : 0.3, this.body);
      tk.position.set(x, 1.2, -0.36);
    }

    // Arms: pivot at the shoulder.
    for (const [arm, side] of [
      [this.armL, -1],
      [this.armR, 1],
    ] as const) {
      arm.position.set(side * 0.4, 1.47, 0);
      this.body.add(arm);
      const pad = mesh(G.pad, trim, heatBody * 0.7, arm);
      pad.scale.setScalar(0.135);
      pad.position.y = 0.0;
      const upper = mesh(G.limb, suit, heatBody, arm);
      upper.position.y = -0.22;
      const glove = mesh(G.glove, trim, heatBody * 0.8, arm);
      glove.position.y = -0.5;
      arm.rotation.z = side * 0.12;
    }
    // Legs: pivot at the hip.
    for (const [leg, side] of [
      [this.legL, -1],
      [this.legR, 1],
    ] as const) {
      leg.position.set(side * 0.14, 0.84, 0);
      this.body.add(leg);
      const thigh = mesh(G.thigh, suit, heatBody, leg);
      thigh.position.y = -0.36;
      const knee = mesh(G.pad, trim, heatBody * 0.6, leg);
      knee.scale.set(0.08, 0.08, 0.06);
      knee.position.set(0, -0.42, 0.1);
      const boot = mesh(G.boot, darkMat, cold ? 0.05 : 0.35, leg);
      boot.rotation.x = Math.PI / 2;
      boot.scale.set(1.05, 1, 0.85);
      boot.position.set(0, -0.73, 0.06);
    }

    // Head inside the helmet.
    this.head.position.y = 1.78;
    this.body.add(this.head);
    const headMesh = mesh(G.head, skin, heatHead, this.head);
    headMesh.scale.set(0.95, 1.05, 1);
    for (const side of [-1, 1]) {
      const eye = mesh(G.eye, this.eyeMat, heatHead, this.head, false);
      eye.position.set(side * 0.052, 0.025, 0.138);
      const brow = mesh(G.brow, hair, heatHead, this.head, false);
      brow.position.set(side * 0.055, 0.07, 0.142);
      brow.rotation.z = side * -0.15;
    }
    const mouth = mesh(
      G.mouth,
      new THREE.MeshStandardMaterial({ color: 0x5a2a26, roughness: 0.8 }),
      heatHead,
      this.head,
      false,
    );
    mouth.position.set(0, -0.06, 0.145);
    if (L.hairStyle > 0) {
      const cap = mesh(G.hairCap, hair, heatHead * 0.9, this.head);
      cap.position.y = 0.012;
      cap.rotation.x = -0.25;
      if (L.hairStyle === 2) mesh(G.bun, hair, heatHead * 0.8, this.head).position.set(0, 0.11, -0.12);
      if (L.hairStyle === 3) {
        const lh = mesh(G.long, hair, heatHead * 0.8, this.head);
        lh.position.set(0, -0.04, -0.06);
      }
      if (L.hairStyle === 4) mesh(G.mohawk, hair, heatHead * 0.9, this.head).position.set(0, 0.16, -0.01);
    }

    // Helmet.
    const helmet = new THREE.Group();
    helmet.position.y = 1.78;
    this.body.add(helmet);
    const collar = mesh(
      G.collar,
      L.golden ? brassMat : L.helmet === 1 ? brassMat : steelMat,
      cold ? 0.1 : 0.4,
      helmet,
    );
    collar.position.y = -0.24;
    collar.rotation.x = Math.PI / 2;
    if (L.helmet === 2) {
      mesh(G.shellBack, suit, heatBody * 0.7, helmet);
    }
    const glass = mesh(G.helmet, glassMat, cold ? 0.1 : 0.55, helmet, false);
    glass.renderOrder = 2;
    if (L.helmet === 1) {
      for (let i = 0; i < 3; i++) {
        const ring = mesh(G.cageRing, brassMat, cold ? 0.1 : 0.35, helmet, false);
        ring.rotation.y = (i * Math.PI) / 3;
      }
    }
    const lamp = mesh(G.lamp, darkMat, 0.3, helmet);
    lamp.position.set(0, 0.29, 0.05);
    lamp.rotation.x = Math.PI / 2.4;
    const lens = mesh(G.lens, lensMat, 0.9, helmet, false);
    lens.position.set(0, 0.31, 0.095);
    lens.rotation.x = -0.4;
    const valve = mesh(G.valve, brassMat, 0.3, helmet);
    valve.position.set(0.2, 0.1, -0.12);
    valve.rotation.z = -0.6;
    valve.add(this.valve);
    this.valve.position.y = 0.06;

    this.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.userData.diver = true;
    });
  }

  /** World position of the helmet valve, where the bubbles come out. */
  valveWorld(out: THREE.Vector3): THREE.Vector3 {
    return this.valve.getWorldPosition(out);
  }

  headWorld(out: THREE.Vector3): THREE.Vector3 {
    return this.head.getWorldPosition(out);
  }

  walkTo(
    x: number,
    z: number,
    speed: number,
    state: 'walkIn' | 'walkOut',
    onArrive: (() => void) | null = null,
  ): void {
    this.target.set(x, 0, z);
    this.speed = speed;
    this.onArrive = onArrive;
    this.state = state;
  }

  /** Purged: pulled to the drain in the centre of the floor, spun by the whirlpool and sucked down. */
  flush(): void {
    this.state = 'flush';
    this.flushT = 0;
    this.flushFrom.copy(this.group.position);
  }

  /** A Driftborn that got in turns around and rushes at the glass. */
  lunge(): void {
    this.state = 'lunge';
    this.turnTo = 0;
  }

  update(dt: number): void {
    this.t += dt;
    this.eyeGlowNow += (this.eyeGlow - this.eyeGlowNow) * Math.min(1, dt * 8);
    this.eyeMat.emissiveIntensity = this.eyeGlowNow * 6;
    const g = this.group;
    const b = this.body;

    if (this.state === 'flush') {
      this.flushT += dt;
      const k = Math.min(1, this.flushT / 1.5);
      // First a jolt and a slide to the drain, then the whirlpool spins faster and pulls him under.
      const pull = Math.min(1, k / 0.25);
      const ease = pull * pull * (3 - 2 * pull);
      g.position.x = this.flushFrom.x * (1 - ease);
      g.position.z = this.flushFrom.z * (1 - ease);
      const sink = Math.max(0, (k - 0.25) / 0.75);
      g.position.y = -sink * sink * 2.6;
      g.rotation.y += (2 + k * k * 22) * dt;
      b.rotation.z = Math.sin(this.t * 6) * 0.15 * (1 - sink);
      g.scale.setScalar(1 - sink * 0.35);
      this.armL.rotation.z = -1.4 - Math.sin(this.t * 11) * 0.4;
      this.armR.rotation.z = 1.4 + Math.cos(this.t * 10) * 0.4;
      this.armL.rotation.x = this.armR.rotation.x = -2.4;
      this.legL.rotation.x = Math.sin(this.t * 9) * 0.6;
      this.legR.rotation.x = Math.cos(this.t * 9) * 0.6;
      if (k >= 1) this.state = 'gone';
      return;
    }

    if (this.state === 'lunge') {
      g.rotation.y += (0 - g.rotation.y) * Math.min(1, dt * 14);
      g.position.z += (2.55 - g.position.z) * Math.min(1, dt * 9);
      g.position.x += (0 - g.position.x) * Math.min(1, dt * 9);
      g.position.y = Math.sin(this.t * 40) * 0.01 + 0.15;
      this.armL.rotation.x = this.armR.rotation.x = -2.2;
      this.armL.rotation.z = -0.4;
      this.armR.rotation.z = 0.4;
      this.head.rotation.z = Math.sin(this.t * 23) * 0.25;
      return;
    }

    const toTarget = new THREE.Vector3(this.target.x - g.position.x, 0, this.target.z - g.position.z);
    const dist = toTarget.length();
    const moving = (this.state === 'walkIn' || this.state === 'walkOut') && dist > 0.03;
    if (moving) {
      const step = Math.min(dist, this.speed * dt);
      toTarget.normalize();
      g.position.addScaledVector(toTarget, step);
      this.turnTo = Math.atan2(toTarget.x, toTarget.z);
      this.walkPhase += dt * this.speed * 3.2;
    } else if (this.state === 'walkIn' || this.state === 'walkOut') {
      const cb = this.onArrive;
      this.onArrive = null;
      if (this.state === 'walkIn') this.state = 'idle';
      else this.state = 'gone';
      cb?.();
    }
    if (this.state === 'idle') this.turnTo = 0;

    // Smooth turn.
    let d = this.turnTo - g.rotation.y;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    g.rotation.y += d * Math.min(1, dt * 7);

    const swing = moving ? Math.sin(this.walkPhase) : 0;
    const k = Math.min(1, dt * 10);
    this.legL.rotation.x += (swing * 0.55 - this.legL.rotation.x) * k;
    this.legR.rotation.x += (-swing * 0.55 - this.legR.rotation.x) * k;
    this.armL.rotation.x += (-swing * 0.45 - this.armL.rotation.x) * k;
    this.armR.rotation.x +=
      (swing * 0.45 + (moving ? 0 : Math.sin(this.t * 0.7) * 0.05) - this.armR.rotation.x) * k;
    // Weightless bob: divers float a little even when standing.
    const bob = moving ? Math.abs(Math.cos(this.walkPhase)) * 0.06 : Math.sin(this.t * 1.3) * 0.025 + 0.02;
    g.position.y += (bob - g.position.y) * Math.min(1, dt * 8);
    this.head.rotation.y = this.state === 'idle' ? Math.sin(this.t * 0.45) * 0.25 : 0;
    this.head.rotation.x = this.state === 'idle' ? Math.sin(this.t * 0.3) * 0.06 : 0;
    b.rotation.z = Math.sin(this.t * 1.1) * 0.02;
  }

  dispose(): void {
    for (const m of this.materials) m.dispose();
  }
}
