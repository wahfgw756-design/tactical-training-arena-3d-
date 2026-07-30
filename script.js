/**
 * Tactical Training Arena 3D
 * Pure Vanilla JavaScript & WebGL2 3D Tactical FPS Engine
 *
 * Core Modules:
 * - Math3D (Vec3, Mat4, Ray, AABB)
 * - SoundManager (Web Audio API Synthesizer)
 * - WebGLRenderer & Shader Pipeline
 * - TacticalMap Geometry & Collision Generator
 * - Weapon & Equipment System (Primary, Secondary, Melee)
 * - BotAI & Target Dummy Manager
 * - Player Controller (WASD, Mouse Look, Physics, Collision, Footsteps)
 * - Particle & FX Pool
 * - Game Engine & HUD Manager
 */

// ==========================================================================
// 1. MATH & VECTOR / MATRIX LIBRARY
// ==========================================================================

class Vec3 {
  constructor(x = 0, y = 0, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
  }

  set(x, y, z) {
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }

  copy(v) {
    this.x = v.x;
    this.y = v.y;
    this.z = v.z;
    return this;
  }

  clone() {
    return new Vec3(this.x, this.y, this.z);
  }

  add(v) {
    this.x += v.x;
    this.y += v.y;
    this.z += v.z;
    return this;
  }

  sub(v) {
    this.x -= v.x;
    this.y -= v.y;
    this.z -= v.z;
    return this;
  }

  scale(s) {
    this.x *= s;
    this.y *= s;
    this.z *= s;
    return this;
  }

  lengthSq() {
    return this.x * this.x + this.y * this.y + this.z * this.z;
  }

  length() {
    return Math.sqrt(this.lengthSq());
  }

  normalize() {
    const len = this.length();
    if (len > 0.00001) {
      this.x /= len;
      this.y /= len;
      this.z /= len;
    }
    return this;
  }

  dot(v) {
    return this.x * v.x + this.y * v.y + this.z * v.z;
  }

  cross(v) {
    const x = this.y * v.z - this.z * v.y;
    const y = this.z * v.x - this.x * v.z;
    const z = this.x * v.y - this.y * v.x;
    return this.set(x, y, z);
  }

  distance(v) {
    const dx = this.x - v.x;
    const dy = this.y - v.y;
    const dz = this.z - v.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  distanceTo(v) {
    return this.distance(v);
  }

  lerp(v, t) {
    this.x += (v.x - this.x) * t;
    this.y += (v.y - this.y) * t;
    this.z += (v.z - this.z) * t;
    return this;
  }
}

class Mat4 {
  constructor() {
    this.m = new Float32Array(16);
    this.identity();
  }

  identity() {
    this.m.fill(0);
    this.m[0] = 1;
    this.m[5] = 1;
    this.m[10] = 1;
    this.m[15] = 1;
    return this;
  }

  copy(mat) {
    this.m.set(mat.m);
    return this;
  }

  multiply(b) {
    const a = this.m;
    const bm = b.m;
    const res = new Float32Array(16);

    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        res[j * 4 + i] =
          a[i] * bm[j * 4] +
          a[4 + i] * bm[j * 4 + 1] +
          a[8 + i] * bm[j * 4 + 2] +
          a[12 + i] * bm[j * 4 + 3];
      }
    }
    this.m.set(res);
    return this;
  }

  perspective(fovRadians, aspect, near, far) {
    this.identity();
    const f = 1.0 / Math.tan(fovRadians / 2);
    const rangeInv = 1.0 / (near - far);

    this.m[0] = f / aspect;
    this.m[5] = f;
    this.m[10] = (far + near) * rangeInv;
    this.m[11] = -1;
    this.m[14] = 2 * far * near * rangeInv;
    this.m[15] = 0;
    return this;
  }

  lookAt(eye, target, up) {
    const zAxis = new Vec3().copy(eye).sub(target).normalize();
    const xAxis = new Vec3().copy(up).cross(zAxis).normalize();
    const yAxis = new Vec3().copy(zAxis).cross(xAxis);

    this.identity();
    this.m[0] = xAxis.x;
    this.m[4] = xAxis.y;
    this.m[8] = xAxis.z;

    this.m[1] = yAxis.x;
    this.m[5] = yAxis.y;
    this.m[9] = yAxis.z;

    this.m[2] = zAxis.x;
    this.m[6] = zAxis.y;
    this.m[10] = zAxis.z;

    this.m[12] = -xAxis.dot(eye);
    this.m[13] = -yAxis.dot(eye);
    this.m[14] = -zAxis.dot(eye);
    return this;
  }

  translate(v) {
    const t = new Mat4();
    t.m[12] = v.x;
    t.m[13] = v.y;
    t.m[14] = v.z;
    return this.multiply(t);
  }

  rotateX(rad) {
    const r = new Mat4();
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    r.m[5] = c;
    r.m[6] = s;
    r.m[9] = -s;
    r.m[10] = c;
    return this.multiply(r);
  }

  rotateY(rad) {
    const r = new Mat4();
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    r.m[0] = c;
    r.m[2] = -s;
    r.m[8] = s;
    r.m[10] = c;
    return this.multiply(r);
  }

  rotateZ(rad) {
    const r = new Mat4();
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    r.m[0] = c;
    r.m[1] = s;
    r.m[4] = -s;
    r.m[5] = c;
    return this.multiply(r);
  }

  scale(v) {
    const s = new Mat4();
    s.m[0] = v.x;
    s.m[5] = v.y;
    s.m[10] = v.z;
    return this.multiply(s);
  }
}

class AABB {
  constructor(minX, minY, minZ, maxX, maxY, maxZ) {
    this.min = new Vec3(minX, minY, minZ);
    this.max = new Vec3(maxX, maxY, maxZ);
  }

  intersectsAABB(other) {
    return (
      this.min.x <= other.max.x &&
      this.max.x >= other.min.x &&
      this.min.y <= other.max.y &&
      this.max.y >= other.min.y &&
      this.min.z <= other.max.z &&
      this.max.z >= other.min.z
    );
  }

  intersectsRay(rayOrigin, rayDir, maxDistance = 1000) {
    let tmin = 0;
    let tmax = maxDistance;

    const dirs = [rayDir.x, rayDir.y, rayDir.z];
    const origs = [rayOrigin.x, rayOrigin.y, rayOrigin.z];
    const mins = [this.min.x, this.min.y, this.min.z];
    const maxs = [this.max.x, this.max.y, this.max.z];

    for (let i = 0; i < 3; i++) {
      if (Math.abs(dirs[i]) < 0.000001) {
        if (origs[i] < mins[i] || origs[i] > maxs[i]) return null;
      } else {
        const ood = 1.0 / dirs[i];
        let t1 = (mins[i] - origs[i]) * ood;
        let t2 = (maxs[i] - origs[i]) * ood;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        if (t1 > tmin) tmin = t1;
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) return null;
      }
    }
    return tmin;
  }
}

// ==========================================================================
// 2. PROCEDURAL WEB AUDIO SYNTHESIZER
// ==========================================================================

class SoundManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.volume = 0.8;
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioContextClass();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
      this.initialized = true;
    } catch (e) {
      console.warn('Web Audio API not supported', e);
    }
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  playShot(type = 'rifle') {
    if (!this.initialized || !this.ctx) return;
    this.resume();

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    // Noise buffer for punchy gunshot transient
    const bufferSize = this.ctx.sampleRate * 0.15;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'lowpass';

    const noiseGain = this.ctx.createGain();

    if (type === 'rifle') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(40, now + 0.12);

      gain.gain.setValueAtTime(0.7, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);

      noiseFilter.frequency.setValueAtTime(2500, now);
      noiseFilter.frequency.exponentialRampToValueAtTime(400, now + 0.15);

      noiseGain.gain.setValueAtTime(0.9, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
    } else if (type === 'pistol') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(60, now + 0.08);

      gain.gain.setValueAtTime(0.5, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);

      noiseFilter.frequency.setValueAtTime(3500, now);
      noiseFilter.frequency.exponentialRampToValueAtTime(600, now + 0.1);

      noiseGain.gain.setValueAtTime(0.6, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
    } else {
      // Melee blade
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.1);

      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);

      noiseFilter.frequency.setValueAtTime(1200, now);
      noiseGain.gain.setValueAtTime(0.2, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
    }

    osc.connect(gain);
    gain.connect(this.masterGain);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.15);
    noise.start(now);
    noise.stop(now + 0.15);
  }

  playHitMarker(isHeadshot = false) {
    if (!this.initialized || !this.ctx) return;
    this.resume();

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    if (isHeadshot) {
      osc.frequency.setValueAtTime(1200, now);
      osc.frequency.exponentialRampToValueAtTime(1800, now + 0.08);
      gain.gain.setValueAtTime(0.5, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
    } else {
      osc.frequency.setValueAtTime(800, now);
      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.06);
    }

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + (isHeadshot ? 0.12 : 0.06));
  }

  playFootstep() {
    if (!this.initialized || !this.ctx) return;
    this.resume();

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(80, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.08);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.08);
  }

  playReload() {
    if (!this.initialized || !this.ctx) return;
    this.resume();

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(350, now);
    osc.frequency.setValueAtTime(550, now + 0.1);

    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.25);
  }

  playBlastSound() {
    if (!this.initialized || !this.ctx) return;
    this.resume();

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(25, now + 0.35);

    gain.gain.setValueAtTime(0.95, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.4);
  }

  playDashSound() {
    if (!this.initialized || !this.ctx) return;
    this.resume();

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(850, now + 0.15);

    gain.gain.setValueAtTime(0.65, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.18);
  }

  playShockwaveSound() {
    if (!this.initialized || !this.ctx) return;
    this.resume();

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.3);

    gain.gain.setValueAtTime(0.8, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.35);
  }

  playHurt() {
    if (!this.initialized || !this.ctx) return;
    this.resume();

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.18);

    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.2);
  }

  playAmmoPickup() {
    if (!this.initialized || !this.ctx) return;
    this.resume();

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.setValueAtTime(660, now + 0.08);
    osc.frequency.setValueAtTime(880, now + 0.16);

    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.26);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.26);
  }

  playWaveFanfare() {
    if (!this.initialized || !this.ctx) return;
    this.resume();

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.setValueAtTime(554.37, now + 0.12);
    osc.frequency.setValueAtTime(659.25, now + 0.24);
    osc.frequency.setValueAtTime(880, now + 0.36);

    gain.gain.setValueAtTime(0.65, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.55);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.55);
  }
}

// ==========================================================================
// 3. WEBGL2 SHADERS & RENDERER PIPELINE
// ==========================================================================

const VS_WORLD = `#version 300 es
in vec3 aPosition;
in vec3 aNormal;
in vec4 aColor;

uniform mat4 uModel;
uniform mat4 uView;
uniform mat4 uProjection;

out vec3 vNormal;
out vec3 vWorldPos;
out vec4 vColor;

void main() {
    vec4 worldPos = uModel * vec4(aPosition, 1.0);
    vWorldPos = worldPos.xyz;
    vNormal = mat3(uModel) * aNormal;
    vColor = aColor;
    gl_Position = uProjection * uView * worldPos;
}
`;

const FS_WORLD = `#version 300 es
precision highp float;

in vec3 vNormal;
in vec3 vWorldPos;
in vec4 vColor;

uniform vec3 uLightDir;
uniform vec3 uCameraPos;
uniform vec3 uFogColor;

out vec4 fragColor;

void main() {
    vec3 norm = normalize(vNormal);
    vec3 lightDir = normalize(uLightDir);
    
    // Ambient + Diffuse Lighting
    float ambient = 0.35;
    float diff = max(dot(norm, lightDir), 0.0) * 0.65;
    float light = ambient + diff;
    
    vec3 baseColor = vColor.rgb * light;
    
    // Distance Fog
    float dist = length(uCameraPos - vWorldPos);
    float fogFactor = clamp((dist - 10.0) / 45.0, 0.0, 0.85);
    vec3 finalColor = mix(baseColor, uFogColor, fogFactor);
    
    fragColor = vec4(finalColor, vColor.a);
}
`;

const VS_WEAPON = `#version 300 es
in vec3 aPosition;
in vec3 aNormal;
in vec4 aColor;

uniform mat4 uModel;
uniform mat4 uProjection;

out vec3 vNormal;
out vec4 vColor;

void main() {
    vNormal = mat3(uModel) * aNormal;
    vColor = aColor;
    gl_Position = uProjection * uModel * vec4(aPosition, 1.0);
}
`;

