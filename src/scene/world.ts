import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Look } from '../game/visitor';
import { Diver } from './diver';
import {
  Bubbles,
  Snow,
  causticsMaterial,
  gratingTexture,
  panelTexture,
  portholeMaterial,
  shaftMaterial,
  smudgeTexture,
  spriteTexture,
  thermalMaterial,
} from './fx';

const FinalShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uFlash: { value: new THREE.Vector4(0, 0, 0, 0) },
    uThermal: { value: 0 },
    uAberr: { value: 0.0016 },
    uWobble: { value: 1 },
    uDark: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec4 uFlash;
    uniform float uThermal;
    uniform float uAberr;
    uniform float uWobble;
    uniform float uDark;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
    void main() {
      vec2 uv = vUv;
      // Slow refraction through thick glass and water.
      uv += uWobble * 0.0016 * vec2(sin(uv.y * 18.0 + uTime * 0.9), cos(uv.x * 14.0 + uTime * 0.7));
      vec2 d = uv - 0.5;
      float r2 = dot(d, d);
      vec2 off = d * uAberr * (1.0 + r2 * 6.0);
      vec3 col;
      col.r = texture2D(tDiffuse, uv + off).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - off).b;
      if (uThermal > 0.5) {
        float scan = 0.88 + 0.12 * sin(vUv.y * 700.0 + uTime * 8.0);
        col *= scan;
        col += (hash(vUv * 400.0) - 0.5) * 0.06;
      }
      col = clamp(col, 0.0, 64.0);
      col = mix(col, uFlash.rgb, uFlash.a);
      col *= 1.0 - uDark;
      float vig = smoothstep(0.95, 0.25, length(d * vec2(1.0, 1.15)));
      col *= mix(0.35, 1.0, vig);
      col += (hash(vUv * 900.0) - 0.5) * 0.025;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export type ExitKind = 'admit' | 'deny' | 'purge';

export interface SpawnOpts {
  cold: boolean; // shows cold on thermal (Driftborn)
  eyes: boolean; // eyes shine under the lamp
  sinks: boolean; // bubbles sink
}

/** Camera presets: position + look-at. */
const CAM = {
  wide: { p: new THREE.Vector3(0, 1.66, 6.3), l: new THREE.Vector3(0, 1.3, 0) },
  inspect: { p: new THREE.Vector3(0, 1.66, 5.5), l: new THREE.Vector3(0, 1.4, 0) },
  face: { p: new THREE.Vector3(0.05, 1.78, 4.35), l: new THREE.Vector3(0, 1.66, 0) },
  menu: { p: new THREE.Vector3(0.4, 1.85, 5.3), l: new THREE.Vector3(-1.15, 1.35, 0) },
  menuRtl: { p: new THREE.Vector3(-0.4, 1.85, 5.3), l: new THREE.Vector3(1.15, 1.35, 0) },
  menuTall: { p: new THREE.Vector3(0, 1.55, 6.4), l: new THREE.Vector3(0, 0.75, 0) },
};

type CamKey = keyof typeof CAM;

export class World {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(45, 1, 0.05, 60);
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private final: ShaderPass;
  private clock = new THREE.Clock();
  private t = 0;

  private camKey: CamKey = 'menu';
  private camPos = CAM.menu.p.clone();
  private camLook = CAM.menu.l.clone();
  private shakeAmt = 0;
  private flashColor = new THREE.Color();
  private flashAmt = 0;
  private darkAmt = 0;

  private snow: Snow;
  private bubbles: Bubbles;
  private caustics!: THREE.ShaderMaterial;
  private shafts: THREE.ShaderMaterial[] = [];
  private portholes: THREE.ShaderMaterial[] = [];
  private creatureX = -9;
  private creatureNext = 8;

  private key: THREE.SpotLight;
  private hemi: THREE.HemisphereLight;
  private rims: THREE.PointLight[] = [];
  private hatchLight: { L: THREE.PointLight; R: THREE.PointLight };
  private beacon: THREE.SpotLight;
  private lampLight: THREE.SpotLight;
  private lampCone: THREE.Mesh;
  private hatches: { L: THREE.Group; R: THREE.Group };
  private hatchOpen = { L: 0, R: 0 };
  private hatchTarget = { L: 0, R: 0 };
  private wheelL!: THREE.Object3D;
  private wheelR!: THREE.Object3D;
  private sonarRings: {
    mesh: THREE.Mesh;
    t: number;
    from: number;
    to: number;
    dur: number;
    delay: number;
    floor: boolean;
  }[] = [];
  private sparkles: THREE.Points;

  diver: Diver | null = null;
  private leaving: Diver[] = [];
  private drain!: THREE.Mesh;
  private drainSwirl!: THREE.Group;
  private drainOpen = 0;
  private drainTarget = 0;
  private spawnOpts: SpawnOpts = { cold: false, eyes: false, sinks: false };
  private breath = 0;

