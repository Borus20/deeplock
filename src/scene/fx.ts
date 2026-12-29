import * as THREE from 'three';

/** Procedural textures and small effect systems. No image files anywhere. */

function canvasTex(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D) => void,
  repeat = 1,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Metal floor grating. */
export function gratingTexture(): THREE.CanvasTexture {
  return canvasTex(
    256,
    256,
    (g) => {
      g.fillStyle = '#1b2329';
      g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 32) {
        for (let x = 0; x < 256; x += 32) {
          const grd = g.createLinearGradient(x, y, x + 32, y + 32);
          grd.addColorStop(0, '#3c4851');
          grd.addColorStop(1, '#232c33');
          g.fillStyle = grd;
          g.fillRect(x + 3, y + 3, 26, 26);
          g.fillStyle = '#0b1014';
          for (let i = 0; i < 4; i++) g.fillRect(x + 6 + i * 6, y + 7, 3, 18);
        }
      }
      // Wear and rust.
      for (let i = 0; i < 900; i++) {
        g.fillStyle = `rgba(${Math.random() < 0.3 ? '120,70,40' : '200,220,230'},${Math.random() * 0.06})`;
        g.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 6, 1 + Math.random() * 3);
      }
    },
    6,
  );
}

/** Riveted wall panels with a warning stripe. */
export function panelTexture(): THREE.CanvasTexture {
  return canvasTex(512, 256, (g) => {
    g.fillStyle = '#26323a';
    g.fillRect(0, 0, 512, 256);
    for (let x = 0; x < 512; x += 128) {
      const grd = g.createLinearGradient(x, 0, x + 128, 256);
      grd.addColorStop(0, '#34434d');
      grd.addColorStop(1, '#1e282f');
      g.fillStyle = grd;
      g.fillRect(x + 4, 4, 120, 200);
      g.fillStyle = '#7f8e98';
      for (let y = 14; y < 200; y += 30) {
        g.beginPath();
        g.arc(x + 12, y, 2.5, 0, Math.PI * 2);
        g.arc(x + 116, y, 2.5, 0, Math.PI * 2);
        g.fill();
      }
    }
    for (let x = -40; x < 512; x += 40) {
      g.fillStyle = '#d4a017';
      g.beginPath();
      g.moveTo(x, 256);
      g.lineTo(x + 20, 210);
      g.lineTo(x + 40, 210);
      g.lineTo(x + 20, 256);
      g.fill();
    }
    g.fillStyle = 'rgba(0,0,0,.55)';
    g.fillRect(0, 206, 512, 4);
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = `rgba(${Math.random() < 0.4 ? '90,50,25' : '180,200,210'},${Math.random() * 0.05})`;
      g.fillRect(Math.random() * 512, Math.random() * 256, 1 + Math.random() * 4, 1 + Math.random() * 10);
    }
  });
}