const FS_WEAPON = `#version 300 es
precision highp float;

in vec3 vNormal;
in vec4 vColor;

out vec4 fragColor;

void main() {
    vec3 norm = normalize(vNormal);
    vec3 lightDir = normalize(vec3(0.4, 0.8, 0.5));
    float diff = max(dot(norm, lightDir), 0.0) * 0.6 + 0.4;
    fragColor = vec4(vColor.rgb * diff, vColor.a);
}
`;

class WebGLRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true });
    this.qualityScale = 1.0;

    if (!this.gl) {
      document.getElementById('webgl-error').classList.remove('hidden');
      throw new Error('WebGL2 not supported');
    }

    this.initPipeline();
    this.resize();
  }

  setQuality(scale) {
    this.qualityScale = scale;
    this.resize();
  }

  resize() {
    const width = Math.floor(window.innerWidth * this.qualityScale);
    const height = Math.floor(window.innerHeight * this.qualityScale);

    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.gl.viewport(0, 0, this.gl.canvas.width, this.gl.canvas.height);
  }

  createShader(type, source) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error('Shader compilation error: ' + info);
    }
    return shader;
  }

  createProgram(vsSource, fsSource) {
    const gl = this.gl;
    const vs = this.createShader(gl.VERTEX_SHADER, vsSource);
    const fs = this.createShader(gl.FRAGMENT_SHADER, fsSource);
    const program = gl.createProgram();

    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const info = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw new Error('Program link error: ' + info);
    }
    return program;
  }

  initPipeline() {
    const gl = this.gl;

    // World Shader Program
    this.worldProg = this.createProgram(VS_WORLD, FS_WORLD);
    this.worldLocs = {
      aPosition: gl.getAttribLocation(this.worldProg, 'aPosition'),
      aNormal: gl.getAttribLocation(this.worldProg, 'aNormal'),
      aColor: gl.getAttribLocation(this.worldProg, 'aColor'),
      uModel: gl.getUniformLocation(this.worldProg, 'uModel'),
      uView: gl.getUniformLocation(this.worldProg, 'uView'),
      uProjection: gl.getUniformLocation(this.worldProg, 'uProjection'),
      uLightDir: gl.getUniformLocation(this.worldProg, 'uLightDir'),
      uCameraPos: gl.getUniformLocation(this.worldProg, 'uCameraPos'),
      uFogColor: gl.getUniformLocation(this.worldProg, 'uFogColor'),
    };

    // Weapon Shader Program
    this.weaponProg = this.createProgram(VS_WEAPON, FS_WEAPON);
    this.weaponLocs = {
      aPosition: gl.getAttribLocation(this.weaponProg, 'aPosition'),
      aNormal: gl.getAttribLocation(this.weaponProg, 'aNormal'),
      aColor: gl.getAttribLocation(this.weaponProg, 'aColor'),
      uModel: gl.getUniformLocation(this.weaponProg, 'uModel'),
      uProjection: gl.getUniformLocation(this.weaponProg, 'uProjection'),
    };

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.clearColor(0.08, 0.12, 0.18, 1.0);
  }

  createMeshBuffer(vertices, normals, colors, indices) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    // Positions
    const posBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

    // Normals
    const normBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

    // Colors
    const colorBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(colors), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);

    // Indices
    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    gl.bindVertexArray(null);

    return {
      vao,
      indexCount: indices.length,
    };
  }
}

// ==========================================================================
// 4. PROCEDURAL MAP GEOMETRY & COLLISION GENERATOR
// ==========================================================================

class TacticalMap {
  constructor(renderer) {
    this.renderer = renderer;
    this.colliders = []; // AABB array for wall/crate physics
    this.spawnPoints = [
      new Vec3(-18, 1, -18), // Alpha Spawn
      new Vec3(18, 1, 18),   // Bravo Spawn
    ];
    this.mesh = this.generateMapGeometry();
  }

  generateMapGeometry() {
    const vertices = [];
    const normals = [];
    const colors = [];
    const indices = [];

    let vertexOffset = 0;

    const addBox = (minX, minY, minZ, maxX, maxY, maxZ, color, isCollider = true) => {
      if (isCollider) {
        this.colliders.push(new AABB(minX, minY, minZ, maxX, maxY, maxZ));
      }

      const r = color[0], g = color[1], b = color[2], a = color[3] !== undefined ? color[3] : 1.0;

      // 6 faces * 4 vertices = 24 vertices
      const faceVerts = [
        // Front (+Z)
        minX, minY, maxZ,  maxX, minY, maxZ,  maxX, maxY, maxZ,  minX, maxY, maxZ,
        // Back (-Z)
        maxX, minY, minZ,  minX, minY, minZ,  minX, maxY, minZ,  maxX, maxY, minZ,
        // Top (+Y)
        minX, maxY, maxZ,  maxX, maxY, maxZ,  maxX, maxY, minZ,  minX, maxY, minZ,
        // Bottom (-Y)
        minX, minY, minZ,  maxX, minY, minZ,  maxX, minY, maxZ,  minX, minY, maxZ,
        // Right (+X)
        maxX, minY, maxZ,  maxX, minY, minZ,  maxX, maxY, minZ,  maxX, maxY, maxZ,
        // Left (-X)
        minX, minY, minZ,  minX, minY, maxZ,  minX, maxY, maxZ,  minX, maxY, minZ,
      ];

      const faceNorms = [
        0, 0, 1,   0, 0, 1,   0, 0, 1,   0, 0, 1,
        0, 0, -1,  0, 0, -1,  0, 0, -1,  0, 0, -1,
        0, 1, 0,   0, 1, 0,   0, 1, 0,   0, 1, 0,
        0, -1, 0,  0, -1, 0,  0, -1, 0,  0, -1, 0,
        1, 0, 0,   1, 0, 0,   1, 0, 0,   1, 0, 0,
        -1, 0, 0, -1, 0, 0,  -1, 0, 0,  -1, 0, 0,
      ];

      for (let i = 0; i < 24; i++) {
        vertices.push(faceVerts[i * 3], faceVerts[i * 3 + 1], faceVerts[i * 3 + 2]);
        normals.push(faceNorms[i * 3], faceNorms[i * 3 + 1], faceNorms[i * 3 + 2]);
        colors.push(r, g, b, a);
      }

      for (let f = 0; f < 6; f++) {
        const o = vertexOffset + f * 4;
        indices.push(o, o + 1, o + 2, o, o + 2, o + 3);
      }

      vertexOffset += 24;
    };

    // Color Palettes (Soft, eye-friendly, popular tactical slate palette)
    const cFloor = [0.18, 0.22, 0.28];
    const cFloorTile = [0.24, 0.30, 0.38];
    const cWall = [0.30, 0.38, 0.48];
    const cWallTrim = [0.22, 0.74, 0.97];
    const cCrate = [0.72, 0.52, 0.32];
    const cCoverBarrier = [0.38, 0.46, 0.56];
    const cPlatform = [0.32, 0.40, 0.50];
    const cSpawnAlpha = [0.20, 0.50, 0.90];
    const cSpawnBravo = [0.90, 0.30, 0.30];

    // 1. Main Floor (50m x 50m)
    addBox(-25, -0.5, -25, 25, 0, 25, cFloor, true);

    // Floor Grid Tile Details
    for (let x = -20; x <= 20; x += 10) {
      for (let z = -20; z <= 20; z += 10) {
        addBox(x - 4.8, 0.001, z - 4.8, x + 4.8, 0.005, z + 4.8, cFloorTile, false);
      }
    }

    // Spawn Pad Markings
    addBox(-20, 0.006, -20, -16, 0.01, -16, cSpawnAlpha, false);
    addBox(16, 0.006, 16, 20, 0.01, 20, cSpawnBravo, false);

    // 2. Outer Perimeter Boundary Walls (Height 6m)
    addBox(-25, 0, -25, 25, 6, -24, cWall, true); // North
    addBox(-25, 0, 24, 25, 6, 25, cWall, true);  // South
    addBox(-25, 0, -25, -24, 6, 25, cWall, true); // West
    addBox(24, 0, -25, 25, 6, 25, cWall, true);  // East

    // Wall Top Trims
    addBox(-25, 5.8, -25, 25, 6.1, -23.8, cWallTrim, false);
    addBox(-25, 5.8, 23.8, 25, 6.1, 25, cWallTrim, false);

    // 3. Central Courtyard Elevated Platform & Ramp
    addBox(-6, 0, -6, 6, 1.8, 6, cPlatform, true);
    // Platform Stairs / Ramp
    addBox(-6, 0, 6, 6, 0.9, 9, cPlatform, true);

    // 4. Tactical Cover Crates & Concrete Barriers
    // Courtyard Cover
    addBox(-3, 1.8, -3, 3, 2.8, 0, cCoverBarrier, true);
    addBox(-12, 0, -4, -8, 1.6, 0, cCrate, true);
    addBox(8, 0, 0, 12, 1.6, 4, cCrate, true);

    // North Corridor Walls & Cover
    addBox(-15, 0, -12, -5, 4, -10, cWall, true);
    addBox(5, 0, -12, 15, 4, -10, cWall, true);
    addBox(-2, 0, -15, 2, 1.5, -13, cCoverBarrier, true);

    // South Corridor Walls & Cover
    addBox(-15, 0, 10, -5, 4, 12, cWall, true);
    addBox(5, 0, 10, 15, 4, 12, cWall, true);
    addBox(-2, 0, 13, 2, 1.5, 15, cCoverBarrier, true);

    // Pillars & Chokepoints
    addBox(-12, 0, 2, -10, 4, 4, cWall, true);
    addBox(10, 0, -4, 12, 4, -2, cWall, true);
    addBox(-18, 0, -2, -16, 2.5, 6, cCrate, true);
    addBox(16, 0, -6, 18, 2.5, 2, cCrate, true);

    return this.renderer.createMeshBuffer(vertices, normals, colors, indices);
  }
}

// ==========================================================================
// 5. WEAPON & EQUIPMENT SYSTEM
// ==========================================================================

class Weapon {
  constructor(renderer, config) {
    this.renderer = renderer;
    this.name = config.name;
    this.type = config.type; // 'primary', 'secondary', 'melee'
    this.fireRate = config.fireRate; // RPM
    this.fireInterval = 60 / config.fireRate;
    this.damage = config.damage;
    this.headshotMultiplier = config.headshotMultiplier || 2.5;
    this.magSize = config.magSize;
    this.ammoInMag = config.magSize;
    this.reserveAmmo = config.reserveAmmo;
    this.reloadTime = config.reloadTime;
    this.recoilKick = config.recoilKick;
    this.spreadBase = config.spreadBase;
    this.mesh = this.generateWeaponMesh(config.type);

    this.lastFireTime = 0;
    this.isReloading = false;
    this.reloadTimer = 0;
  }

  generateWeaponMesh(type) {
    const vertices = [];
    const normals = [];
    const colors = [];
    const indices = [];

    let vertexOffset = 0;

    const addBox = (minX, minY, minZ, maxX, maxY, maxZ, color) => {
      const r = color[0], g = color[1], b = color[2], a = color[3] || 1.0;
      const faceVerts = [
        minX, minY, maxZ,  maxX, minY, maxZ,  maxX, maxY, maxZ,  minX, maxY, maxZ,
        maxX, minY, minZ,  minX, minY, minZ,  minX, maxY, minZ,  maxX, maxY, minZ,
        minX, maxY, maxZ,  maxX, maxY, maxZ,  maxX, maxY, minZ,  minX, maxY, minZ,
        minX, minY, minZ,  maxX, minY, minZ,  maxX, minY, maxZ,  minX, minY, maxZ,
        maxX, minY, maxZ,  maxX, minY, minZ,  maxX, maxY, minZ,  maxX, maxY, maxZ,
        minX, minY, minZ,  minX, minY, maxZ,  minX, maxY, maxZ,  minX, maxY, minZ,
      ];
      const faceNorms = [
        0,0,1, 0,0,1, 0,0,1, 0,0,1,
        0,0,-1, 0,0,-1, 0,0,-1, 0,0,-1,
        0,1,0, 0,1,0, 0,1,0, 0,1,0,
        0,-1,0, 0,-1,0, 0,-1,0, 0,-1,0,
        1,0,0, 1,0,0, 1,0,0, 1,0,0,
        -1,0,0, -1,0,0, -1,0,0, -1,0,0,
      ];

      for (let i = 0; i < 24; i++) {
        vertices.push(faceVerts[i * 3], faceVerts[i * 3 + 1], faceVerts[i * 3 + 2]);
        normals.push(faceNorms[i * 3], faceNorms[i * 3 + 1], faceNorms[i * 3 + 2]);
        colors.push(r, g, b, a);
      }
      for (let f = 0; f < 6; f++) {
        const o = vertexOffset + f * 4;
        indices.push(o, o + 1, o + 2, o, o + 2, o + 3);
      }
      vertexOffset += 24;
    };

    if (type === 'primary') {
      // Rifle Frame
      addBox(-0.04, -0.06, -0.4, 0.04, 0.04, 0.1, [0.15, 0.18, 0.22]);
      // Barrel
      addBox(-0.02, -0.01, -0.65, 0.02, 0.02, -0.4, [0.08, 0.09, 0.1]);
      // Stock
      addBox(-0.03, -0.05, 0.1, 0.03, 0.03, 0.3, [0.25, 0.28, 0.32]);
      // Grip
      addBox(-0.025, -0.18, -0.05, 0.025, -0.06, 0.02, [0.1, 0.1, 0.1]);
      // Magazine
      addBox(-0.02, -0.22, -0.22, 0.02, -0.06, -0.14, [0.35, 0.7, 0.95]);
    } else if (type === 'secondary') {
      // Pistol Frame
      addBox(-0.03, -0.04, -0.25, 0.03, 0.03, 0.05, [0.2, 0.23, 0.28]);
      // Barrel Slide
      addBox(-0.025, 0.01, -0.3, 0.025, 0.04, 0.03, [0.38, 0.45, 0.52]);
      // Grip
      addBox(-0.022, -0.16, -0.04, 0.022, -0.04, 0.03, [0.1, 0.12, 0.14]);
    } else {
      // Melee Stun Blade
      addBox(-0.015, -0.12, -0.05, 0.015, 0.02, 0.02, [0.15, 0.15, 0.15]);
      addBox(-0.005, 0.02, -0.4, 0.005, 0.04, 0.02, [0.2, 0.85, 1.0]);
    }

    return this.renderer.createMeshBuffer(vertices, normals, colors, indices);
  }