  lamp = false;
  thermal = false;
  private thermalSaved = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private thermalCache = new Map<string, THREE.ShaderMaterial>();
  private alarm = 0; // seconds of red alarm left
  private blackout = false;
  private silt = false;
  private leviathan = false;
  /** Busy with a jump scare: the game clock waits. */
  busy = false;
  quality: 'high' | 'low' = 'high';
  private frameTimes: number[] = [];
  onQualityDrop: (() => void) | null = null;
  autoQuality = true;

  constructor(canvas: HTMLCanvasElement) {
    const mobile = matchMedia('(pointer: coarse)').matches;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 1.75));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.22;
    this.scene.background = new THREE.Color(0x02121b);
    this.scene.fog = new THREE.FogExp2(0x03202c, 0.055);

    const sprite = spriteTexture();
    this.buildChamber();

    // Lights.
    this.hemi = new THREE.HemisphereLight(0x3d8fb0, 0x050a10, 0.45);
    this.scene.add(this.hemi);
    this.key = new THREE.SpotLight(0xd8f4ff, 26, 12, 0.62, 0.65, 1.6);
    this.key.position.set(0.3, 4.1, 1.2);
    this.key.target.position.set(0, 0.8, 0);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.bias = -0.0004;
    this.key.shadow.radius = 4;
    this.scene.add(this.key, this.key.target);
    for (const [x, c] of [
      [-3.2, 0x1ec8ff],
      [3.2, 0x3a6dff],
    ] as const) {
      const p = new THREE.PointLight(c, 4, 9, 1.6);
      p.position.set(x, 2.8, -2.8);
      this.rims.push(p);
      this.scene.add(p);
    }
    const front = new THREE.PointLight(0x6fd6ff, 1.6, 8, 1.5);
    front.position.set(0, 2.2, 3.2);
    this.rims.push(front);
    this.scene.add(front);
    this.hatchLight = {
      L: new THREE.PointLight(0x1a7dff, 2.5, 5, 1.6),
      R: new THREE.PointLight(0xffb14a, 2.5, 5, 1.6),
    };
    this.hatchLight.L.position.set(-3.9, 1.3, 0.2);
    this.hatchLight.R.position.set(3.9, 1.3, 0.2);
    this.scene.add(this.hatchLight.L, this.hatchLight.R);
    this.beacon = new THREE.SpotLight(0xff2a2a, 0, 12, 0.5, 0.5, 1.2);
    this.beacon.position.set(0, 4.0, -1);
    this.scene.add(this.beacon, this.beacon.target);
    this.lampLight = new THREE.SpotLight(0xffffff, 0, 10, 0.22, 0.45, 1.4);
    this.lampLight.position.set(0.6, 2.2, 4.6);
    this.lampLight.target.position.set(0, 1.75, 0);
    this.scene.add(this.lampLight, this.lampLight.target);
    const coneGeo = new THREE.ConeGeometry(0.55, 4.6, 32, 1, true);
    coneGeo.translate(0, -2.3, 0);
    coneGeo.rotateX(-Math.PI / 2);
    const coneMat = shaftMaterial(0xfff6dc, 0.0);
    this.lampCone = new THREE.Mesh(coneGeo, coneMat);
    this.lampCone.position.copy(this.lampLight.position);
    this.lampCone.lookAt(this.lampLight.target.position);
    this.lampCone.rotateY(Math.PI);
    this.scene.add(this.lampCone);
    this.shafts.push(coneMat);

    this.hatches = { L: this.buildHatch(-1), R: this.buildHatch(1) };

    // Water.
    this.snow = new Snow(mobile ? 420 : 700, sprite);
    this.scene.add(this.snow.points);
    this.bubbles = new Bubbles(260);
    this.scene.add(this.bubbles.mesh);
    const sg = new THREE.BufferGeometry();
    const sp = new Float32Array(40 * 3);
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.4 + Math.random() * 0.4;
      sp.set([Math.cos(a) * r, 0.2 + Math.random() * 1.9, Math.sin(a) * r], i * 3);
    }
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.sparkles = new THREE.Points(
      sg,
      new THREE.PointsMaterial({
        map: sprite,
        color: 0xffe08a,
        size: 0.09,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.sparkles.visible = false;
    this.scene.add(this.sparkles);

    // Post-processing: bloom for the neon and the glow of the lamp, then a lens/water pass.
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.65, 0.55, 0.78);
    this.composer.addPass(this.bloom);
    this.final = new ShaderPass(FinalShader);
    this.composer.addPass(this.final);
    this.composer.addPass(new OutputPass());

    this.resize();
    addEventListener('resize', () => this.resize());
    new ResizeObserver(() => this.resize()).observe(canvas);
    if (mobile) this.setQuality('low', false);
  }

  // building the lock
  private buildChamber(): void {
    const s = this.scene;
    const panel = panelTexture();
    panel.repeat.set(7, 1);
    const wallMat = new THREE.MeshStandardMaterial({
      map: panel,
      roughness: 0.55,
      metalness: 0.55,
      color: 0xb8c8d0,
    });
    const metal = new THREE.MeshStandardMaterial({ color: 0x6b7a86, roughness: 0.35, metalness: 0.85 });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1c242b, roughness: 0.5, metalness: 0.7 });

    // Floor.
    const grate = gratingTexture();
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(5.2, 48),
      new THREE.MeshStandardMaterial({ map: grate, roughness: 0.6, metalness: 0.6 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.userData.heat = 0.06;
    s.add(floor);
    this.caustics = causticsMaterial();
    const cau = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), this.caustics);
    cau.rotation.x = -Math.PI / 2;
    cau.position.y = 0.012;
    cau.userData.fx = true;
    s.add(cau);
    // Glowing drain ring in the centre of the floor.
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.025, 8, 64),
      new THREE.MeshBasicMaterial({ color: 0x29e0ff }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.02;
    ring.userData.heat = 0.3;
    s.add(ring);
    const ringMark = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.0, 64),
      new THREE.MeshBasicMaterial({ color: 0xffc63a, transparent: true, opacity: 0.45 }),
    );
    ringMark.rotation.x = -Math.PI / 2;
    ringMark.position.y = 0.015;
    s.add(ringMark);
    // The drain itself: closed until a purge opens it into a dark whirlpool.
    this.drain = new THREE.Mesh(
      new THREE.CircleGeometry(0.84, 48),
      new THREE.MeshBasicMaterial({
        color: 0x010407,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
        fog: false,
      }),
    );
    this.drain.rotation.x = -Math.PI / 2;
    this.drain.position.y = 0.017;
    this.drain.scale.setScalar(0.001);
    this.drain.renderOrder = 10;
    s.add(this.drain);
    // Three thin arcs that spin like a whirlpool.
    this.drainSwirl = new THREE.Group();
    const swirlMat = new THREE.MeshBasicMaterial({
      color: 0x29e0ff,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    });
    for (let i = 0; i < 3; i++) {
      const r = 0.22 + i * 0.2;
      const arc = new THREE.Mesh(
        new THREE.RingGeometry(r, r + 0.035, 32, 1, i * 2.1, Math.PI * 0.85),
        swirlMat,
      );
      arc.renderOrder = 11;
      this.drainSwirl.add(arc);
    }
    this.drainSwirl.rotation.x = -Math.PI / 2;
    this.drainSwirl.position.y = 0.019;
    this.drainSwirl.scale.setScalar(0.001);
    s.add(this.drainSwirl);

    // Curved wall.
    const R = 4.6;
    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(R, R, 4.4, 64, 1, true, Math.PI / 2 - 0.36, Math.PI + 0.72),
      wallMat,
    );
    wall.material.side = THREE.BackSide;
    wall.position.y = 2.2;
    wall.receiveShadow = true;
    wall.userData.heat = 0.08;
    s.add(wall);
    // Ribs.
    const ribGeo = new THREE.BoxGeometry(0.16, 4.4, 0.22);
    for (let i = 0; i <= 12; i++) {
      const th = Math.PI / 2 - 0.3 + (i / 12) * (Math.PI + 0.6);
      if (Math.abs(Math.sin(th)) > 0.97) continue; // keep the hatches clear
      const rib = new THREE.Mesh(ribGeo, metal);
      rib.position.set(Math.sin(th) * (R - 0.08), 2.2, Math.cos(th) * (R - 0.08));
      rib.rotation.y = th;
      rib.userData.heat = 0.1;
      s.add(rib);
    }
    // Side walls joining the curve to the window wall.
    for (const side of [-1, 1]) {
      const sw = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 4.4), wallMat);
      sw.position.set(side * 4.33, 2.2, 2.6);
      sw.rotation.y = (-side * Math.PI) / 2;
      sw.userData.heat = 0.08;
      s.add(sw);
    }
    // Ceiling with a ring light and pipes.
    const ceil = new THREE.Mesh(new THREE.CircleGeometry(5.2, 48), darkMetal);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = 4.4;
    s.add(ceil);
    const lightRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.3, 0.05, 8, 64),
      new THREE.MeshBasicMaterial({ color: 0xbff4ff }),
    );
    lightRing.rotation.x = Math.PI / 2;
    lightRing.position.set(0, 4.3, 0.4);
    lightRing.userData.heat = 0.9;
    s.add(lightRing);
    const pipeGeo = new THREE.CylinderGeometry(0.07, 0.07, 9, 12);
    for (const [z, y] of [
      [-3.6, 3.9],
      [-3.3, 4.1],
      [-3.9, 3.6],
    ]) {
      const pipe = new THREE.Mesh(
        pipeGeo,
        z === -3.3
          ? new THREE.MeshStandardMaterial({ color: 0x8a3b22, roughness: 0.5, metalness: 0.6 })
          : metal,
      );
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(0, y, z);
      s.add(pipe);
    }
    // Light shafts from the ceiling.
    for (const [x, z, c] of [
      [0, 0.4, 0x7fdcff],
      [-2.4, -2.6, 0x2ab3ff],
      [2.4, -2.6, 0x4b7dff],
    ] as const) {
      const mat = shaftMaterial(c, x === 0 ? 0.11 : 0.07);
      const cone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, x === 0 ? 1.6 : 1.0, 4.3, 32, 1, true),
        mat,
      );
      cone.position.set(x, 2.2, z);
      cone.userData.fx = true;
      this.shafts.push(mat);
      s.add(cone);
    }
    // Portholes in the back wall.
    for (const [x, off] of [
      [-2.1, 0],
      [2.1, 3.7],
    ] as const) {
      const th = Math.asin(x / R);
      const z = -Math.cos(th) * (R - 0.05);
      const g = new THREE.Group();
      g.position.set(x, 2.35, z);
      g.lookAt(0, 2.35, 0);
      const frame = new THREE.Mesh(
        new THREE.TorusGeometry(0.58, 0.09, 12, 40),
        new THREE.MeshStandardMaterial({ color: 0xb08d4c, metalness: 0.9, roughness: 0.3 }),
      );
      frame.userData.heat = 0.12;
      const mat = portholeMaterial(off);
      this.portholes.push(mat);
      const glass = new THREE.Mesh(new THREE.CircleGeometry(0.56, 40), mat);
      glass.position.z = -0.02;
      glass.userData.heat = 0.04;
      g.add(frame, glass);
      for (let i = 0; i < 8; i++) {
        const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), metal);
        const a = (i / 8) * Math.PI * 2;
        bolt.position.set(Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0.02);
        g.add(bolt);
      }
      s.add(g);
    }
    // Warning lights over the hatches.
    for (const side of [-1, 1]) {
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 12, 10),
        new THREE.MeshBasicMaterial({ color: side < 0 ? 0x2f8cff : 0xffb347 }),
      );
      lamp.position.set(side * 4.45, 2.45, 0);
      lamp.userData.heat = 0.8;
      s.add(lamp);
    }

    // The window frame between you and the lock, with bolts and glass.
    const outer = new THREE.Shape();
    outer.moveTo(-8, -5);
    outer.lineTo(8, -5);
    outer.lineTo(8, 7);
    outer.lineTo(-8, 7);
    outer.lineTo(-8, -5);
    const W = 3.9;
    const H = 2.05;
    const r = 0.42;
    const hole = new THREE.Path();
    hole.moveTo(-W / 2 + r, -H / 2);
    hole.lineTo(W / 2 - r, -H / 2);
    hole.quadraticCurveTo(W / 2, -H / 2, W / 2, -H / 2 + r);
    hole.lineTo(W / 2, H / 2 - r);
    hole.quadraticCurveTo(W / 2, H / 2, W / 2 - r, H / 2);
    hole.lineTo(-W / 2 + r, H / 2);
    hole.quadraticCurveTo(-W / 2, H / 2, -W / 2, H / 2 - r);
    hole.lineTo(-W / 2, -H / 2 + r);
    hole.quadraticCurveTo(-W / 2, -H / 2, -W / 2 + r, -H / 2);
    outer.holes.push(hole);
    const frameGeo = new THREE.ExtrudeGeometry(outer, {
      depth: 0.25,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.06,
      bevelSegments: 3,
      curveSegments: 10,
    });
    const frame = new THREE.Mesh(
      frameGeo,
      new THREE.MeshStandardMaterial({ color: 0x29343c, roughness: 0.45, metalness: 0.75 }),
    );
    frame.position.set(0, 1.62, 3.55);
    frame.userData.heat = 0.05;
    frame.userData.frame = true;
    s.add(frame);
    const boltGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.04, 10);
    boltGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const bx = Math.cos(a) * (W / 2 + 0.14);
      const by = Math.sin(a) * (H / 2 + 0.14);
      const k = Math.max((Math.abs(Math.cos(a)) * (W / 2 + 0.14)) / Math.abs(bx || 1), 1);
      const bolt = new THREE.Mesh(boltGeo, metal);
      bolt.position.set(
        Math.max(-W / 2 - 0.14, Math.min(W / 2 + 0.14, bx * k)),
        1.62 + Math.max(-H / 2 - 0.14, Math.min(H / 2 + 0.14, by * 1.6)),
        3.85,
      );
      s.add(bolt);
    }
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(W, H),
      new THREE.MeshBasicMaterial({
        map: smudgeTexture(),
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    glass.position.set(0, 1.62, 3.6);
    glass.userData.fx = true;
    s.add(glass);

    // The operator's console below the window.
    const desk = new THREE.Mesh(new THREE.BoxGeometry(5, 0.12, 1.0), darkMetal);
    desk.position.set(0, 0.92, 4.45);
    desk.rotation.x = 0.18;
    s.add(desk);
    const colors = [0x2dffb0, 0xffd23a, 0xff4d5e, 0x29d8ff, 0x2dffb0, 0x29d8ff];
    for (let i = 0; i < 18; i++) {
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.025, 0.06),
        new THREE.MeshBasicMaterial({ color: colors[i % colors.length] }),
      );
      b.position.set(-1.9 + i * 0.22 + (i > 8 ? 0.3 : 0), 0.99 + (i % 2) * 0.01, 4.2 - (i % 3) * 0.08);
      b.rotation.x = 0.18;
      b.userData.heat = 0.6;
      s.add(b);
    }
  }

  private buildHatch(side: -1 | 1): THREE.Group {
    const s = this.scene;
    const R = 4.6;
    const g = new THREE.Group();
    g.position.set(side * (R - 0.12), 1.15, 0);
    g.rotation.y = (-side * Math.PI) / 2;
    s.add(g);
    const brass = new THREE.MeshStandardMaterial({ color: 0xa7874a, metalness: 0.9, roughness: 0.3 });
    const doorMat = new THREE.MeshStandardMaterial({
      color: side < 0 ? 0x34505e : 0x4c4438,
      metalness: 0.7,
      roughness: 0.4,
    });
    const frame = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.13, 14, 48), brass);
    frame.userData.heat = 0.12;
    g.add(frame);
    // Tunnel behind the hatch: blue sea on the outer side, warm station on the inner side.
    const tunnel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 3, 24, 1, true),
      new THREE.MeshStandardMaterial({
        color: side < 0 ? 0x0c3550 : 0x5a4022,
        side: THREE.BackSide,
        emissive: side < 0 ? 0x05253a : 0x3a2408,
        roughness: 0.8,
      }),
    );
    tunnel.rotation.x = Math.PI / 2;
    tunnel.position.z = -1.5;
    tunnel.userData.heat = side < 0 ? 0.04 : 0.3;
    g.add(tunnel);
    const end = new THREE.Mesh(
      new THREE.CircleGeometry(0.95, 24),
      new THREE.MeshBasicMaterial({ color: side < 0 ? 0x0a4f7a : 0xffc070 }),
    );
    end.position.z = -2.9;
    g.add(end);
    // Door on a hinge.
    const hinge = new THREE.Group();
    hinge.position.set(-0.95, 0, 0);
    g.add(hinge);
    const door = new THREE.Mesh(new THREE.CylinderGeometry(0.93, 0.93, 0.12, 40), doorMat);
    door.rotation.x = Math.PI / 2;
    door.position.set(0.95, 0, 0);
    door.userData.heat = 0.1;
    hinge.add(door);
    const wheel = new THREE.Group();
    wheel.position.set(0.95, 0, 0.1);
    hinge.add(wheel);
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.035, 8, 32), brass));
    for (let i = 0; i < 3; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.04), brass);
      spoke.rotation.z = (i * Math.PI) / 3;
      wheel.add(spoke);
    }
    if (side < 0) this.wheelL = wheel;
    else this.wheelR = wheel;
    g.userData.hinge = hinge;
    return g;
  }

  // quality & size
  setQuality(q: 'high' | 'low', notify = true): void {
    this.quality = q;
    const mobile = matchMedia('(pointer: coarse)').matches;
    this.renderer.setPixelRatio(
      q === 'high' ? Math.min(devicePixelRatio, mobile ? 1.5 : 1.75) : Math.min(devicePixelRatio, 1),
    );
    this.renderer.shadowMap.enabled = q === 'high';
    this.key.castShadow = q === 'high';
    this.bloom.enabled = true;
    this.bloom.strength = q === 'high' ? 0.65 : 0.5;
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m && 'needsUpdate' in m) m.needsUpdate = true;
    });
    this.resize();
    if (notify) this.onQualityDrop?.();
  }

  resize(): void {
    const c = this.renderer.domElement;
    const w = c.clientWidth || innerWidth;
    const h = c.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    const pr = this.renderer.getPixelRatio();
    this.bloom.resolution.set((w * pr) / 2, (h * pr) / 2);
    this.camera.aspect = w / h;
    // Narrow (portrait) screens get a wider lens so the whole diver still fits.
    this.camera.fov = this.camera.aspect < 1 ? 45 + (1 - this.camera.aspect) * 30 : 45;
    this.camera.updateProjectionMatrix();
  }

  // director API
  setCamera(k: CamKey): void {
    this.camKey = k;
  }

  spawn(look: Look, opts: SpawnOpts, idle = false): void {
    if (this.diver) this.leaving.push(this.diver);
    const d = new Diver(look, opts.cold);
    this.spawnOpts = opts;
    this.diver = d;
    this.scene.add(d.group);
    if (this.thermal) this.applyThermal(d.group);
    this.sparkles.visible = look.golden;
    if (idle) {
      d.group.position.set(0, 0, 0);
      d.state = 'idle';
      return;
    }
    d.group.position.set(-5.6, 0, 0);
    d.group.rotation.y = Math.PI / 2;
    this.openHatch('L', 1.4);
    d.walkTo(0, 0, 3.6, 'walkIn');
  }

  exit(kind: ExitKind): void {
    const d = this.diver;
    if (!d) return;
    this.diver = null;
    this.leaving.push(d);
    this.sparkles.visible = false;
    if (kind === 'admit') {
      this.openHatch('R', 1.6);
      this.pulseHatchLight('R', 0x3dff9a);
      d.walkTo(5.8, 0, 3.4, 'walkOut');
    } else if (kind === 'deny') {
      this.openHatch('L', 1.6);
      d.walkTo(-5.8, 0, 3.4, 'walkOut');
    } else {
      this.alarm = 1.8;
      this.shake(0.35);
      this.flash(0xff2030, 0.25);
      this.drainTarget = 1;
      setTimeout(() => (this.drainTarget = 0), 1700);
      d.flush();
      const at = new THREE.Vector3();
      for (let i = 0; i < 50; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 0.9 + Math.random() * 0.8;
        this.bubbles.emit(at.set(Math.cos(a) * r, 0.05, Math.sin(a) * r), false, 0.2, 2.4);
      }
    }
  }

  /** A Driftborn got in: it turns and rushes the glass. Calls back when the scare is over. */
  scare(done: () => void): void {
    const d = this.diver;
    this.busy = true;
    if (!d) {
      this.busy = false;
      done();
      return;
    }
    this.diver = null;
    d.eyeGlow = 1;
    d.lunge();
    this.alarm = 1.2;
    this.camKey = 'inspect';
    setTimeout(() => {
      this.shake(0.6);
      this.flash(0xff0000, 0.35);
    }, 380);
    setTimeout(() => {
      this.darkAmt = 1;
      this.scene.remove(d.group);
      d.dispose();
    }, 1250);
    setTimeout(() => {
      this.busy = false;
      done();
    }, 1700);
  }

  private openHatch(side: 'L' | 'R', seconds: number): void {
    this.hatchTarget[side] = 1;
    setTimeout(() => (this.hatchTarget[side] = 0), seconds * 1000);
  }

  private pulseHatchLight(side: 'L' | 'R', color: number): void {
    const l = this.hatchLight[side];
    const prev = l.color.getHex();
    l.color.setHex(color);
    l.intensity = 8;
    setTimeout(() => {
      l.color.setHex(prev);
    }, 900);
  }

  setLamp(on: boolean): void {
    this.lamp = on;
  }

  setThermal(on: boolean): void {
    if (on === this.thermal) return;
    this.thermal = on;
    if (on) this.applyThermal(this.scene);
    else {
      for (const [m, mat] of this.thermalSaved) m.material = mat;
      this.thermalSaved.clear();
    }
    this.scene.traverse((o) => {
      if (o.userData.fx) o.visible = !on;
    });
    this.snow.points.visible = !on;
    this.bubbles.mesh.visible = !on;
    this.final.uniforms.uThermal.value = on ? 1 : 0;
    (this.scene.fog as THREE.FogExp2).density = on ? 0.02 : this.silt ? 0.11 : 0.055;
    this.scene.background = new THREE.Color(on ? 0x000006 : 0x02121b);
  }

  private applyThermal(root: THREE.Object3D): void {
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || o.userData.fx || this.thermalSaved.has(m) || m === this.lampCone) return;
      const orig = m.material as THREE.Material;
      const heat = (o.userData.heat as number | undefined) ?? 0.07;
      const transparent = Boolean(orig.transparent);
      const k = `${heat.toFixed(2)}${transparent}`;
      let tm = this.thermalCache.get(k);
      if (!tm) {
        tm = thermalMaterial(heat, transparent);
        this.thermalCache.set(k, tm);
      }
      this.thermalSaved.set(m, m.material);
      m.material = tm;
    });
  }

  /** Sonar: a ring goes out; one echo comes back from a human, two from a Driftborn. */
  sonar(echoes: number): void {
    this.addRing(3.5, 0.2, 0.55, 0, false);
    for (let i = 0; i < echoes; i++) {
      this.addRing(0.2, 3.5, 0.6, 0.55 + i * 0.5, false);
      this.addRing(0, 0, 0.9, 0.55 + i * 0.5, true);
    }
  }

  private addRing(from: number, to: number, dur: number, delay: number, floor: boolean): void {
    const geo = floor ? new THREE.RingGeometry(0.96, 1, 64) : new THREE.TorusGeometry(1, 0.012, 6, 64);
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        color: 0x4dfcff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    if (floor) {
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(0, 0.03, 0);
    }
    mesh.userData.fx = true;
    mesh.visible = !this.thermal;
    this.scene.add(mesh);
    this.sonarRings.push({ mesh, t: 0, from, to, dur, delay, floor });
  }

  shake(a: number): void {
    this.shakeAmt = Math.max(this.shakeAmt, a);
  }

  flash(color: number, a: number): void {
    this.flashColor.setHex(color);
    this.flashAmt = a;
  }

  setEvents(e: { blackout: boolean; silt: boolean; leviathan: boolean }): void {
    this.blackout = e.blackout;
    this.silt = e.silt;
    this.leviathan = e.leviathan;
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.setHex(e.silt ? 0x1d2a24 : 0x03202c);
    if (!this.thermal) fog.density = e.silt ? 0.11 : 0.055;
    this.snow.color = e.silt ? 0xc8c39a : 0x9fdcff;
    if (e.leviathan) this.creatureNext = 2;
  }

  /** Clear the lock (back to menu). */
  clear(): void {
    for (const d of [this.diver, ...this.leaving]) {
      if (!d) continue;
      this.scene.remove(d.group);
      d.dispose();
    }
    this.diver = null;
    this.leaving = [];
    this.sparkles.visible = false;
    this.setLamp(false);
    this.setThermal(false);
    this.setEvents({ blackout: false, silt: false, leviathan: false });
    this.busy = false;
  }

  /** Where the diver's head is on screen, in CSS pixels (for the speech bubble). */
  headScreen(): { x: number; y: number } | null {
    const d = this.diver;
    if (!d || d.state === 'flush') return null;
    const v = d.headWorld(new THREE.Vector3());
    v.y += 0.38;
    v.project(this.camera);
    const c = this.renderer.domElement;
    const r = c.getBoundingClientRect();
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  }

  // frame
  render(): void {
    const dt = Math.min(0.05, this.clock.getDelta());
    this.t += dt;
    const t = this.t;
    this.trackPerformance(dt);

    // Camera: smooth glide towards the preset, with a slow breathing sway and shake.
    let key = this.camKey;
    if (key === 'menu')
      key =
        this.camera.aspect < 0.9 ? 'menuTall' : document.documentElement.dir === 'rtl' ? 'menuRtl' : 'menu';
    const target = CAM[key];
    const k = 1 - Math.exp(-dt * 2.6);
    this.camPos.lerp(target.p, k);
    this.camLook.lerp(target.l, k);
    const sway = this.camKey === 'menu' ? 0.18 : 0.05;
    this.camera.position.set(
      this.camPos.x + Math.sin(t * 0.21) * sway,
      this.camPos.y + Math.sin(t * 0.33) * sway * 0.4,
      this.camPos.z + Math.cos(t * 0.17) * sway * 0.5,
    );
    if (this.shakeAmt > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeAmt * 0.2;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeAmt * 0.2;
      this.shakeAmt *= Math.exp(-dt * 6);
    }
    this.camera.lookAt(this.camLook);

    // Divers.
    if (this.diver) {
      this.diver.update(dt);
      this.diver.eyeGlow = this.lamp && this.spawnOpts.eyes ? 1 : 0;
      this.sparkles.position.copy(this.diver.group.position);
      this.sparkles.rotation.y += dt * 0.6;
      (this.sparkles.material as THREE.PointsMaterial).opacity = 0.6 + Math.sin(t * 5) * 0.35;
      // Breathing: a burst of bubbles every few seconds.
      this.breath -= dt;
      if (this.breath <= 0 && this.diver.state !== 'gone') {
        this.breath = 2.2 + Math.random() * 1.2;
        const n = 5 + Math.floor(Math.random() * 5);
        const sink = this.spawnOpts.sinks;
        const d = this.diver;
        for (let i = 0; i < n; i++) {
          setTimeout(() => {
            if (d.state === 'gone') return;
            const p = d.valveWorld(new THREE.Vector3());
            this.bubbles.emit(p, sink);
          }, i * 70);
        }
      }
    }
    // Drain whirlpool.
    this.drainOpen += (this.drainTarget - this.drainOpen) * Math.min(1, dt * (this.drainTarget ? 9 : 4));
    const ds = Math.max(0.001, this.drainOpen);
    this.drain.scale.setScalar(ds);
    this.drainSwirl.scale.setScalar(ds);
    this.drainSwirl.rotation.z -= dt * 9;
    this.leaving = this.leaving.filter((d) => {
      d.update(dt);
      if (d.state === 'gone') {
        this.scene.remove(d.group);
        d.dispose();
        return false;
      }
      return true;
    });

    // Hatches.
    for (const side of ['L', 'R'] as const) {
      this.hatchOpen[side] += (this.hatchTarget[side] - this.hatchOpen[side]) * Math.min(1, dt * 6);
      const hinge = this.hatches[side].userData.hinge as THREE.Group;
      hinge.rotation.y = -this.hatchOpen[side] * 1.9;
      (side === 'L' ? this.wheelL : this.wheelR).rotation.z = this.hatchOpen[side] * 4;
      const hl = this.hatchLight[side];
      hl.intensity += (2.5 + this.hatchOpen[side] * 5 - hl.intensity) * Math.min(1, dt * 4);
    }

    // Alarm, blackout and the operator's lamp.
    const alarmOn = this.alarm > 0;
    this.alarm = Math.max(0, this.alarm - dt);
    this.beacon.intensity = alarmOn ? 40 : 0;
    this.beacon.target.position.set(Math.cos(t * 9) * 3, 0, Math.sin(t * 9) * 3 - 1);
    let lightK = alarmOn ? 0.35 : 1;
    if (this.blackout) lightK *= Math.sin(t * 13) > 0.97 || Math.sin(t * 2.1) > 0.9 ? 0.05 : 0.22;
    this.key.intensity += (26 * lightK - this.key.intensity) * Math.min(1, dt * 10);
    this.hemi.intensity +=
      ((this.blackout ? 0.1 : 0.45) * (alarmOn ? 0.6 : 1) - this.hemi.intensity) * Math.min(1, dt * 6);
    this.hemi.color.setHex(alarmOn ? 0x8a1a1a : 0x3d8fb0);
    for (const r of this.rims)
      r.intensity +=
        ((this.blackout ? 0.6 : r === this.rims[2] ? 1.6 : 4) - r.intensity) * Math.min(1, dt * 6);
    this.lampLight.intensity += ((this.lamp ? 24 : 0) - this.lampLight.intensity) * Math.min(1, dt * 14);
    (this.lampCone.material as THREE.ShaderMaterial).uniforms.uStrength.value =
      (this.lampLight.intensity / 24) * 0.14;

    // Water.
    this.snow.current.set(0.03, this.drainOpen > 0.3 ? -1.6 : -0.03, 0);
    this.snow.update(dt, t);
    this.bubbles.update(dt, this.snow.current);
    this.caustics.uniforms.uTime.value = t;
    this.caustics.uniforms.uStrength.value = this.blackout ? 0.3 : 1;
    for (const s of this.shafts) s.uniforms.uTime.value = t;

    // Something passes behind the portholes now and then.
    this.creatureNext -= dt;
    if (this.creatureX < -8 && this.creatureNext <= 0) {
      this.creatureX = 2.2;
      this.creatureNext = this.leviathan ? 6 + Math.random() * 6 : 25 + Math.random() * 35;
    }
    if (this.creatureX > -8) {
      this.creatureX -= dt * (this.leviathan ? 0.22 : 0.15);
      if (this.creatureX < -2.2) this.creatureX = -9;
      if (this.leviathan && Math.random() < dt * 0.3) this.shake(0.08);
    }
    this.portholes.forEach((p, i) => {
      p.uniforms.uTime.value = t;
      p.uniforms.uCreature.value = this.creatureX + (i === 0 ? -0.0 : 4.2) - (i === 0 ? 0 : 0);
    });

    // Sonar rings.
    this.sonarRings = this.sonarRings.filter((r) => {
      r.t += dt;
      const x = (r.t - r.delay) / r.dur;
      const m = r.mesh.material as THREE.MeshBasicMaterial;
      if (x < 0) return true;
      if (x >= 1) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        m.dispose();
        return false;
      }
      if (r.floor) {
        const sc = 0.3 + x * 3.2;
        r.mesh.scale.set(sc, sc, sc);
        m.opacity = (1 - x) * 0.8;
      } else {
        const z = r.from + (r.to - r.from) * x;
        r.mesh.position.set(0, 1.4, z);
        const sc = r.from > r.to ? 2.4 - x * 1.8 : 0.4 + x * 2.2;
        r.mesh.scale.set(sc, sc, sc);
        m.opacity = Math.sin(x * Math.PI) * 0.9;
      }
      return true;
    });

    // Post.
    this.flashAmt *= Math.exp(-dt * 5);
    this.darkAmt *= Math.exp(-dt * 3.5);
    const u = this.final.uniforms;
    u.uTime.value = t;
    u.uFlash.value.set(this.flashColor.r, this.flashColor.g, this.flashColor.b, this.flashAmt);
    u.uDark.value = this.darkAmt;
    this.composer.render(dt);
  }

  private trackPerformance(dt: number): void {
    if (!this.autoQuality || this.quality === 'low' || document.hidden) return;
    this.frameTimes.push(dt);
    if (this.frameTimes.length < 150) return;
    const sorted = [...this.frameTimes].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    this.frameTimes = [];
    if (median > 1 / 45) this.setQuality('low');
  }
}