/** Glass smudges, used for the window between the operator and the lock. */
export function smudgeTexture(): THREE.CanvasTexture {
  const t = canvasTex(512, 256, (g) => {
    g.clearRect(0, 0, 512, 256);
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 256;
      const r = 10 + Math.random() * 60;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, 'rgba(255,255,255,0.06)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Diagonal reflection streaks.
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const x = 60 + i * 150 + Math.random() * 40;
      const grd = g.createLinearGradient(x, 0, x + 60, 0);
      grd.addColorStop(0, 'rgba(255,255,255,0)');
      grd.addColorStop(0.5, `rgba(200,240,255,${0.05 + Math.random() * 0.04})`);
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.save();
      g.translate(x, 0);
      g.transform(1, 0, -0.5, 1, 0, 0);
      g.fillStyle = grd;
      g.fillRect(-30, 0, 30 + Math.random() * 50, 256);
      g.restore();
    }
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.repeat.set(1, 1);
  return t;
}

export function spriteTexture(): THREE.CanvasTexture {
  const t = canvasTex(64, 64, (g) => {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.35, 'rgba(255,255,255,0.5)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.repeat.set(1, 1);
  return t;
}

// marine snow
export class Snow {
  readonly points: THREE.Points;
  private pos: Float32Array;
  private seed: Float32Array;
  current = new THREE.Vector3(0.02, -0.03, 0);
  private material: THREE.ShaderMaterial;

  constructor(count: number, sprite: THREE.Texture) {
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(count * 3);
    this.seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      this.pos[i * 3] = (Math.random() - 0.5) * 10;
      this.pos[i * 3 + 1] = Math.random() * 4.4;
      this.pos[i * 3 + 2] = -4.5 + Math.random() * 7.5;
      this.seed[i] = Math.random();
    }
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('seed', new THREE.BufferAttribute(this.seed, 1));
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        map: { value: sprite },
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(0x9fdcff) },
        uOpacity: { value: 0.55 },
      },
      vertexShader: /* glsl */ `
        attribute float seed;
        uniform float uTime;
        varying float vA;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float tw = 0.6 + 0.4 * sin(uTime * (1.0 + seed * 2.0) + seed * 40.0);
          vA = tw;
          gl_PointSize = (1.0 + seed * 2.6) * (16.0 / -mv.z);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D map;
        uniform vec3 uColor;
        uniform float uOpacity;
        varying float vA;
        void main() {
          float a = texture2D(map, gl_PointCoord).a;
          gl_FragColor = vec4(uColor, a * vA * uOpacity);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
  }

  set color(c: number) {
    this.material.uniforms.uColor.value.setHex(c);
  }

  update(dt: number, t: number): void {
    this.material.uniforms.uTime.value = t;
    const p = this.pos;
    const c = this.current;
    for (let i = 0; i < this.seed.length; i++) {
      const s = this.seed[i];
      p[i * 3] += (c.x * (0.6 + s) + Math.sin(t * 0.3 + s * 20) * 0.03) * dt;
      p[i * 3 + 1] += (c.y * (0.5 + s) + Math.cos(t * 0.4 + s * 30) * 0.02) * dt;
      p[i * 3 + 2] += c.z * dt;
      if (p[i * 3] < -5) p[i * 3] += 10;
      if (p[i * 3] > 5) p[i * 3] -= 10;
      if (p[i * 3 + 1] < 0) p[i * 3 + 1] += 4.4;
      if (p[i * 3 + 1] > 4.4) p[i * 3 + 1] -= 4.4;
    }
    (this.points.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
}

// bubbles
interface Bubble {
  alive: boolean;
  p: THREE.Vector3;
  v: THREE.Vector3;
  size: number;
  life: number;
  phase: number;
}

export class Bubbles {
  readonly mesh: THREE.InstancedMesh;
  private list: Bubble[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();

  constructor(count: number) {
    const geo = new THREE.SphereGeometry(1, 10, 8);
    const mat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          vec4 p = vec4(position, 1.0);
          #ifdef USE_INSTANCING
            p = instanceMatrix * p;
          #endif
          vec4 mv = modelViewMatrix * p;
          vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
          vV = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
          float rim = pow(f, 2.2);
          float spec = smoothstep(0.85, 1.0, dot(normalize(vN), normalize(vec3(-0.4, 0.7, 0.6))));
          gl_FragColor = vec4(vec3(0.75, 0.95, 1.0) * (rim * 1.4 + spec * 2.0), rim * 0.9 + spec);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < count; i++) {
      this.list.push({
        alive: false,
        p: new THREE.Vector3(),
        v: new THREE.Vector3(),
        size: 0,
        life: 0,
        phase: 0,
      });
      this.m.makeScale(0, 0, 0);
      this.mesh.setMatrixAt(i, this.m);
    }
  }

  emit(at: THREE.Vector3, sink: boolean, spread = 0.03, speed = 1): void {
    const b = this.list.find((x) => !x.alive);
    if (!b) return;
    b.alive = true;
    b.p
      .copy(at)
      .add(
        new THREE.Vector3(
          (Math.random() - 0.5) * spread,
          (Math.random() - 0.5) * spread,
          (Math.random() - 0.5) * spread,
        ),
      );
    b.v.set(
      (Math.random() - 0.5) * 0.1,
      (sink ? -1 : 1) * (0.45 + Math.random() * 0.35) * speed,
      (Math.random() - 0.5) * 0.1,
    );
    b.size = 0.012 + Math.random() * 0.03;
    b.life = 0;
    b.phase = Math.random() * 10;
  }

  update(dt: number, current: THREE.Vector3): void {
    for (let i = 0; i < this.list.length; i++) {
      const b = this.list[i];
      if (!b.alive) continue;
      b.life += dt;
      b.p.addScaledVector(b.v, dt);
      b.p.x += (Math.sin(b.life * 6 + b.phase) * 0.12 + current.x * 3) * dt;
      b.p.z += Math.cos(b.life * 5 + b.phase) * 0.08 * dt;
      const grow = 1 + Math.min(1.5, b.life * 0.4);
      if (b.p.y > 4.3 || b.p.y < 0.02 || b.life > 7 || Math.abs(b.p.x) > 6) b.alive = false;
      const sc = b.alive ? b.size * grow : 0;
      this.s.set(sc, sc * (0.85 + Math.sin(b.life * 12 + b.phase) * 0.12), sc);
      this.m.compose(b.p, this.q, this.s);
      this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// caustics on the floor
export function causticsMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uStrength: { value: 1 }, uColor: { value: new THREE.Color(0x5fd8ff) } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uStrength;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vW;
      float caustic(vec2 p, float t) {
        vec2 i = p;
        float c = 1.0;
        float inten = 0.005;
        for (int n = 0; n < 4; n++) {
          float tt = t * (1.0 - (3.5 / float(n + 1)));
          i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
          vec2 q = vec2(sin(i.x + tt), cos(i.y + tt));
          q = sign(q) * max(abs(q), vec2(0.001));
          c += 1.0 / max(length(vec2(p.x / (q.x / inten), p.y / (q.y / inten))), 0.001);
        }
        c /= 4.0;
        c = 1.17 - pow(clamp(c, 0.0, 2.0), 1.4);
        return clamp(pow(abs(c), 8.0), 0.0, 1.0);
      }
      void main() {
        float c = caustic(vW.xz * 1.6, uTime * 0.5);
        float fade = smoothstep(4.8, 1.0, length(vW.xz));
        gl_FragColor = vec4(uColor * c * 0.28 * uStrength * fade, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/** Soft additive light shaft under a ceiling lamp. */
export function shaftMaterial(color: number, strength: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uStrength: { value: strength },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uStrength;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float edge = pow(abs(dot(vN, vV)), 1.6);
        float along = pow(vUv.y, 1.4);
        float flick = 0.85 + 0.15 * sin(uTime * 2.3 + vUv.x * 20.0);
        gl_FragColor = vec4(uColor * edge * along * flick * uStrength, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/** What you see through a porthole: deep water, specks of light and, now and then, something huge. */
export function portholeMaterial(offset: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uCreature: { value: -9 }, uOffset: { value: offset } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uCreature;
      uniform float uOffset;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      void main() {
        vec2 p = vUv - 0.5;
        vec3 col = mix(vec3(0.0, 0.03, 0.06), vec3(0.0, 0.12, 0.2), vUv.y);
        // Drifting bioluminescent specks.
        vec2 g = vUv * 14.0 + vec2(uTime * 0.05 + uOffset, uTime * 0.02);
        vec2 id = floor(g);
        vec2 f = fract(g) - 0.5;
        float h = hash(id);
        float speck = smoothstep(0.08, 0.0, length(f - vec2(h - 0.5, fract(h * 7.0) - 0.5) * 0.6)) * step(0.82, h);
        col += vec3(0.2, 0.9, 1.0) * speck * (0.5 + 0.5 * sin(uTime * 2.0 + h * 30.0));
        // The creature: a long dark body with one pale eye, sliding past.
        vec2 c = p - vec2(uCreature + uOffset * 0.0, sin(uTime * 0.6) * 0.05);
        float body = length(c * vec2(0.35, 1.6)) - 0.18;
        float tail = length((c - vec2(0.55, 0.0)) * vec2(0.9, 3.0)) - 0.12;
        float shape = min(body, tail);
        float sil = smoothstep(0.02, -0.02, shape);
        col = mix(col, vec3(0.0, 0.005, 0.01), sil * 0.92);
        float eye = smoothstep(0.03, 0.0, length(c - vec2(-0.42, 0.03)));
        col += vec3(0.9, 1.0, 0.7) * eye * 1.5;
        float r = length(p);
        col *= smoothstep(0.52, 0.3, r);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

/** False-colour heat palette for the thermal camera. */
export function thermalMaterial(heat: number, transparent: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uHeat: { value: heat }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec4 p = vec4(position, 1.0);
        vec3 n = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
          n = mat3(instanceMatrix) * n;
        #endif
        vec4 mv = modelViewMatrix * p;
        vN = normalize(normalMatrix * n);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uHeat;
      varying vec3 vN;
      varying vec3 vV;
      vec3 palette(float h) {
        vec3 c0 = vec3(0.0, 0.0, 0.02);
        vec3 c1 = vec3(0.05, 0.05, 0.45);
        vec3 c2 = vec3(0.45, 0.05, 0.6);
        vec3 c3 = vec3(0.95, 0.15, 0.15);
        vec3 c4 = vec3(1.0, 0.6, 0.05);
        vec3 c5 = vec3(1.0, 1.0, 0.6);
        if (h < 0.2) return mix(c0, c1, h / 0.2);
        if (h < 0.4) return mix(c1, c2, (h - 0.2) / 0.2);
        if (h < 0.6) return mix(c2, c3, (h - 0.4) / 0.2);
        if (h < 0.8) return mix(c3, c4, (h - 0.6) / 0.2);
        return mix(c4, c5, (h - 0.8) / 0.2);
      }
      void main() {
        float facing = abs(dot(vN, vV));
        float h = clamp(uHeat * (0.7 + 0.4 * facing), 0.0, 1.0);
        gl_FragColor = vec4(palette(h), ${transparent ? '0.3' : '1.0'});
      }`,
    transparent,
    depthWrite: !transparent,
  });
}