  canFire(currentTime) {
    if (this.type === 'melee') {
      return currentTime - this.lastFireTime >= this.fireInterval;
    }
    return (
      !this.isReloading &&
      this.ammoInMag > 0 &&
      currentTime - this.lastFireTime >= this.fireInterval
    );
  }

  reload() {
    if (
      this.type === 'melee' ||
      this.isReloading ||
      this.ammoInMag === this.magSize ||
      this.reserveAmmo <= 0
    ) {
      return false;
    }
    this.isReloading = true;
    this.reloadTimer = this.reloadTime;
    return true;
  }

  update(dt) {
    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.isReloading = false;
        const needed = this.magSize - this.ammoInMag;
        const transfer = Math.min(needed, this.reserveAmmo);
        this.ammoInMag += transfer;
        this.reserveAmmo -= transfer;
      }
    }
  }
}

// ==========================================================================
// 6. TARGET BOT & AI MANAGER
// ==========================================================================

class Bot {
  constructor(renderer, id, position, waypoints, difficulty = 'medium') {
    this.renderer = renderer;
    this.id = id;
    this.pos = position.clone();
    this.waypoints = waypoints;
    this.currentWaypointIdx = 0;
    this.difficulty = difficulty;

    this.health = 100;
    this.maxHealth = 100;
    this.isAlive = true;
    this.respawnTimer = 0;

    this.state = 'PATROL'; // PATROL, ALERT, ENGAGE, TAKE_COVER
    this.targetPos = position.clone();
    this.speed = 2.4;
    this.rotYaw = 0;

    this.lastShotTime = 0;
    this.fireInterval = 2.0; // Seconds between bot shots
    this.damagePerShot = 6;
    this.hitAccuracy = 0.35; // 35% hit chance on easy

    // Apply difficulty modifiers
    if (difficulty === 'relaxed') {
      this.speed = 1.6;
      this.fireInterval = 2.6;
      this.damagePerShot = 4;
      this.hitAccuracy = 0.20;
    } else if (difficulty === 'easy') {
      this.speed = 2.4;
      this.fireInterval = 2.0;
      this.damagePerShot = 6;
      this.hitAccuracy = 0.35;
    } else if (difficulty === 'medium') {
      this.speed = 3.2;
      this.fireInterval = 1.5;
      this.damagePerShot = 9;
      this.hitAccuracy = 0.50;
    } else if (difficulty === 'hard') {
      this.speed = 4.5;
      this.fireInterval = 0.9;
      this.damagePerShot = 14;
      this.hitAccuracy = 0.70;
    }

    // Hitbox Bounds (Relative to pos)
    this.headAABB = new AABB(-0.25, 1.4, -0.25, 0.25, 1.85, 0.25);
    this.bodyAABB = new AABB(-0.4, 0.0, -0.3, 0.4, 1.4, 0.3);

    this.stunnedTimer = 0;
    this.mesh = this.generateBotMesh();
  }

  generateBotMesh() {
    const vertices = [];
    const normals = [];
    const colors = [];
    const indices = [];

    let vertexOffset = 0;

    const addBox = (minX, minY, minZ, maxX, maxY, maxZ, color) => {
      const r = color[0], g = color[1], b = color[2], a = color[3] || 1.0;
      const faceVerts = [
        minX, minY, maxZ,  maxX, minY, maxZ,  maxX, maxY, maxZ,  minX, maxY, maxZ,
        maxX, minY, minZ,  minX, minY, minZ,  minX, maxY, minZ,  maxX, maxY, minZ,
        minX, maxY, maxZ,  maxX, maxY, maxZ,  maxX, maxY, minZ,  minX, maxY, minZ,
        minX, minY, minZ,  maxX, minY, minZ,  maxX, minY, maxZ,  minX, minY, maxZ,
        maxX, minY, maxZ,  maxX, minY, minZ,  maxX, maxY, minZ,  maxX, maxY, maxZ,
        minX, minY, minZ,  minX, minY, maxZ,  minX, maxY, maxZ,  minX, maxY, minZ,
      ];
      const faceNorms = [
        0,0,1, 0,0,1, 0,0,1, 0,0,1,
        0,0,-1, 0,0,-1, 0,0,-1, 0,0,-1,
        0,1,0, 0,1,0, 0,1,0, 0,1,0,
        0,-1,0, 0,-1,0, 0,-1,0, 0,-1,0,
        1,0,0, 1,0,0, 1,0,0, 1,0,0,
        -1,0,0, -1,0,0, -1,0,0, -1,0,0,
      ];

      for (let i = 0; i < 24; i++) {
        vertices.push(faceVerts[i * 3], faceVerts[i * 3 + 1], faceVerts[i * 3 + 2]);
        normals.push(faceNorms[i * 3], faceNorms[i * 3 + 1], faceNorms[i * 3 + 2]);
        colors.push(r, g, b, a);
      }
      for (let f = 0; f < 6; f++) {
        const o = vertexOffset + f * 4;
        indices.push(o, o + 1, o + 2, o, o + 2, o + 3);
      }
      vertexOffset += 24;
    };

    // Body Torso (Amber Training Dummy)
    addBox(-0.35, 0.3, -0.2, 0.35, 1.4, 0.2, [0.9, 0.55, 0.1]);
    // Legs
    addBox(-0.3, 0.0, -0.15, -0.05, 0.3, 0.15, [0.2, 0.25, 0.3]);
    addBox(0.05, 0.0, -0.15, 0.3, 0.3, 0.15, [0.2, 0.25, 0.3]);
    // Head Sphere/Cube
    addBox(-0.2, 1.45, -0.2, 0.2, 1.8, 0.2, [0.95, 0.25, 0.25]);
    // Target Ring Overlay on Chest
    addBox(-0.2, 0.7, 0.201, 0.2, 1.1, 0.205, [0.95, 0.95, 0.95]);

    return this.renderer.createMeshBuffer(vertices, normals, colors, indices);
  }

  getHeadWorldAABB() {
    return new AABB(
      this.pos.x - 0.25, this.pos.y + 1.45, this.pos.z - 0.25,
      this.pos.x + 0.25, this.pos.y + 1.85, this.pos.z + 0.25
    );
  }

  getBodyWorldAABB() {
    return new AABB(
      this.pos.x - 0.4, this.pos.y, this.pos.z - 0.3,
      this.pos.x + 0.4, this.pos.y + 1.4, this.pos.z + 0.3
    );
  }

  update(dt, playerPos, colliders, soundManager, onBotShoot) {
    if (!this.isAlive) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.respawn();
      }
      return;
    }

    // Always keep bot grounded
    this.pos.y = 0.0;

    // Handle EMP stun state
    if (this.stunnedTimer > 0) {
      this.stunnedTimer -= dt;
      return;
    }

    const distToPlayer = this.pos.distance(playerPos);

    // Line of sight ray check to player
    let hasLOS = false;
    if (distToPlayer < 35) {
      hasLOS = true;
      const rayDir = new Vec3().copy(playerPos).sub(this.pos).normalize();
      for (const col of colliders) {
        const hitT = col.intersectsRay(this.pos, rayDir, distToPlayer);
        if (hitT !== null && hitT > 0.5 && hitT < distToPlayer - 1.0) {
          hasLOS = false;
          break;
        }
      }
    }

    // State Machine
    if (hasLOS) {
      this.state = 'ENGAGE';
    } else if (this.state === 'ENGAGE') {
      this.state = 'ALERT';
    }

    if (this.state === 'PATROL') {
      const wp = this.waypoints[this.currentWaypointIdx];
      const dir = new Vec3().copy(wp).sub(this.pos);
      dir.y = 0;
      const dist = dir.length();

      if (dist < 0.8) {
        this.currentWaypointIdx = (this.currentWaypointIdx + 1) % this.waypoints.length;
      } else {
        dir.normalize().scale(this.speed * dt);
        this.pos.add(dir);
        this.pos.y = 0.0;
        this.rotYaw = Math.atan2(dir.x, dir.z);
      }
    } else if (this.state === 'ENGAGE') {
      // Look at player on horizontal plane
      const dirToPlayer = new Vec3().copy(playerPos).sub(this.pos);
      dirToPlayer.y = 0; // Prevent upward rotation/climbing into sky!
      if (dirToPlayer.lengthSq() > 0.001) {
        this.rotYaw = Math.atan2(dirToPlayer.x, dirToPlayer.z);
      }

      // Shoot logic
      const now = performance.now() / 1000;
      if (now - this.lastShotTime >= this.fireInterval) {
        this.lastShotTime = now;
        
        let effectiveAccuracy = this.hitAccuracy;
        if (distToPlayer > 18) effectiveAccuracy *= 0.6;
        const didHit = Math.random() < effectiveAccuracy;

        onBotShoot(this.pos.clone().add(new Vec3(0, 1.3, 0)), playerPos, didHit, this.damagePerShot);
      }

      // Strafe slightly along ground
      if (distToPlayer > 10) {
        const moveDir = dirToPlayer.clone().normalize().scale(this.speed * 0.6 * dt);
        this.pos.add(moveDir);
        this.pos.y = 0.0;
      }
    }
  }

  takeDamage(amount, isHeadshot) {
    if (!this.isAlive) return false;

    const actualDmg = isHeadshot ? amount * 2.5 : amount;
    this.health -= actualDmg;

    if (this.health <= 0) {
      this.isAlive = false;
      this.respawnTimer = 4.0; // 4 second respawn delay
      return true; // Killede
    }
    return false;
  }

  respawn() {
    this.health = this.maxHealth;
    this.isAlive = true;
    if (this.waypoints.length > 0) {
      this.pos.copy(this.waypoints[0]);
    }
    this.state = 'PATROL';
  }
}

// ==========================================================================
// 7. PARTICLE & FX POOL
// ==========================================================================

class ParticlePool {
  constructor(renderer, maxParticles = 100) {
    this.renderer = renderer;
    this.particles = [];
    for (let i = 0; i < maxParticles; i++) {
      this.particles.push({
        active: false,
        pos: new Vec3(),
        vel: new Vec3(),
        color: [1, 1, 1, 1],
        size: 0.1,
        life: 0,
        maxLife: 0.5,
      });
    }

    this.mesh = this.generateParticleMesh();
  }

  generateParticleMesh() {
    const vertices = [-0.05, -0.05, 0, 0.05, -0.05, 0, 0.05, 0.05, 0, -0.05, 0.05, 0];
    const normals = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1];
    const colors = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
    const indices = [0, 1, 2, 0, 2, 3];
    return this.renderer.createMeshBuffer(vertices, normals, colors, indices);
  }

  spawnSparks(pos, count = 8, color = [1, 0.8, 0.2, 1]) {
    let spawned = 0;
    for (const p of this.particles) {
      if (!p.active) {
        p.active = true;
        p.pos.copy(pos);
        p.vel.set(
          (Math.random() - 0.5) * 6,
          (Math.random() - 0.2) * 6,
          (Math.random() - 0.5) * 6
        );
        p.color = [...color];
        p.life = 0;
        p.maxLife = 0.25 + Math.random() * 0.2;
        spawned++;
        if (spawned >= count) break;
      }
    }
  }

  spawnRingSparks(pos, count = 24, color = [0, 0.95, 1, 1]) {
    let spawned = 0;
    for (const p of this.particles) {
      if (!p.active) {
        p.active = true;
        p.pos.copy(pos);
        const angle = (spawned / count) * Math.PI * 2;
        const spd = 10 + Math.random() * 4;
        p.vel.set(
          Math.cos(angle) * spd,
          1.5 + Math.random() * 2,
          Math.sin(angle) * spd
        );
        p.color = [...color];
        p.life = 0;
        p.maxLife = 0.4 + Math.random() * 0.2;
        spawned++;
        if (spawned >= count) break;
      }
    }
  }

  update(dt) {
    for (const p of this.particles) {
      if (p.active) {
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
        } else {
          p.pos.add(new Vec3().copy(p.vel).scale(dt));
          p.vel.y -= 9.8 * dt; // Gravity
        }
      }
    }
  }
}

// ==========================================================================
// 8. PLAYER CONTROLLER & CAMERA PHYSICS
// ==========================================================================

class PlayerController {
  constructor(soundManager) {
    this.soundManager = soundManager;

    this.pos = new Vec3(-18, 1.7, -18);
    this.vel = new Vec3();
    this.yaw = 0;
    this.pitch = 0;

    this.health = 100;
    this.maxHealth = 100;
    this.armor = 100;
    this.maxArmor = 100;
    this.timeSinceLastDamage = 999;

    this.sensitivity = 2.0;
    this.fov = 85;

    this.isSprinting = false;
    this.isCrouching = false;
    this.isGrounded = true;
    this.canRocketJump = true;

    this.walkSpeed = 5.0;
    this.sprintSpeed = 8.5;
    this.crouchSpeed = 2.8;

    this.standingHeight = 1.7;
    this.crouchHeight = 1.0;
    this.currentHeight = 1.7;

    this.recoilPitch = 0;
    this.recoilYaw = 0;

    this.footstepDist = 0;

    this.dashCooldown = 0;
    this.shockwaveCooldown = 0;
    this.overclockCooldown = 0;
    this.overclockTimer = 0;

    this.touchMove = { x: 0, z: 0 };
    this.touchCrouch = false;

    this.keys = {};
    this.bindEvents();
  }

  triggerDash() {
    if (this.dashCooldown > 0) return;
    this.dashCooldown = 3.0;
    const lookDir = this.getLookDirection();
    this.vel.x += lookDir.x * 16.0;
    this.vel.z += lookDir.z * 16.0;
    this.vel.y += 2.0;
    this.soundManager.playDashSound();
  }

  bindEvents() {
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === document.body) {
        const factor = (this.sensitivity * 0.0011);
        this.yaw -= e.movementX * factor;
        this.pitch -= e.movementY * factor;

        // Clamp Pitch (-89 deg to +89 deg)
        const maxPitch = (89 * Math.PI) / 180;
        this.pitch = Math.max(-maxPitch, Math.min(maxPitch, this.pitch));
      }
    });
  }

  update(dt, colliders) {
    // Cooldown ticks
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.shockwaveCooldown > 0) this.shockwaveCooldown = Math.max(0, this.shockwaveCooldown - dt);
    if (this.overclockCooldown > 0) this.overclockCooldown = Math.max(0, this.overclockCooldown - dt);

    if (this.overclockTimer > 0) {
      this.overclockTimer = Math.max(0, this.overclockTimer - dt);
      const hudEl = document.getElementById('hud');
      if (hudEl) hudEl.classList.add('overclock-active');
    } else {
      const hudEl = document.getElementById('hud');
      if (hudEl) hudEl.classList.remove('overclock-active');
    }

    // Trigger Dash key check
    if ((this.keys['KeyE'] || this.keys['ShiftLeft']) && this.dashCooldown <= 0) {
      this.triggerDash();
    }

    // Height Interpolation (Crouch)
    this.isCrouching = this.keys['KeyC'] || this.keys['ControlLeft'] || this.keys['ControlRight'] || !!this.touchCrouch;
    const targetHeight = this.isCrouching ? this.crouchHeight : this.standingHeight;
    this.currentHeight += (targetHeight - this.currentHeight) * 12 * dt;

    // Movement Direction calculation
    this.isSprinting = !!this.keys['ShiftLeft'] && !this.isCrouching;
    let speed = this.walkSpeed;
    if (this.isSprinting) speed = this.sprintSpeed;
    if (this.isCrouching) speed = this.crouchSpeed;

    const moveDir = new Vec3();
    if (this.keys['KeyW']) moveDir.z -= 1;
    if (this.keys['KeyS']) moveDir.z += 1;
    if (this.keys['KeyA']) moveDir.x -= 1;
    if (this.keys['KeyD']) moveDir.x += 1;

    if (this.touchMove) {
      moveDir.x += this.touchMove.x;
      moveDir.z += this.touchMove.z;
    }

    if (moveDir.lengthSq() > 0) {
      if (moveDir.lengthSq() > 1) moveDir.normalize();

      // Transform to camera relative yaw
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);

      const worldX = moveDir.x * cosY + moveDir.z * sinY;
      const worldZ = -moveDir.x * sinY + moveDir.z * cosY;

      this.vel.x = worldX * speed;
      this.vel.z = worldZ * speed;

      // Footstep audio simulation
      if (this.isGrounded) {
        this.footstepDist += speed * dt;
        const stepInterval = this.isSprinting ? 1.8 : 2.6;
        if (this.footstepDist >= stepInterval) {
          this.soundManager.playFootstep();
          this.footstepDist = 0;
        }
      }
    } else {
      this.vel.x = 0;
      this.vel.z = 0;
    }

    // Jump Logic
    if (this.keys['Space'] && this.isGrounded) {
      this.vel.y = 5.5;
      this.isGrounded = false;
    }

    // Gravity
    this.vel.y -= 14.0 * dt;

    // Apply Position & Collision Resolution vs Map AABBs
    const nextPos = this.pos.clone().add(new Vec3().copy(this.vel).scale(dt));
    const playerRadius = 0.4;

    let highestGroundY = 0.0;
    const currentFeetY = this.pos.y - this.currentHeight;

    for (const col of colliders) {
      const overlapsHorizontally = (
        nextPos.x + playerRadius > col.min.x && nextPos.x - playerRadius < col.max.x &&
        nextPos.z + playerRadius > col.min.z && nextPos.z - playerRadius < col.max.z
      );

      const feetNextY = nextPos.y - this.currentHeight;

      // Land on top of collider if falling or moving down onto its upper surface
      if (overlapsHorizontally && currentFeetY >= col.max.y - 0.6 && feetNextY <= col.max.y) {
        if (col.max.y > highestGroundY) {
          highestGroundY = col.max.y;
        }
      }

      // X/Z Wall collision: block horizontal movement if player feet are below top surface
      if (feetNextY < col.max.y - 0.15 && feetNextY + this.currentHeight > col.min.y + 0.1) {
        // Check X Collision
        const playerAABBX = new AABB(
          nextPos.x - playerRadius, feetNextY + 0.1, this.pos.z - playerRadius,
          nextPos.x + playerRadius, this.pos.y + 0.2, this.pos.z + playerRadius
        );
        if (col.intersectsAABB(playerAABBX)) {
          nextPos.x = this.pos.x;
          this.vel.x = 0;
        }

        // Check Z Collision
        const playerAABBZ = new AABB(
          this.pos.x - playerRadius, feetNextY + 0.1, nextPos.z - playerRadius,
          this.pos.x + playerRadius, this.pos.y + 0.2, nextPos.z + playerRadius
        );
        if (col.intersectsAABB(playerAABBZ)) {
          nextPos.z = this.pos.z;
          this.vel.z = 0;
        }
      }
    }

    // Ground & Obstacle Landing Collision
    if (nextPos.y - this.currentHeight <= highestGroundY) {
      nextPos.y = highestGroundY + this.currentHeight;
      this.vel.y = 0;
      this.isGrounded = true;
      this.canRocketJump = true;
    }

    this.pos.copy(nextPos);

    // Health & Armor Auto-Regeneration (Kicks in after 3.0 seconds without taking damage)
    this.timeSinceLastDamage += dt;
    if (this.timeSinceLastDamage >= 3.0) {
      if (this.health < this.maxHealth) {
        this.health = Math.min(this.maxHealth, this.health + 12 * dt);
      }
      if (this.armor < this.maxArmor) {
        this.armor = Math.min(this.maxArmor, this.armor + 8 * dt);
      }
    }

    // Recoil recovery
    this.recoilPitch *= Math.exp(-12 * dt);
    this.recoilYaw *= Math.exp(-12 * dt);
  }

  takeDamage(amount) {
    this.timeSinceLastDamage = 0;
    if (this.armor > 0) {
      const armorAbsorb = amount * 0.6;
      this.armor = Math.max(0, this.armor - armorAbsorb);
      this.health = Math.max(0, this.health - (amount - armorAbsorb));
    } else {
      this.health = Math.max(0, this.health - amount);
    }
    this.soundManager.playHurt();
    return this.health <= 0;
  }

  getEyePosition() {
    return new Vec3(this.pos.x, this.pos.y, this.pos.z);
  }

  getLookDirection() {
    const totalPitch = this.pitch + this.recoilPitch;
    const totalYaw = this.yaw + this.recoilYaw;

    const cosP = Math.cos(totalPitch);
    const sinP = Math.sin(totalPitch);
    const cosY = Math.cos(totalYaw);
    const sinY = Math.sin(totalYaw);

    return new Vec3(-sinY * cosP, sinP, -cosY * cosP).normalize();
  }
}

// ==========================================================================
// 9. GAME ENGINE MAIN CONTROLLER & HUD MANAGER
// ==========================================================================

const TRANSLATIONS = {
  ar: {
    tacticalLink: "الاتصال التكتيكي",
    stable: "مستقر",
    score: "النتيجة",
    matchTime: "الوقت",
    targetsDefeated: "الأعداء المهزومين",
    performance: "الأداء",
    overclockLabel: "⚡ شحن فائق",
    shockwaveLabel: "💥 صدمة نبضية",
    dashLabel: "💨 اندفاع",
    initiateProtocol: "ابدأ المعركة الآن",
    settings: "إعدادات النظام",
    controls: "دليل المهارات والتحكم",
    skillsGuideBtn: "🎮 دليل المهارات [H]",
    resumeMatch: "متابعة اللعب",
    restartMatch: "إعادة اللعبة",
    exitMainMenu: "القائمة الرئيسية",
    saveClose: "حفظ وإغلاق",
    confirmAck: "فهمت ذلك، ابدأ اللعب",
    language: "لغة اللعبة (Game Language)",
    mouseSens: "حساسية الماوس",
    tableActionHeader: "الحركة والمهارات الخاصة (Skill / Action)",
    tableBindingHeader: "زر التحكم والتفعيل (Control Key)",
    ready: "جاهز",
    cooldownSec: "ثانية",
    tableRows: [
      { highlight: true, action: "⚡ مهارة السلاح الأول (الشحن الفائق للبندقية): مضاعفة سرعة إطلاق النار وإلغاء اهتزاز السلاح", binding: "اختر <kbd>1</kbd> + كليك يمين <kbd>RMB</kbd> / <kbd>F</kbd>" },
      { highlight: true, action: "💥 مهارة السلاح الثاني (موجة النبض وشلل الأعداء): تدمير وإبعاد وشلل الروبوتات لمدة 2.5 ثانية", binding: "اختر <kbd>2</kbd> + كليك يمين <kbd>RMB</kbd> / <kbd>F</kbd>" },
      { highlight: true, action: "🚀 مهارة السلاح الثالث (القفزة الصاروخية الخارقة): الطيران العالي في الهواء لمسافة مضاعفة", binding: "اختر <kbd>3</kbd> واضرب نحو الأرض (<kbd>LMB</kbd> للأرض)" },
      { highlight: true, action: "💨 مهارة الحركة (الاندفاع التكتيكي السريع - Dash)", binding: "زر <kbd>E</kbd> أو <kbd>Shift</kbd>" },
      { highlight: false, action: "الحركة والتوجيه (Movement)", binding: "أسهم / <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>" },
      { highlight: false, action: "إطلاق النار / الضرب بالسيف", binding: "الزر الأيسر للماوس <kbd>LMB</kbd>" },
      { highlight: false, action: "القفز العادي (Normal Jump)", binding: "مسافة <kbd>Spacebar</kbd>" },
      { highlight: false, action: "الانحناء والتخفي (Crouch)", binding: "زر <kbd>C</kbd> أو <kbd>Ctrl</kbd>" },
      { highlight: false, action: "إعادة تعبئة الذخيرة (Reload)", binding: "زر <kbd>R</kbd>" },
      { highlight: false, action: "تبديل الأسلحة (Switch Weapon)", binding: "<kbd>1</kbd> بندقية، <kbd>2</kbd> مسدس، <kbd>3</kbd> سيف" },
      { highlight: false, action: "فتح دليل المهارات والتحكم (Open Guide)", binding: "زر <kbd>H</kbd> أو زر الدليل" },
      { highlight: false, action: "إيقاف مؤقت (Pause)", binding: "<kbd>ESC</kbd> أو <kbd>P</kbd>" }
    ]
  },
  en: {
    tacticalLink: "TACTICAL LINK",
    stable: "CONNECTED",
    score: "SCORE",
    matchTime: "MATCH TIME",
    targetsDefeated: "TARGETS DEFEATED",
    performance: "PERFORMANCE",
    overclockLabel: "⚡ OVERCLOCK",
    shockwaveLabel: "💥 PULSE EMP",
    dashLabel: "💨 DASH",
    initiateProtocol: "INITIATE PROTOCOL",
    settings: "SYSTEM SETTINGS",
    controls: "CONTROLS & SKILLS",
    skillsGuideBtn: "🎮 SKILLS GUIDE [H]",
    resumeMatch: "RESUME MATCH",
    restartMatch: "RESTART MATCH",
    exitMainMenu: "MAIN MENU",
    saveClose: "SAVE & CLOSE",
    confirmAck: "CONFIRM ACKNOWLEDGED",
    language: "GAME LANGUAGE",
    mouseSens: "MOUSE SENSITIVITY",
    tableActionHeader: "ACTION / SPECIAL SKILL",
    tableBindingHeader: "INPUT BINDING",
    ready: "READY",
    cooldownSec: "s",
    tableRows: [
      { highlight: true, action: "⚡ Weapon 1 Skill (Overclock Barrage): Double fire rate, zero recoil & laser accuracy", binding: "Equip <kbd>1</kbd> + Right Click <kbd>RMB</kbd> / <kbd>F</kbd>" },
      { highlight: true, action: "💥 Weapon 2 Skill (Pulse EMP Shockwave): Blast nearby bots & paralyze for 2.5s", binding: "Equip <kbd>2</kbd> + Right Click <kbd>RMB</kbd> / <kbd>F</kbd>" },
      { highlight: true, action: "🚀 Weapon 3 Skill (Super Rocket Jump): Strike floor to launch double height in air", binding: "Equip <kbd>3</kbd> + Strike Ground (<kbd>LMB</kbd> Down)" },
      { highlight: true, action: "💨 Movement Skill (Tactical Dash): Instantly dash in target direction", binding: "Press <kbd>E</kbd> or <kbd>Shift</kbd>" },
      { highlight: false, action: "Movement & Direction", binding: "<kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>" },
      { highlight: false, action: "Primary Attack / Melee Strike", binding: "Left Mouse Button <kbd>LMB</kbd>" },
      { highlight: false, action: "Jump", binding: "<kbd>Spacebar</kbd>" },
      { highlight: false, action: "Crouch", binding: "<kbd>C</kbd> or <kbd>Ctrl</kbd>" },
      { highlight: false, action: "Reload Magazine", binding: "<kbd>R</kbd>" },
      { highlight: false, action: "Switch Weapon Slot", binding: "<kbd>1</kbd> Rifle, <kbd>2</kbd> Pistol, <kbd>3</kbd> Blade" },
      { highlight: false, action: "Toggle Skills & Controls Guide", binding: "Key <kbd>H</kbd> or Guide Button" },
      { highlight: false, action: "Pause Game", binding: "<kbd>ESC</kbd> or <kbd>P</kbd>" }
    ]
  }
};

class Game {
  constructor() {
    this.canvas = document.getElementById('gl-canvas');
    this.renderer = new WebGLRenderer(this.canvas);
    this.soundManager = new SoundManager();

    this.player = new PlayerController(this.soundManager);
    this.map = new TacticalMap(this.renderer);
    this.particlePool = new ParticlePool(this.renderer);

    this.currentLang = localStorage.getItem('lang') || 'ar';

    this.botDifficulty = 'easy';
    this.bots = [];
    this.initBots();

    // Weapons
    this.weapons = [
      new Weapon(this.renderer, {
        name: 'APEX RIFLE', type: 'primary', fireRate: 650, damage: 32, magSize: 35, reserveAmmo: 140, reloadTime: 1.8, recoilKick: 0.022, spreadBase: 0.008
      }),
      new Weapon(this.renderer, {
        name: 'PULSE PISTOL', type: 'secondary', fireRate: 380, damage: 45, magSize: 15, reserveAmmo: 60, reloadTime: 1.2, recoilKick: 0.032, spreadBase: 0.004
      }),
      new Weapon(this.renderer, {
        name: 'STUN BLADE', type: 'melee', fireRate: 150, damage: 100, magSize: 1, reserveAmmo: 0, reloadTime: 0.1, recoilKick: 0.04, spreadBase: 0.0
      })
    ];
    this.activeWeaponIdx = 0;

    this.gameState = 'MAIN_MENU'; // MAIN_MENU, PLAYING, PAUSED, GAME_OVER
    this.score = 0;
    this.kills = 0;
    this.headshots = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.matchTimer = 600; // 10 minutes

    this.fpsCounter = 60;
    this.lastFrameTime = performance.now();

    this.loadSettings();
    this.setLanguage(this.currentLang);
    this.bindUIEvents();

    window.addEventListener('resize', () => this.renderer.resize());
  }

  setLanguage(lang) {
    this.currentLang = lang;
    localStorage.setItem('lang', lang);
    const t = TRANSLATIONS[lang] || TRANSLATIONS['ar'];

    const langBtn = document.getElementById('btn-hud-lang');
    if (langBtn) langBtn.textContent = lang === 'ar' ? '🌐 العربية' : '🌐 English';

    const langSetting = document.getElementById('setting-lang');
    if (langSetting) langSetting.value = lang;

    const lblLang = document.getElementById('lbl-lang');
    if (lblLang) lblLang.textContent = t.language;

    const lblSens = document.getElementById('lbl-sens');
    if (lblSens) {
      lblSens.innerHTML = `${t.mouseSens}: <span id="val-sens" class="highlight-val">${this.player ? this.player.sensitivity.toFixed(1) : '2.0'}</span>`;
    }

    const lblOverclock = document.getElementById('lbl-cd-overclock');
    if (lblOverclock) lblOverclock.textContent = t.overclockLabel;

    const lblShockwave = document.getElementById('lbl-cd-shockwave');
    if (lblShockwave) lblShockwave.textContent = t.shockwaveLabel;

    const lblDash = document.getElementById('lbl-cd-dash');
    if (lblDash) lblDash.textContent = t.dashLabel;

    const thAction = document.getElementById('th-action');
    if (thAction) thAction.textContent = t.tableActionHeader;
    const thBinding = document.getElementById('th-binding');
    if (thBinding) thBinding.textContent = t.tableBindingHeader;

    const tblBody = document.getElementById('tbl-controls-body');
    if (tblBody && t.tableRows) {
      tblBody.innerHTML = t.tableRows.map(row => 
        `<tr class="${row.highlight ? 'highlight-row' : ''}"><td>${row.action}</td><td>${row.binding}</td></tr>`
      ).join('');
    }

    const btnGuide = document.getElementById('btn-hud-guide');
    if (btnGuide) btnGuide.textContent = t.skillsGuideBtn;

    const btnStart = document.getElementById('btn-start');
    if (btnStart) btnStart.textContent = t.initiateProtocol;

    const btnSettings = document.getElementById('btn-settings');
    if (btnSettings) btnSettings.textContent = t.settings;

    const btnControls = document.getElementById('btn-controls');
    if (btnControls) btnControls.textContent = t.controls;
  }

  initBots() {
    this.initWave(this.currentWave || 1);
  }

  initWave(waveNum = 1) {
    this.currentWave = waveNum;
    this.waveKilledBots = 0;
    this.waveTotalBots = 10;

    const spawnPoints = [
      { pos: new Vec3(-15, 0, 15), waypoints: [new Vec3(-15, 0, 15), new Vec3(-5, 0, 15), new Vec3(-5, 0, 5)] },
      { pos: new Vec3(15, 0, -15), waypoints: [new Vec3(15, 0, -15), new Vec3(5, 0, -15), new Vec3(5, 0, -5)] },
      { pos: new Vec3(0, 0, -18), waypoints: [new Vec3(-10, 0, -18), new Vec3(10, 0, -18)] },
      { pos: new Vec3(0, 0, 18), waypoints: [new Vec3(10, 0, 18), new Vec3(-10, 0, 18)] },
      { pos: new Vec3(-18, 0, 0), waypoints: [new Vec3(-18, 0, -10), new Vec3(-18, 0, 10)] },
      { pos: new Vec3(18, 0, 0), waypoints: [new Vec3(18, 0, 10), new Vec3(18, 0, -10)] },
      { pos: new Vec3(-12, 0, -12), waypoints: [new Vec3(-12, 0, -12), new Vec3(0, 0, -12)] },
      { pos: new Vec3(12, 0, 12), waypoints: [new Vec3(12, 0, 12), new Vec3(0, 0, 12)] },
      { pos: new Vec3(-14, 0, 8), waypoints: [new Vec3(-14, 0, 8), new Vec3(-14, 0, -8)] },
      { pos: new Vec3(14, 0, -8), waypoints: [new Vec3(14, 0, -8), new Vec3(14, 0, 8)] },
    ];

    this.bots = [];
    for (let i = 0; i < this.waveTotalBots; i++) {
      const sp = spawnPoints[i % spawnPoints.length];
      const bot = new Bot(this.renderer, i + 1, sp.pos, sp.waypoints, this.botDifficulty);
      if (waveNum > 1) {
        bot.maxHealth += (waveNum - 1) * 15;
        bot.health = bot.maxHealth;
        bot.speed += (waveNum - 1) * 0.15;
      }
      this.bots.push(bot);
    }

    if (this.gameState === 'PLAYING') {
      this.showWaveBanner(this.currentWave);
    }
  }

  showWaveBanner(waveNum) {
    const banner = document.getElementById('wave-banner');
    const title = document.getElementById('wave-banner-title');
    const sub = document.getElementById('wave-banner-sub');
    if (!banner || !title || !sub) return;

    title.textContent = this.currentLang === 'ar' ? `WAVE ${waveNum} // المرحلة ${waveNum}` : `WAVE ${waveNum} // ROUND ${waveNum}`;
    sub.textContent = this.currentLang === 'ar' ? `اقضِ على ${this.waveTotalBots} أعداء للانتقال للمرحلة التالية!` : `Eliminate ${this.waveTotalBots} enemies to advance!`;

    banner.classList.remove('hidden');
    this.soundManager.playWaveFanfare();

    setTimeout(() => {
      banner.classList.add('hidden');
    }, 3200);
  }

  checkWaveProgress() {
    this.waveKilledBots++;
    const remaining = Math.max(0, this.waveTotalBots - this.waveKilledBots);

    if (remaining === 0) {
      this.score += 500;
      const clearMsg = this.currentLang === 'ar'
        ? `🏆 تم إنهاء المرحلة ${this.currentWave}! (+500 نقطة)`
        : `🏆 WAVE ${this.currentWave} CLEARED! (+500 PTS)`;
      this.addKillfeedMsg(clearMsg, true);

      this.soundManager.playWaveFanfare();

      setTimeout(() => {
        if (this.gameState === 'PLAYING') {
          this.initWave(this.currentWave + 1);
        }
      }, 1800);
    }
  }

  loadSettings() {
    const sens = localStorage.getItem('sens');
    const fov = localStorage.getItem('fov');
    const vol = localStorage.getItem('vol');
    const quality = localStorage.getItem('quality');
    const diff = localStorage.getItem('diff');

    if (sens) {
      this.player.sensitivity = parseFloat(sens);
      const el = document.getElementById('setting-sens');
      if (el) el.value = sens;
      const val = document.getElementById('val-sens');
      if (val) val.textContent = sens;
    }
    if (fov) {
      this.player.fov = parseInt(fov, 10);
      const el = document.getElementById('setting-fov');
      if (el) el.value = fov;
      const val = document.getElementById('val-fov');
      if (val) val.textContent = fov + '°';
    }
    if (vol) {
      const v = parseInt(vol, 10);
      this.soundManager.setVolume(v / 100);
      const el = document.getElementById('setting-vol');
      if (el) el.value = v;
      const val = document.getElementById('val-vol');
      if (val) val.textContent = v + '%';
    }
    if (quality) {
      const el = document.getElementById('setting-quality');
      if (el) el.value = quality;
      const scale = quality === 'high' ? 1.0 : (quality === 'medium' ? 0.75 : 0.5);
      this.renderer.setQuality(scale);
    }
    if (diff) {
      this.botDifficulty = diff;
      const el = document.getElementById('setting-bot-diff');
      if (el) el.value = diff;
    }
  }

  saveSettings() {
    const sensEl = document.getElementById('setting-sens');
    const fovEl = document.getElementById('setting-fov');
    const volEl = document.getElementById('setting-vol');
    const qualityEl = document.getElementById('setting-quality');
    const diffEl = document.getElementById('setting-bot-diff');

    const sens = sensEl ? sensEl.value : '2.0';
    const fov = fovEl ? fovEl.value : '75';
    const vol = volEl ? volEl.value : '70';
    const quality = qualityEl ? qualityEl.value : 'high';
    const diff = diffEl ? diffEl.value : 'easy';

    localStorage.setItem('sens', sens);
    localStorage.setItem('fov', fov);
    localStorage.setItem('vol', vol);
    localStorage.setItem('quality', quality);
    localStorage.setItem('diff', diff);

    this.player.sensitivity = parseFloat(sens);
    this.player.fov = parseInt(fov, 10);
    this.soundManager.setVolume(parseInt(vol, 10) / 100);
    const scale = quality === 'high' ? 1.0 : (quality === 'medium' ? 0.75 : 0.5);
    this.renderer.setQuality(scale);

    if (this.botDifficulty !== diff) {
      this.botDifficulty = diff;
      this.initBots();
    }
  }

  bindUIEvents() {
    const bindClick = (id, fn) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          e.preventDefault();
          fn(e);
        });
      }
    };

    // Buttons
    bindClick('btn-start', () => this.startMatch());
    bindClick('btn-settings', () => this.openModal('settings-modal'));
    bindClick('btn-controls', () => this.openModal('controls-modal'));
    bindClick('btn-close-settings', () => this.closeModal('settings-modal'));
    bindClick('btn-save-settings', () => {
      this.saveSettings();
      this.closeModal('settings-modal');
    });
    bindClick('btn-close-controls', () => this.closeModal('controls-modal'));
    bindClick('btn-ok-controls', () => this.closeModal('controls-modal'));

    bindClick('btn-resume', () => this.resumeMatch());
    bindClick('btn-restart', () => this.startMatch());
    bindClick('btn-pause-settings', () => this.openModal('settings-modal'));
    bindClick('btn-main-menu', () => this.showMainMenu());

    bindClick('btn-summary-restart', () => this.startMatch());
    bindClick('btn-summary-menu', () => this.showMainMenu());

    // Quick HUD Guide & Language Switcher Buttons
    bindClick('btn-hud-guide', () => this.openModal('controls-modal'));
    bindClick('btn-hud-lang', () => {
      const nextLang = this.currentLang === 'ar' ? 'en' : 'ar';
      this.setLanguage(nextLang);
    });

    const langSelect = document.getElementById('setting-lang');
    if (langSelect) {
      langSelect.addEventListener('change', (e) => this.setLanguage(e.target.value));
    }

    bindClick('btn-fullscreen', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch((err) => console.log(err));
      } else {
        document.exitFullscreen().catch((err) => console.log(err));
      }
    });

    // Range Sliders display update
    const sensInput = document.getElementById('setting-sens');
    if (sensInput) {
      sensInput.addEventListener('input', (e) => {
        const valSens = document.getElementById('val-sens');
        if (valSens) valSens.textContent = e.target.value;
      });
    }

    const fovInput = document.getElementById('setting-fov');
    if (fovInput) {
      fovInput.addEventListener('input', (e) => {
        const valFov = document.getElementById('val-fov');
        if (valFov) valFov.textContent = e.target.value + '°';
      });
    }

    const volInput = document.getElementById('setting-vol');
    if (volInput) {
      volInput.addEventListener('input', (e) => {
        const valVol = document.getElementById('val-vol');
        if (valVol) valVol.textContent = e.target.value + '%';
      });
    }

    const btnToggleBanner = document.getElementById('btn-toggle-banner');
    if (btnToggleBanner) {
      btnToggleBanner.addEventListener('click', () => {
        const banner = document.getElementById('hud-controls-banner');
        if (banner) banner.classList.toggle('hidden-banner');
      });
    }

    // Prevent context menu for smooth right-click skills
    window.addEventListener('contextmenu', (e) => e.preventDefault());

    // Click canvas to request pointer lock if playing
    if (this.canvas) {
      this.canvas.addEventListener('click', (e) => {
        if (this.gameState === 'PLAYING') {
          this.safeRequestPointerLock();
        }
      });
    }

    // Pointer Lock & Pause Handler
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement !== document.body && this.gameState === 'PLAYING') {
        // Only pause if not interacting with touch controls
        if (!('ontouchstart' in window) && navigator.maxTouchPoints === 0) {
          this.pauseMatch();
        }
      }
    });

    document.addEventListener('pointerlockerror', (err) => {
      console.warn('Pointer lock error ignored:', err);
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyR' && this.gameState === 'PLAYING') {
        const currentWeapon = this.weapons[this.activeWeaponIdx];
        if (currentWeapon.reload()) {
          this.soundManager.playReload();
        }
      }

      // Slot Switching
      if (e.code === 'Digit1') this.switchWeapon(0);
      if (e.code === 'Digit2') this.switchWeapon(1);
      if (e.code === 'Digit3') this.switchWeapon(2);

      // Skills Key Shortcuts
      if (e.code === 'KeyF' && this.gameState === 'PLAYING') {
        this.triggerActiveWeaponSkill();
      }

      // Toggle Controls Guide Banner [H]
      if (e.code === 'KeyH') {
        this.openModal('controls-modal');
      }

      if ((e.code === 'Escape' || e.code === 'KeyP') && this.gameState === 'PLAYING') {
        this.pauseMatch();
      }
    });

    // Mouse Shoot & Skill Listener
    window.addEventListener('mousedown', (e) => {
      if (this.gameState === 'PLAYING' && document.pointerLockElement === document.body) {
        if (e.button === 0) {
          this.fireWeapon();
        } else if (e.button === 2) {
          // Right click triggers special weapon skill based on equipped weapon
          this.triggerActiveWeaponSkill();
        }
      }
    });

    // Mobile & Tablet Touch Events
    this.bindTouchEvents();
  }

  bindTouchEvents() {
    // Joystick
    const joyZone = document.getElementById('joystick-zone');
    const joyThumb = document.getElementById('joystick-thumb');
    let joyTouchId = null;
    let joyBaseCenter = { x: 0, y: 0 };
    const maxRadius = 50;

    if (joyZone && joyThumb) {
      const updateJoystick = (touch) => {
        let dx = touch.clientX - joyBaseCenter.x;
        let dy = touch.clientY - joyBaseCenter.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > maxRadius) {
          dx = (dx / dist) * maxRadius;
          dy = (dy / dist) * maxRadius;
        }

        joyThumb.style.transform = `translate(${dx}px, ${dy}px)`;
        this.player.touchMove.x = dx / maxRadius;
        this.player.touchMove.z = dy / maxRadius;
      };

      joyZone.addEventListener('touchstart', (e) => {
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
        if (joyTouchId !== null) return;
        const touch = e.changedTouches[0];
        joyTouchId = touch.identifier;

        const rect = joyZone.getBoundingClientRect();
        joyBaseCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };

        updateJoystick(touch);
      }, { passive: false });

      window.addEventListener('touchmove', (e) => {
        if (joyTouchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          const touch = e.changedTouches[i];
          if (touch.identifier === joyTouchId) {
            updateJoystick(touch);
            break;
          }
        }
      }, { passive: false });

      const resetJoystick = (e) => {
        if (joyTouchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === joyTouchId) {
            joyTouchId = null;
            joyThumb.style.transform = 'translate(0px, 0px)';
            this.player.touchMove.x = 0;
            this.player.touchMove.z = 0;
            break;
          }
        }
      };

      window.addEventListener('touchend', resetJoystick);
      window.addEventListener('touchcancel', resetJoystick);

      // Mouse fallback for virtual joystick
      let isMouseJoy = false;
      joyZone.addEventListener('mousedown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        isMouseJoy = true;
        const rect = joyZone.getBoundingClientRect();
        joyBaseCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        updateJoystick({ clientX: e.clientX, clientY: e.clientY });
      });

      window.addEventListener('mousemove', (e) => {
        if (!isMouseJoy) return;
        updateJoystick({ clientX: e.clientX, clientY: e.clientY });
      });

      window.addEventListener('mouseup', () => {
        if (!isMouseJoy) return;
        isMouseJoy = false;
        joyThumb.style.transform = 'translate(0px, 0px)';
        this.player.touchMove.x = 0;
        this.player.touchMove.z = 0;
      });
    }

    // Camera Touch Drag Zone
    const camZone = document.getElementById('camera-touch-zone');
    let camTouchId = null;
    let lastCamTouch = { x: 0, y: 0 };

    if (camZone) {
      camZone.addEventListener('touchstart', (e) => {
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
        if (camTouchId !== null) return;
        const touch = e.changedTouches[0];
        camTouchId = touch.identifier;
        lastCamTouch = { x: touch.clientX, y: touch.clientY };
      }, { passive: false });

      window.addEventListener('touchmove', (e) => {
        if (camTouchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          const touch = e.changedTouches[i];
          if (touch.identifier === camTouchId) {
            const dx = touch.clientX - lastCamTouch.x;
            const dy = touch.clientY - lastCamTouch.y;
            lastCamTouch = { x: touch.clientX, y: touch.clientY };

            const sensFactor = 0.004 * this.player.sensitivity;
            this.player.yaw -= dx * sensFactor;
            this.player.pitch -= dy * sensFactor;

            const maxPitch = (89 * Math.PI) / 180;
            this.player.pitch = Math.max(-maxPitch, Math.min(maxPitch, this.player.pitch));
            break;
          }
        }
      }, { passive: false });

      const resetCamera = (e) => {
        if (camTouchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === camTouchId) {
            camTouchId = null;
            break;
          }
        }
      };

      window.addEventListener('touchend', resetCamera);
      window.addEventListener('touchcancel', resetCamera);

      // Mouse fallback for camera drag
      let isMouseCam = false;
      camZone.addEventListener('mousedown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        isMouseCam = true;
        lastCamTouch = { x: e.clientX, y: e.clientY };
      });

      window.addEventListener('mousemove', (e) => {
        if (!isMouseCam) return;
        const dx = e.clientX - lastCamTouch.x;
        const dy = e.clientY - lastCamTouch.y;
        lastCamTouch = { x: e.clientX, y: e.clientY };

        const sensFactor = 0.004 * this.player.sensitivity;
        this.player.yaw -= dx * sensFactor;
        this.player.pitch -= dy * sensFactor;

        const maxPitch = (89 * Math.PI) / 180;
        this.player.pitch = Math.max(-maxPitch, Math.min(maxPitch, this.player.pitch));
      });

      window.addEventListener('mouseup', () => {
        isMouseCam = false;
      });
    }

    // Touch Action Buttons helper (Touch & Mouse support)
    const bindTouchAction = (id, onStart, onEnd) => {
      const el = document.getElementById(id);
      if (!el) return;

      let isDown = false;

      const handleStart = (e) => {
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
        if (isDown) return;
        isDown = true;
        onStart(e);
      };

      const handleEnd = (e) => {
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
        if (!isDown) return;
        isDown = false;
        if (onEnd) onEnd(e);
      };

      el.addEventListener('touchstart', handleStart, { passive: false });
      el.addEventListener('mousedown', handleStart);

      if (onEnd) {
        el.addEventListener('touchend', handleEnd, { passive: false });
        el.addEventListener('touchcancel', handleEnd, { passive: false });
        el.addEventListener('mouseup', handleEnd);
        el.addEventListener('mouseleave', handleEnd);
      } else {
        el.addEventListener('touchend', handleEnd, { passive: false });
        el.addEventListener('mouseup', handleEnd);
        el.addEventListener('click', (e) => {
          if (e.cancelable) e.preventDefault();
          e.stopPropagation();
        });
      }
    };

    // Fire Button
    bindTouchAction('btn-touch-fire', () => {
      this.isTouchFiring = true;
      if (this.gameState === 'PLAYING') {
        this.fireWeapon();
      }
    }, () => {
      this.isTouchFiring = false;
    });

    // Jump Button
    bindTouchAction('btn-touch-jump', () => {
      if (this.player.isGrounded) {
        this.player.vel.y = 5.5;
        this.player.isGrounded = false;
      }
    });

    // Skill Button
    bindTouchAction('btn-touch-skill', () => {
      if (this.gameState === 'PLAYING') {
        this.triggerActiveWeaponSkill();
      }
    });

    // Dash Button
    bindTouchAction('btn-touch-dash', () => {
      if (this.gameState === 'PLAYING') {
        this.player.triggerDash();
      }
    });

    // Reload Button
    bindTouchAction('btn-touch-reload', () => {
      if (this.gameState === 'PLAYING') {
        const weapon = this.weapons[this.activeWeaponIdx];
        if (weapon.reload()) {
          this.soundManager.playReload();
        }
      }
    });

    // Crouch Button
    bindTouchAction('btn-touch-crouch', () => {
      this.player.touchCrouch = !this.player.touchCrouch;
    });

    // Pause Button
    bindTouchAction('btn-touch-pause', () => {
      if (this.gameState === 'PLAYING') {
        this.pauseMatch();
      }
    });

    // Weapon Switch Buttons
    bindTouchAction('btn-touch-w1', () => this.switchWeapon(0));
    bindTouchAction('btn-touch-w2', () => this.switchWeapon(1));
    bindTouchAction('btn-touch-w3', () => this.switchWeapon(2));
  }

  triggerActiveWeaponSkill() {
    if (this.activeWeaponIdx === 0) {
      this.triggerOverclock();
    } else if (this.activeWeaponIdx === 1) {
      this.triggerPulseShockwave();
    } else {
      this.triggerRocketLeap();
    }
  }

  triggerOverclock() {
    if (this.player.overclockCooldown > 0) return;
    this.player.overclockCooldown = 8.0;
    this.player.overclockTimer = 5.0;

    this.soundManager.playBlastSound();
    const pPos = this.player.pos;
    this.particlePool.spawnRingSparks(pPos.clone().add(new Vec3(0, 0.8, 0)), 35, [0, 1, 1, 1]);

    const msg = this.currentLang === 'ar' 
      ? '⚡ تم تفعيل مهارة السلاح الأول (الشحن الفائق للبندقية - 0 اهتزاز)'
      : '⚡ WEAPON 1 SKILL: OVERCLOCK BARRAGE ACTIVATED!';
    this.addKillfeedMsg(msg, true);
  }

  triggerPulseShockwave() {
    if (this.player.shockwaveCooldown > 0) return;
    this.player.shockwaveCooldown = 6.0;
    this.soundManager.playShockwaveSound();

    const pPos = this.player.pos;
    this.particlePool.spawnRingSparks(pPos.clone().add(new Vec3(0, 0.5, 0)), 35, [0, 0.95, 1, 1]);

    // Knockback, 45 damage & 2.5s EMP stun to nearby bots within 14m
    for (const bot of this.bots) {
      if (!bot.isAlive) continue;
      const dist = bot.pos.distance(pPos);
      if (dist <= 14.0) {
        const pushDir = bot.pos.clone().sub(pPos);
        pushDir.y = 0;
        if (pushDir.lengthSq() > 0.001) pushDir.normalize();
        else pushDir.set(1, 0, 0);

        bot.pos.add(pushDir.scale(5.0));
        bot.pos.y = 0.0;
        bot.stunnedTimer = 2.5;

        const isKilled = bot.takeDamage(45, false);
        this.particlePool.spawnSparks(bot.pos, 15, [0, 0.9, 1, 1]);
        if (isKilled) {
          this.kills++;
          this.score += 100;
        }
      }
    }

    const msg = this.currentLang === 'ar'
      ? '💥 تم إطلاق مهارة السلاح الثاني (موجة النبض وشلل الأعداء)!'
      : '💥 WEAPON 2 SKILL: PULSE EMP SHOCKWAVE DISCHARGED!';
    this.addKillfeedMsg(msg, true);
  }

  triggerRocketLeap() {
    // Check ground touching restriction for realistic flight/leap
    if (!this.player.isGrounded || !this.player.canRocketJump) {
      const msg = this.currentLang === 'ar'
        ? '⚠️ يجب الهبوط على الأرض أولاً لاستخدام مهارة الطيران مجدداً!'
        : '⚠️ MUST LAND ON THE GROUND FIRST TO ROCKET LEAP AGAIN!';
      this.addKillfeedMsg(msg, false);
      return;
    }

    this.player.vel.y = 16.0;
    this.player.isGrounded = false;
    this.player.canRocketJump = false; // Cannot rocket leap again until player touches ground!

    this.soundManager.playBlastSound();

    const feetPos = this.player.pos.clone();
    feetPos.y -= this.player.currentHeight;
    this.particlePool.spawnSparks(feetPos, 25, [1, 0.5, 0.1, 1]);
    this.particlePool.spawnRingSparks(feetPos, 20, [1, 0.8, 0.2, 1]);

    const msg = this.currentLang === 'ar'
      ? '🚀 مهارة السلاح الثالث: انطلاق وطيران صاروخي في الهواء!'
      : '🚀 WEAPON 3 SKILL: ROCKET LEAP ACTIVATED!';
    this.addKillfeedMsg(msg, true);
  }

  openModal(id) {
    document.getElementById(id).classList.remove('hidden');
  }

  closeModal(id) {
    document.getElementById(id).classList.add('hidden');
  }

  showMainMenu() {
    this.gameState = 'MAIN_MENU';
    document.exitPointerLock();
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('pause-menu').classList.add('hidden');
    document.getElementById('summary-modal').classList.add('hidden');
    document.getElementById('main-menu').classList.remove('hidden');
  }

  startMatch() {
    this.soundManager.init();
    this.soundManager.resume();

    this.gameState = 'PLAYING';
    this.score = 0;
    this.kills = 0;
    this.headshots = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.matchTimer = 600;

    this.player.health = 100;
    this.player.armor = 100;
    this.player.pos.set(-18, 1.7, -18);

    for (const w of this.weapons) {
      w.ammoInMag = w.magSize;
      w.reserveAmmo = w.type === 'primary' ? 120 : (w.type === 'secondary' ? 48 : 0);
      w.isReloading = false;
    }

    this.initBots();

    document.getElementById('main-menu').classList.add('hidden');
    document.getElementById('pause-menu').classList.add('hidden');
    document.getElementById('summary-modal').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');

    this.safeRequestPointerLock();
  }

  safeRequestPointerLock() {
    if (document.pointerLockElement === document.body) return;
    try {
      const res = document.body.requestPointerLock();
      if (res && typeof res.catch === 'function') {
        res.catch((err) => {
          console.warn('Pointer lock request ignored:', err);
        });
      }
    } catch (err) {
      console.warn('Pointer lock request exception ignored:', err);
    }
  }

  pauseMatch() {
    this.gameState = 'PAUSED';
    document.getElementById('pause-menu').classList.remove('hidden');
  }

  resumeMatch() {
    this.gameState = 'PLAYING';
    document.getElementById('pause-menu').classList.add('hidden');
    this.safeRequestPointerLock();
  }

  switchWeapon(idx) {
    if (idx >= 0 && idx < this.weapons.length) {
      this.activeWeaponIdx = idx;
      for (let i = 0; i < 3; i++) {
        const slotEl = document.getElementById(`slot-${i+1}`);
        if (slotEl) slotEl.classList.toggle('active', i === idx);
        const touchBtn = document.getElementById(`btn-touch-w${i+1}`);
        if (touchBtn) touchBtn.classList.toggle('active', i === idx);
      }
    }
  }

  fireWeapon() {
    const weapon = this.weapons[this.activeWeaponIdx];
    const now = performance.now() / 1000;

    if (!weapon.canFire(now)) {
      if (weapon.ammoInMag === 0 && !weapon.isReloading) {
        if (weapon.reload()) this.soundManager.playReload();
      }
      return;
    }

    weapon.lastFireTime = now;
    if (weapon.type !== 'melee') {
      weapon.ammoInMag--;
    }
    this.shotsFired++;

    // Audio & Recoil
    this.soundManager.playShot(weapon.type);
    this.player.recoilPitch += weapon.recoilKick;
    this.player.recoilYaw += (Math.random() - 0.5) * weapon.recoilKick * 0.5;

    // Raycast Shooting logic
    const eyePos = this.player.getEyePosition();
    const rayDir = this.player.getLookDirection();

    // Accuracy Spread Jitter
    const spread = weapon.spreadBase + (this.player.isSprinting ? 0.03 : 0.0);
    rayDir.x += (Math.random() - 0.5) * spread;
    rayDir.y += (Math.random() - 0.5) * spread;
    rayDir.z += (Math.random() - 0.5) * spread;
    rayDir.normalize();

    let closestHitT = weapon.type === 'melee' ? 2.5 : 100.0;
    let hitBot = null;
    let isHeadshot = false;

    // Check Map Walls
    for (const col of this.map.colliders) {
      const t = col.intersectsRay(eyePos, rayDir, closestHitT);
      if (t !== null && t < closestHitT) {
        closestHitT = t;
      }
    }

    // Check Bots
    for (const bot of this.bots) {
      if (!bot.isAlive) continue;

      const headT = bot.getHeadWorldAABB().intersectsRay(eyePos, rayDir, closestHitT);
      if (headT !== null && headT < closestHitT) {
        closestHitT = headT;
        hitBot = bot;
        isHeadshot = true;
      } else {
        const bodyT = bot.getBodyWorldAABB().intersectsRay(eyePos, rayDir, closestHitT);
        if (bodyT !== null && bodyT < closestHitT) {
          closestHitT = bodyT;
          hitBot = bot;
          isHeadshot = false;
        }
      }
    }

    const hitPoint = eyePos.clone().add(rayDir.clone().scale(closestHitT));

    if (hitBot) {
      this.shotsHit++;
      const isKilled = hitBot.takeDamage(weapon.damage, isHeadshot);
      this.particlePool.spawnSparks(hitPoint, 10, isHeadshot ? [1, 0.2, 0.2, 1] : [1, 0.8, 0.2, 1]);

      this.soundManager.playHitMarker(isHeadshot);
      this.triggerHitMarker(isHeadshot);

      if (isKilled) {
        this.kills++;
        const pts = isHeadshot ? 150 : 100;
        if (isHeadshot) this.headshots++;
        this.score += pts;

        if (weapon.type !== 'melee') {
          const ammoMags = weapon.magSize;
          weapon.reserveAmmo += ammoMags;
          this.soundManager.playAmmoPickup();
          const ammoMsg = this.currentLang === 'ar'
            ? `🎒 +${ammoMags} ذخيرة (${weapon.name})`
            : `🎒 +${ammoMags} AMMO (${weapon.name})`;
          this.addKillfeedMsg(ammoMsg, true);
        } else {
          this.player.health = Math.min(this.player.maxHealth, this.player.health + 25);
          this.player.armor = Math.min(this.player.maxArmor, this.player.armor + 15);
          this.soundManager.playAmmoPickup();
          const healMsg = this.currentLang === 'ar'
            ? '💚 +25 صحة و +15 درع (مكافأة السيف)'
            : '💚 +25 HEALTH & +15 ARMOR (Blade Kill)';
          this.addKillfeedMsg(healMsg, true);
        }

        const killText = this.currentLang === 'ar'
          ? `🎯 تم القضاء على عدو ${isHeadshot ? '(إصابة رأسية 💥)' : ''} [+${pts} نقطة]`
          : `🎯 Enemy Defeated ${isHeadshot ? '(HEADSHOT 💥)' : ''} [+${pts} PTS]`;
        this.addKillfeedMsg(killText, isHeadshot);

        this.checkWaveProgress();
      }
    } else {
      // Impact Sparks on wall
      this.particlePool.spawnSparks(hitPoint, 6, [0.6, 0.7, 0.8, 1]);
    }

    // Special Skill: Stun Blade Ground Strike Rocket Jump!
    if (weapon.type === 'melee') {
      // Check if pointing downward towards floor or near floor
      if (this.player.pitch < -0.30 || (this.player.pos.y - this.player.currentHeight <= 0.8)) {
        if (!this.player.isGrounded || !this.player.canRocketJump) {
          const msg = this.currentLang === 'ar'
            ? '⚠️ يجب الهبوط على الأرض أولاً لاستخدام القفزة الصاروخية!'
            : '⚠️ MUST TOUCH GROUND FIRST TO ROCKET JUMP AGAIN!';
          this.addKillfeedMsg(msg, false);
          return;
        }

        this.player.vel.y = 16.0; // Launches double height upwards!
        this.player.isGrounded = false;
        this.player.canRocketJump = false; // Cannot jump/fly again until landing
        this.soundManager.playBlastSound();

        const feetPos = this.player.pos.clone();
        feetPos.y -= this.player.currentHeight;
        this.particlePool.spawnSparks(feetPos, 20, [1, 0.5, 0.1, 1]);
        this.particlePool.spawnRingSparks(feetPos, 16, [1, 0.8, 0.2, 1]);

        this.addKillfeedMsg('🚀 ROCKET JUMP! // قفزة صاروخية خارقة!', true);
      }
    }
  }

  triggerHitMarker(isHeadshot) {
    const hm = document.getElementById('hit-marker');
    hm.classList.toggle('headshot', isHeadshot);
    hm.classList.remove('hidden');
    setTimeout(() => hm.classList.add('hidden'), 120);
  }

  addKillfeedMsg(text, isHeadshot) {
    const kf = document.getElementById('killfeed');
    const msg = document.createElement('div');
    msg.className = `killfeed-msg ${isHeadshot ? 'headshot' : ''}`;
    msg.textContent = text;
    kf.appendChild(msg);
    setTimeout(() => msg.remove(), 4000);
  }

  updateHUD() {
    const currentWeapon = this.weapons[this.activeWeaponIdx];

    const hVal = document.getElementById('hud-health-val');
    if (hVal) hVal.textContent = `${Math.ceil(this.player.health)}%`;
    const hBar = document.getElementById('hud-health-bar');
    if (hBar) hBar.style.width = `${Math.max(0, this.player.health)}%`;

    const aVal = document.getElementById('hud-armor-val');
    if (aVal) aVal.textContent = `${Math.ceil(this.player.armor)}%`;
    const aBar = document.getElementById('hud-armor-bar');
    if (aBar) aBar.style.width = `${Math.max(0, this.player.armor)}%`;

    const wName = document.getElementById('hud-weapon-name');
    if (wName) wName.textContent = currentWeapon.name;
    const wType = document.getElementById('hud-weapon-type');
    if (wType) wType.textContent = currentWeapon.type.toUpperCase();

    const ammoMag = document.getElementById('hud-ammo-mag');
    const ammoReserve = document.getElementById('hud-ammo-reserve');
    const mobileAmmoEl = document.getElementById('mobile-ammo-val');

    if (currentWeapon.type === 'melee') {
      if (ammoMag) ammoMag.textContent = '∞';
      if (ammoReserve) ammoReserve.textContent = '—';
      if (mobileAmmoEl) mobileAmmoEl.textContent = '∞';
    } else {
      if (ammoMag) ammoMag.textContent = currentWeapon.ammoInMag;
      if (ammoReserve) ammoReserve.textContent = currentWeapon.reserveAmmo;
      if (mobileAmmoEl) mobileAmmoEl.textContent = `${currentWeapon.ammoInMag} / ${currentWeapon.reserveAmmo}`;
    }

    const reloadInd = document.getElementById('reload-indicator');
    if (reloadInd) reloadInd.classList.toggle('hidden', !currentWeapon.isReloading);

    // Score & Timer
    const scoreEl = document.getElementById('hud-score');
    if (scoreEl) scoreEl.textContent = this.score;

    const timerEl = document.getElementById('hud-timer');
    if (timerEl) {
      const mins = Math.floor(this.matchTimer / 60);
      const secs = Math.floor(this.matchTimer % 60);
      timerEl.textContent = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    }

    const waveEl = document.getElementById('hud-wave');
    if (waveEl) waveEl.textContent = `WAVE ${this.currentWave || 1}`;

    const aliveBots = this.bots ? this.bots.filter((b) => b.isAlive).length : 0;
    const totalWaveBots = this.waveTotalBots || 10;
    const killsEl = document.getElementById('hud-kills');
    if (killsEl) killsEl.textContent = `${aliveBots} / ${totalWaveBots}`;

    const fpsEl = document.getElementById('hud-fps');
    if (fpsEl) fpsEl.textContent = `${Math.round(this.fpsCounter)} FPS`;

    // Skills Cooldown Indicators Update
    const readyTxt = this.currentLang === 'ar' ? 'جاهز' : 'READY';

    const overclockBadge = document.getElementById('cd-overclock');
    const overclockVal = document.getElementById('cd-overclock-val');
    if (overclockBadge && overclockVal) {
      if (this.player.overclockTimer > 0) {
        overclockBadge.className = 'skill-cd-badge ready';
        overclockVal.textContent = `⚡ ACTIVE (${this.player.overclockTimer.toFixed(1)}s)`;
      } else if (this.player.overclockCooldown > 0) {
        overclockBadge.className = 'skill-cd-badge cooldown';
        overclockVal.textContent = `${this.player.overclockCooldown.toFixed(1)}s`;
      } else {
        overclockBadge.className = 'skill-cd-badge ready';
        overclockVal.textContent = readyTxt;
      }
    }

    const shockwaveBadge = document.getElementById('cd-shockwave');
    const shockwaveVal = document.getElementById('cd-shockwave-val');
    if (shockwaveBadge && shockwaveVal) {
      if (this.player.shockwaveCooldown > 0) {
        shockwaveBadge.className = 'skill-cd-badge cooldown';
        shockwaveVal.textContent = `${this.player.shockwaveCooldown.toFixed(1)}s`;
      } else {
        shockwaveBadge.className = 'skill-cd-badge ready';
        shockwaveVal.textContent = readyTxt;
      }
    }

    const dashBadge = document.getElementById('cd-dash');
    const dashVal = document.getElementById('cd-dash-val');
    if (dashBadge && dashVal) {
      if (this.player.dashCooldown > 0) {
        dashBadge.className = 'skill-cd-badge cooldown';
        dashVal.textContent = `${this.player.dashCooldown.toFixed(1)}s`;
      } else {
        dashBadge.className = 'skill-cd-badge ready';
        dashVal.textContent = readyTxt;
      }
    }
  }

  finishMatch() {
    this.gameState = 'GAME_OVER';
    document.exitPointerLock();

    document.getElementById('hud').classList.add('hidden');
    document.getElementById('summary-modal').classList.remove('hidden');

    document.getElementById('sum-score').textContent = this.score;
    document.getElementById('sum-kills').textContent = this.kills;
    document.getElementById('sum-headshots').textContent = this.headshots;

    const acc = this.shotsFired > 0 ? Math.round((this.shotsHit / this.shotsFired) * 100) : 0;
    document.getElementById('sum-accuracy').textContent = `${acc}%`;
  }

  loop(currentTime) {
    const dt = Math.min(0.05, (currentTime - this.lastFrameTime) / 1000);
    this.fpsCounter = 1.0 / Math.max(0.001, dt);
    this.lastFrameTime = currentTime;

    if (this.gameState === 'PLAYING') {
      this.matchTimer -= dt;
      if (this.matchTimer <= 0) {
        this.finishMatch();
      }

      // Update Player & Weapons
      this.player.update(dt, this.map.colliders);
      for (const w of this.weapons) w.update(dt);

      // Auto Fire for Primary Automatic Rifle (Mouse & Touch)
      if (this.gameState === 'PLAYING') {
        if (this.isTouchFiring) {
          this.fireWeapon();
        } else if (
          this.activeWeaponIdx === 0 &&
          this.player.keys['Mouse0'] &&
          document.pointerLockElement === document.body
        ) {
          this.fireWeapon();
        }
      }

      // Update Bots
      for (const bot of this.bots) {
        bot.update(
          dt,
          this.player.pos,
          this.map.colliders,
          this.soundManager,
          (botGunPos, targetPlayerPos, didHit, damageAmount) => {
            // Bot shoots tracer FX
            this.particlePool.spawnSparks(botGunPos, 4, didHit ? [1, 0.2, 0.2, 1] : [1, 0.8, 0.2, 1]);
            if (didHit) {
              if (this.player.takeDamage(damageAmount || 6)) {
                this.finishMatch();
              }
              // Flash damage vignette
              const vig = document.getElementById('damage-vignette');
              if (vig) {
                vig.classList.add('damage-flash');
                setTimeout(() => vig.classList.remove('damage-flash'), 150);
              }
            }
          }
        );
      }

      this.particlePool.update(dt);
      this.updateHUD();
    }

    // RENDER PASS
    this.render();

    requestAnimationFrame((t) => this.loop(t));
  }

  render() {
    const gl = this.renderer.gl;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Camera Matrices
    const eyePos = this.player.getEyePosition();
    const lookDir = this.player.getLookDirection();
    const targetPos = eyePos.clone().add(lookDir);

    const fovRad = (this.player.fov * Math.PI) / 180;
    const aspect = this.renderer.canvas.width / this.renderer.canvas.height;

    const projMat = new Mat4().perspective(fovRad, aspect, 0.1, 100.0);
    const viewMat = new Mat4().lookAt(eyePos, targetPos, new Vec3(0, 1, 0));

    // 1. Render World Map
    gl.useProgram(this.renderer.worldProg);
    gl.uniformMatrix4fv(this.renderer.worldLocs.uProjection, false, projMat.m);
    gl.uniformMatrix4fv(this.renderer.worldLocs.uView, false, viewMat.m);
    gl.uniform3f(this.renderer.worldLocs.uLightDir, 0.4, 0.9, 0.3);
    gl.uniform3f(this.renderer.worldLocs.uCameraPos, eyePos.x, eyePos.y, eyePos.z);
    gl.uniform3f(this.renderer.worldLocs.uFogColor, 0.035, 0.047, 0.063);

    const modelMat = new Mat4();
    gl.uniformMatrix4fv(this.renderer.worldLocs.uModel, false, modelMat.m);

    gl.bindVertexArray(this.map.mesh.vao);
    gl.drawElements(gl.TRIANGLES, this.map.mesh.indexCount, gl.UNSIGNED_SHORT, 0);

    // 2. Render Target Bots
    for (const bot of this.bots) {
      if (!bot.isAlive) continue;
      const botModel = new Mat4().translate(bot.pos).rotateY(bot.rotYaw);
      gl.uniformMatrix4fv(this.renderer.worldLocs.uModel, false, botModel.m);

      gl.bindVertexArray(bot.mesh.vao);
      gl.drawElements(gl.TRIANGLES, bot.mesh.indexCount, gl.UNSIGNED_SHORT, 0);
    }

    // 3. Render Particle Sparks
    for (const p of this.particlePool.particles) {
      if (!p.active) continue;
      const pModel = new Mat4().translate(p.pos).scale(new Vec3(0.1, 0.1, 0.1));
      gl.uniformMatrix4fv(this.renderer.worldLocs.uModel, false, pModel.m);

      gl.bindVertexArray(this.particlePool.mesh.vao);
      gl.drawElements(gl.TRIANGLES, this.particlePool.mesh.indexCount, gl.UNSIGNED_SHORT, 0);
    }

    // 4. Render Active 3D Weapon Viewmodel on top (Screen Space)
    if (this.gameState === 'PLAYING') {
      gl.clear(gl.DEPTH_BUFFER_BIT); // Clear depth buffer so weapon is never clipped by world walls!

      const activeWeapon = this.weapons[this.activeWeaponIdx];
      gl.useProgram(this.renderer.weaponProg);

      // Weapon Viewmodel Transform
      const weaponProj = new Mat4().perspective((60 * Math.PI) / 180, aspect, 0.01, 10.0);
      gl.uniformMatrix4fv(this.renderer.weaponLocs.uProjection, false, weaponProj.m);

      // Procedural weapon sway & recoil offset
      const recoilOffset = activeWeapon.lastFireTime ? Math.max(0, 0.1 - (performance.now() / 1000 - activeWeapon.lastFireTime) * 0.8) : 0;
      const weaponModel = new Mat4()
        .identity()
        .translate(new Vec3(0.28, -0.25 - recoilOffset * 0.5, -0.45 + recoilOffset))
        .rotateY(-0.1)
        .rotateX(recoilOffset * 0.5);

      gl.uniformMatrix4fv(this.renderer.weaponLocs.uModel, false, weaponModel.m);

      gl.bindVertexArray(activeWeapon.mesh.vao);
      gl.drawElements(gl.TRIANGLES, activeWeapon.mesh.indexCount, gl.UNSIGNED_SHORT, 0);
    }
  }
}

// Start Game Engine when DOM Content is Ready
window.addEventListener('DOMContentLoaded', () => {
  try {
    const game = new Game();
    requestAnimationFrame((t) => game.loop(t));
  } catch (err) {
    console.error('Failed to initialize 3D Tactical FPS Game:', err);
  }
});
