/**
 * Luqayma WebGL 2 Studio Viewer Engine
 * Renders SAQL parametric binary meshes with:
 *  - Object-space 3D noise texture (pores, fried crust mottling, seeds, pulp, waxy bloom)
 *  - Dynamic light-pass comparison shadow map (12-tap Vogel-disk PCF)
 *  - Analytical studio softbox reflections (main key softbox, strip accent, warm rim edge)
 *  - Split/combine hinge physics, stretchy filling strands, falling droplets, and orbiting garnishes
 *  - Pointer parallax, momentum drag orbiting, zoom, keyboard controls, and software-WebGL pacing
 */

const VERTEX_SHADER = `#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 params;
layout(location=3) in vec4 pivot;

uniform vec4 camera;
uniform vec4 motion;
uniform float flip;
uniform vec2 pointer;
uniform vec3 keyDir;

out vec3 N;
out vec3 V;
out vec3 lightPos;
out vec3 P;
out vec2 uv;
flat out int mat;
out float ambient;

mat2 turn(float a) {
  return mat2(cos(a), sin(a), -sin(a), cos(a));
}

// Reconstruct pastry-local frame from studio coordinates.
vec3 localFrame(vec3 p) {
  p.xy = turn(0.02 - flip * 0.59) * p.xy;
  p.yz = turn(0.58) * p.yz;
  return p;
}

vec3 studioFrame(vec3 p) {
  p.yz = turn(-0.58) * p.yz;
  p.xy = turn(flip * 0.59 - 0.02) * p.xy;
  return p;
}

vec3 rotateV(vec3 v) {
  v.xz = turn(-camera.x) * v.xz;
  v.yz = turn(camera.y) * v.yz;
  v.xy = turn(camera.z) * v.xy;
  return v;
}

void main() {
  vec3 p = pos;
  vec3 n = normal;
  vec3 texcoord = pos;
  mat = int(params.z + 0.5);
  ambient = params.w;
  uv = params.xy;

  float group = pivot.w;
  float t = motion.x;
  float open = motion.y;
  vec3 offset = vec3(1.025, 0.095, 0.0);
  float angle = 0.77 * open;

  if (group < 1.5) {
    // Left (group 0, side=-1) & Right (group 1, side=+1) pastry halves.
    // The stored mesh is posed open with hinge -side*0.77 so cut faces point toward +Z.
    float side = group * 2.0 - 1.0;
    p = localFrame(p) - offset * side;
    n = localFrame(n);
    p.xz = turn(side * 0.77) * p.xz;
    n.xz = turn(side * 0.77) * n.xz;

    float merge = 1.0 - smoothstep(0.0, 0.29, open);
    if (mat == 0) {
      texcoord = p;
      ambient = mix(ambient, 0.97, merge * (1.0 - smoothstep(0.0, 0.13, abs(p.x))));
    }
    if (mat == 17) texcoord = p;
    if (mat == 17 && open < 0.005) p *= 0.0;
    if (mat == 0) p.x -= side * 0.00042 * merge;
    if (mat == 18 || mat == 19 || side * p.x < -0.025) {
      p.x *= smoothstep(0.0, 0.46, open);
    }

    p.xz = turn(-side * angle) * p.xz;
    n.xz = turn(-side * angle) * n.xz;
    p = studioFrame(p + side * offset * open);
    n = studioFrame(n);
  } else if (group < 2.5) {
    // Stretchy filling strands emerge from the filling core as the halves split apart
    // and visibly stretch taut across the expanding gap with slight waist tension.
    float side = 2.0 * uv.x - 1.0;
    float weight = sin(3.1415926 * uv.x);
    float strandOpen = smoothstep(0.28, 0.72, t);
    float strandAppear = smoothstep(0.24, 0.40, t);
    float strandSpan = mix(0.22, 1.0, strandOpen) * open;
    float waist = 1.0 - 0.30 * sin(3.1415926 * strandOpen) * weight;
    vec3 seam = localFrame(p);
    seam.x *= strandSpan;
    seam.z *= strandAppear * waist * min(1.0, open * 1.85);
    seam.y = mix(0.02, seam.y, strandAppear * mix(0.55, 1.0, waist))
           + 0.14 * (1.0 - strandOpen) * weight
           + 0.095 * side * (open - 1.0);
    p = studioFrame(seam);
    p.y += weight * (0.09 * motion.z - 0.08 * (open - 1.0));
    if (open < 0.04 || t < 0.24) p *= 0.0;
  } else if (group < 9.5) {
    // Falling glossy jam / ganache droplets emerging from the stretching sauce.
    float side = mod(group, 2.0) < 0.5 ? 1.0 : -1.0;
    float drop = smoothstep(0.46, 0.84, t);
    float bead = smoothstep(0.72, 0.96, t);
    float dropVis = smoothstep(0.42, 0.52, t);
    vec3 anchor = pivot.xyz + vec3(0.0, 0.57, -0.24);
    if (group < 4.5) p = mix(anchor, p, drop);
    else p = pivot.xyz + (p - pivot.xyz) * bead + vec3(0.0, 0.36 * (1.0 - bead), 0.0);
    p = mix(anchor, p, dropVis);
    if (dropVis <= 0.002) p *= 0.0;
    else {
      p += studioFrame(side * offset * (open - 1.0));
      p.y += motion.z * 0.08;
    }
  } else {
    // Orbiting signature garnishes, crumbs, and syrup pearls.
    float phase = fract(sin(group * 793.8) * 641.73);
    float r = clamp((t - 0.42 - phase * 0.09) / 0.48, 0.0, 1.0);
    float fly = 1.0 - pow(1.0 - r, 3.0) + sin(3.1415926 * r) * r * 0.145;
    float spin = (1.0 - fly) * (phase - 0.5) * 9.0 + motion.z * 0.1 * sin(group);
    p -= pivot.xyz;
    p.xz = turn(spin) * p.xz;
    n.xz = turn(spin) * n.xz;
    p.xy = turn(-spin * 0.58) * p.xy;
    n.xy = turn(-spin * 0.58) * n.xy;
    p *= smoothstep(0.0, 0.5, r);
    p += pivot.xyz * mix(0.51, 1.0, fly);
    p.y += sin(r * 3.1415926) * (0.16 + 0.32 * phase) + 0.038 * motion.z * cos(group * 3.0);
    p.xy += vec2(pointer.x, -pointer.y) * (0.13 + 0.18 * phase) * r;
  }

  N = rotateV(n);
  P = texcoord;
  vec3 view = rotateV(p);
  V = view;
  vec3 across = normalize(cross(vec3(0.0, 1.0, 0.0), keyDir));
  lightPos = vec3(dot(across, view), dot(cross(keyDir, across), view), -dot(keyDir, view)) * 0.278;
  float depth = 1.0 - view.z * 0.039;

  #ifdef LIGHT_PASS
    gl_Position = vec4(lightPos, 1.0);
  #else
    gl_Position = vec4(view.xy * camera.w + vec2(0.0, motion.w), -view.z * 0.14, depth);
  #endif
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
precision highp sampler3D;
precision highp sampler2DShadow;

in vec3 N;
in vec3 P;
in vec3 V;
in vec3 lightPos;
in vec2 uv;
flat in int mat;
in float ambient;

uniform vec3 palette[20];
uniform vec2 pointer;
uniform vec3 keyDir;
uniform vec3 bounceColor;
uniform int flavor;
uniform sampler3D volume;
uniform sampler2DShadow shadowMap;
uniform float shadowScale;

out vec4 pixel;

vec4 field(float s) {
  return textureLod(volume, P * (s / 64.0), 0.0);
}

float sq(float x) { return x * x; }
float sat(float a) { return clamp(a, 0.0, 1.0); }
float lobe(vec3 r, vec3 light, float spread) {
  return pow(max(0.0, dot(r, normalize(light))), spread);
}

float panel(vec3 r, vec3 axis, vec2 size, float blur) {
  vec3 z = normalize(axis);
  vec3 x = normalize(cross(vec3(0.0, 1.0, 0.0), z));
  vec3 y = cross(z, x);
  float d = dot(r, z);
  vec2 q = abs(vec2(dot(r, x), dot(r, y))) / max(0.1, d) - size;
  float dist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  return smoothstep(0.35, 0.7, d) * (1.0 - smoothstep(-blur, blur, dist + 0.022));
}

float visibility(float nl) {
  if (shadowScale == 0.0 || nl <= 0.0) return 1.0;
  vec3 p = lightPos * 0.5 + 0.5;
  p.z -= shadowScale * (0.88 + 1.55 * (1.0 - nl));
  float s = 0.0;
  for (int j = 0; j < 12; j++) {
    float a = float(j) * 2.399963;
    vec2 tap = vec2(cos(a), sin(a)) * (sqrt(float(j) + 0.25) * 1.18 * shadowScale);
    s += texture(shadowMap, vec3(p.xy + tap, p.z));
  }
  return s / 12.0;
}

vec3 finish(vec3 c) {
  c = sqrt(max(c, vec3(0.0)));
  vec3 over = max(c - 0.81, vec3(0.0));
  return min(c, vec3(0.81)) + 0.19 * (1.0 - exp(-over / 0.19));
}

void main() {
  vec3 n = normalize(N);
  vec3 eye = normalize(vec3(-V.xy * 0.039, 1.0 - V.z * 0.039));
  if (dot(n, eye) < 0.0) n = -n;

  int m = mat;
  float u = uv.x;
  float v = uv.y;
  vec3 base = palette[m];
  vec4 coarse = field(6.4);
  vec4 fine = field(38.0);
  vec4 micro = field(118.0);
  float grain = micro.y - 0.5;
  float polish = 0.12;
  float rough = 0.55;
  float scatter = 0.08;
  float ao = clamp(ambient, 0.0, 1.0);
  vec3 glow = vec3(0.0);
  vec3 bump = vec3(0.0);

  if (m == 0) {
    vec4 bubbles = field(17.0);
    float fried = 0.48 * coarse.y + 0.32 * bubbles.x + 0.20 * fine.r;
    float pit = smoothstep(0.68, 0.84, fine.z + 0.22 * grain);
    float sugar = smoothstep(0.28, 0.77, 0.63 * coarse.g + 0.37 * bubbles.z);
    base = mix(vec3(0.62, 0.218, 0.038), vec3(1.25, 0.781, 0.276), smoothstep(0.12, 0.9, fried));
    base += vec3(0.074, 0.034, 0.012) * (1.0 - sugar);
    base *= 1.0 + 0.097 * grain - 0.24 * pit;
    glow = vec3(0.065, 0.013, 0.002);
    bump = 0.25 * (fine.xyz - 0.5) + 0.135 * (micro.rgb - 0.5) + 0.11 * (bubbles.zyw - 0.5);
    polish = mix(0.66, 0.31, sugar);
    rough = 0.155 + 0.18 * sugar;
    scatter = 0.24;
  } else if (m == 17) {
    vec4 holes = field(20.0);
    float hole = smoothstep(0.695, 0.886, holes.x * 0.67 + fine.b * 0.42 + 0.24 * grain);
    float pore = smoothstep(0.65, 0.90, fine.x + 0.24 * grain);
    float edge = smoothstep(0.86, 0.993, v + 0.036 * (fine.y - 0.5));
    base = mix(vec3(1.13, 0.934, 0.67), vec3(0.84, 0.385, 0.073), edge * edge);
    base *= 1.0 + 0.14 * grain - 0.43 * hole - 0.24 * pore + 0.19 * (fine.y - 0.5);
    bump = (fine.xyz - 0.5) * 0.55 + (micro.rgb - 0.5) * 0.35;
    scatter = 0.4;
    polish = 0.027;
    rough = 0.91;
  } else if (m == 18 || m == 19 || m == 1) {
    bool fruit = (flavor == 0 || flavor == 3);
    bool jam = (m == 18 && fruit);
    polish = m == 19 ? 0.32 : m == 1 ? 0.62 : jam ? 0.74 : 0.52;
    rough = m == 19 ? 0.38 : jam ? 0.113 : 0.188;
    scatter = m == 19 ? 0.31 : jam ? 0.42 : 0.19;
    float swirl = coarse.r * 0.61 + field(13.0).a * 0.39;
    if (m == 18) {
      float seed = smoothstep(0.77, 0.925, fine.z + 0.16 * grain);
      base *= 0.88 + 0.21 * swirl;
      if (jam) {
        float pulp = field(23.0).w;
        base *= 0.794 + 0.31 * swirl + 0.16 * (pulp - 0.5) - 0.23 * seed;
        glow = (flavor == 0 ? vec3(0.092, 0.002, 0.004) : vec3(0.025, 0.001, 0.047)) * (0.52 + swirl);
        bump = 0.113 * (coarse.rgb - 0.5) + 0.061 * (fine.rgb - 0.5);
      } else if (flavor == 2) {
        base = mix(base, vec3(0.64, 0.717, 0.19), 0.42 * swirl);
        base *= 1.0 - 0.21 * seed + 0.039 * grain;
        bump = (fine.xyz - 0.5) * 0.046;
      } else {
        glow = vec3(0.008, 0.001, 0.0004);
        bump = (coarse.xyz - 0.5) * 0.047;
      }
    }
    if (m == 19) {
      base = flavor == 1
        ? mix(base, vec3(0.94, 0.68, 0.48), 0.34)
        : mix(base, vec3(1.05, 0.945, 0.793), fruit ? 0.67 : 0.18);
    }
    if (m == 1) base *= 1.01 + 0.08 * (swirl - 0.5);
    bump += 0.019 * (micro.xyz - 0.5);
  } else if (m == 2) {
    base = mix(vec3(0.795, 0.018, 0.047), vec3(1.1, 0.143, 0.105), coarse.b);
    base += vec3(0.04, 0.31, 0.025) * smoothstep(0.61, 0.97, v);
    base *= 0.92 + 0.14 * fine.y + 0.077 * grain;
    bump = (fine.xyz - 0.5) * 0.19;
    polish = 0.40;
    rough = 0.23;
    scatter = 0.28;
    glow = vec3(0.08, 0.002, 0.001);
  } else if (m == 3) {
    float vein = 1.0 - smoothstep(0.0, 0.046, abs(v - 0.5));
    base = mix(vec3(0.094, 0.31, 0.02), vec3(0.48, 0.75, 0.114), 0.58 * fine.x + 0.33 * u + 0.21 * vein);
    base *= 0.92 + 0.16 * sin(44.0 * u - 16.0 * abs(v - 0.5));
    polish = 0.19;
    rough = 0.54;
  } else if (m == 4) {
    base = vec3(0.975, 0.724, 0.326);
    polish = 0.14;
    rough = 0.52;
  } else if (m == 5) {
    base = vec3(0.44, 0.205, 0.105) * (0.94 + 0.10 * coarse.z + 0.035 * grain);
    bump = 0.014 * (fine.xyz - 0.5);
    polish = 0.58;
    rough = 0.20;
    scatter = 0.12;
    glow = vec3(0.012, 0.003, 0.001);
  } else if (m == 7 || m == 8 || m == 9) {
    float ridge = sin(47.0 * u + 6.0 * sin(v * 13.0));
    if (m == 7) base = mix(vec3(0.309, 0.343, 0.037), vec3(0.81, 0.86, 0.209), coarse.z);
    if (m == 9) base = mix(vec3(0.851, 0.625, 0.366), vec3(1.1, 0.99, 0.795), 0.32 + 0.56 * coarse.r);
    base *= 1.0 + 0.086 * grain + 0.037 * ridge + 0.14 * (fine.x - 0.5);
    polish = 0.12;
    rough = 0.50;
    scatter = 0.21;
    bump = 0.154 * (fine.xyz - 0.5);
  } else if (m == 10 || m == 11) {
    if (m == 10) {
      float bloom = smoothstep(0.24, 0.8, 0.64 * coarse.x + 0.36 * fine.y);
      base = mix(vec3(0.089, 0.043, 0.20), vec3(0.32, 0.42, 0.64), bloom);
      base += vec3(0.048, 0.051, 0.082) * grain;
      polish = 0.22 - 0.124 * bloom;
      rough = 0.28 + 0.36 * bloom;
      bump = 0.088 * (micro.xyz - 0.5);
    }
  } else if (m == 15) {
    polish = 0.78;
    rough = 0.14;
  }

  n = normalize(n + bump);
  vec3 aim = vec3(pointer.x * 0.19, -pointer.y * 0.16, 0.0);
  vec3 rimDir = normalize(vec3(0.63, 0.71, -0.53));
  vec3 fillDir = normalize(vec3(0.84, 0.19, 0.58));

  float nl = dot(n, keyDir);
  float ndv = sat(dot(n, eye));
  float vis = visibility(nl);
  float wrap = max(0.0, (nl + scatter) / (1.0 + scatter));
  float key = wrap * (0.17 + 0.83 * vis);
  float rim = max(0.0, dot(n, rimDir));
  float fill = max(0.0, dot(n, fillDir));
  float occlusion = 0.18 + 0.82 * ao;

  vec3 hemi = mix(0.135 * bounceColor, vec3(0.294, 0.286, 0.315), 0.5 + 0.5 * n.y);
  vec3 indirect = hemi + vec3(0.094, 0.084, 0.082) * ndv + 0.19 * vec3(0.94, 0.956, 1.0) * fill;
  vec3 light = indirect * occlusion + vec3(1.06, 0.998, 0.936) * key * (0.44 + 0.56 * ao);
  light += vec3(1.0, 0.83, 0.652) * (0.53 * rim * rim + 0.115 * rim) * ao;

  float grazing = pow(1.0 - ndv, 3.0);
  vec3 color = base * base * light + glow * (0.53 + 0.44 * ndv + 0.84 * rim) * occlusion;
  color += scatter * base * base * vec3(0.47, 0.26, 0.133) * rim * grazing * ao;

  vec3 r = reflect(-eye, n);
  float blur = 0.042 + 0.71 * rough * rough;
  float studio = panel(r, keyDir, vec2(0.435, 0.27), blur);
  float strip = panel(r, vec3(0.90, 0.32, 0.10) + aim * 0.5, vec2(0.093, 0.56), blur);
  float edge = panel(r, vec3(0.42, 0.79, -0.72), vec2(0.68, 0.136), blur);
  float sheen = lobe(r, keyDir, 13.0 - 8.0 * rough);
  float fresnel = 0.83 + 2.45 * grazing;
  float flash = polish * sq(1.0 - 0.79 * rough);
  vec3 specular = vec3(1.0, 0.972, 0.922) * ((1.31 * studio + 0.48 * lobe(r, keyDir, 74.0)) * flash + 0.255 * polish * sheen) * (0.18 + 0.82 * vis);
  specular += flash * (0.62 * strip * vec3(1.0, 0.96, 0.91) + 1.18 * edge * vec3(1.0, 0.911, 0.788));
  specular += polish * (0.074 * fill * fill + 0.13 * lobe(r, rimDir, 14.0) + 0.114 * grazing) * bounceColor;

  color += specular * fresnel * ao;
  pixel = vec4(finish(color) + 0.012 * grain, 1.0);
}`;

const GLAZES = [
  [1.06, 0.304, 0.465],
  [0.415, 0.199, 0.105],
  [0.676, 0.795, 0.259],
  [0.562, 0.315, 0.849],
];
const FILLS = [
  [0.968, 0.045, 0.147],
  [0.415, 0.165, 0.093],
  [0.611, 0.763, 0.149],
  [0.404, 0.074, 0.571],
];
const REFLECTIONS = [
  [1.31, 0.71, 0.75],
  [1.23, 0.82, 0.63],
  [1.05, 1.0, 0.68],
  [1.0, 0.80, 1.13],
];

function buildPalette(i: number): Float32Array {
  return new Float32Array([
    1, 0.565, 0.197,
    ...GLAZES[i],
    1, 0.075, 0.124,
    0.265, 0.635, 0.064,
    1, 0.743, 0.331,
    0.323, 0.112, 0.047,
    0.66, 0.325, 0.136,
    0.528, 0.704, 0.082,
    0.91, 0.762, 0.243,
    1, 0.877, 0.631,
    0.211, 0.238, 0.484,
    0.103, 0.073, 0.169,
    1, 0.956, 0.9,
    0.962, 0.075, 0.4,
    1, 0.79, 0.058,
    0.82, 0.032, 0.09,
    0.175, 0.769, 0.949,
    1.16, 0.925, 0.626,
    ...FILLS[i],
    ...GLAZES[i].map((n) => n * 0.44 + 0.56),
  ]);
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const smooth = (x: number) => x * x * (3 - 2 * x);
const ramp = (v: number, a: number, b: number) => smooth(clamp((v - a) / (b - a), 0, 1));

interface UploadedModel {
  i: number;
  vao: WebGLVertexArrayObject;
  count: number;
  palette: Float32Array;
  flip: number;
}

export interface ViewerCallbacks {
  onStatusChange: (status: 'loading' | 'live' | 'fallback') => void;
  onHintChange: (hint: string) => void;
  onSpinChange: (spinning: boolean) => void;
}

export interface LuqaymaViewerController {
  show: (flavorIndex: number) => void;
  toggleOpen: () => void;
  reset: (play: boolean) => void;
  toggleSpin: () => void;
  zoomBy: (delta: number) => void;
  dispose: () => void;
}

export function createLuqaymaViewer(
  canvas: HTMLCanvasElement,
  stageEl: HTMLElement,
  shadowEl: HTMLElement | null,
  callbacks: ViewerCallbacks
): LuqaymaViewerController {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
  });

  if (!gl || typeof DecompressionStream === 'undefined') {
    callbacks.onStatusChange('fallback');
    return {
      show: () => {},
      toggleOpen: () => {},
      reset: () => {},
      toggleSpin: () => {},
      zoomBy: () => {},
      dispose: () => {},
    };
  }

  // Detect software WebGL strictly for resolution/shadow cost tuning.
  const isSoftwareGl = (() => {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  })();

  function compileShader(type: number, source: string): WebGLShader {
    const s = gl!.createShader(type);
    if (!s) throw new Error('Unable to create shader');
    gl!.shaderSource(s, source);
    gl!.compileShader(s);
    if (!gl!.getShaderParameter(s, gl!.COMPILE_STATUS)) {
      throw new Error(gl!.getShaderInfoLog(s) || 'Shader compilation failed');
    }
    return s;
  }

  function buildProgram(vsSrc: string, fsSrc: string): WebGLProgram {
    const p = gl!.createProgram();
    if (!p) throw new Error('Unable to create program');
    const vs = compileShader(gl!.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl!.FRAGMENT_SHADER, fsSrc);
    gl!.attachShader(p, vs);
    gl!.attachShader(p, fs);
    gl!.linkProgram(p);
    gl!.deleteShader(vs);
    gl!.deleteShader(fs);
    if (!gl!.getProgramParameter(p, gl!.LINK_STATUS)) {
      throw new Error(gl!.getProgramInfoLog(p) || 'Program link failed');
    }
    return p;
  }

  let program: WebGLProgram;
  let depthProgram: WebGLProgram;
  try {
    program = buildProgram(VERTEX_SHADER, FRAGMENT_SHADER);
    depthProgram = buildProgram(
      VERTEX_SHADER.replace('#version 300 es', '#version 300 es\n#define LIGHT_PASS'),
      '#version 300 es\nprecision highp float;void main(){}'
    );
  } catch (err) {
    console.error('Luqayma WebGL init failed:', err);
    callbacks.onStatusChange('fallback');
    return {
      show: () => {},
      toggleOpen: () => {},
      reset: () => {},
      toggleSpin: () => {},
      zoomBy: () => {},
      dispose: () => {},
    };
  }

  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);

  const uni = (name: string) => gl.getUniformLocation(program, name);
  const colorsLoc = uni('palette[0]');
  const bgLoc = uni('bounceColor');
  const variantLoc = uni('flavor');

  const locations = [program, depthProgram].map((p) => ({
    camera: gl.getUniformLocation(p, 'camera'),
    motion: gl.getUniformLocation(p, 'motion'),
    flip: gl.getUniformLocation(p, 'flip'),
    pointer: gl.getUniformLocation(p, 'pointer'),
    keyDir: gl.getUniformLocation(p, 'keyDir'),
  }));

  const coarseInput = window.matchMedia('(pointer: coarse)').matches;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  // 64^3 object-space 3D noise texture (xorshift32 PRNG)
  const volumeTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_3D, volumeTex);
  const noiseBytes = new Uint8Array(64 * 64 * 64 * 4);
  let seed = 318517;
  for (let i = 0; i < noiseBytes.length; i++) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    noiseBytes[i] = seed & 255;
  }
  gl.texImage3D(
    gl.TEXTURE_3D,
    0,
    gl.RGBA8,
    64,
    64,
    64,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    noiseBytes
  );
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.uniform1i(uni('volume'), 0);

  // Light-pass comparison depth shadow map
  const mapSize = isSoftwareGl ? 512 : coarseInput ? 768 : 1280;
  const depthTex = gl.createTexture();
  const fbo = gl.createFramebuffer();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, depthTex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, mapSize, mapSize);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthTex, 0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  const castShadows =
    !isSoftwareGl && gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.uniform1i(uni('shadowMap'), 1);
  gl.uniform1f(uni('shadowScale'), castShadows ? 1 / mapSize : 0);

  const fullSize = isSoftwareGl ? 640 : coarseInput ? 896 : 1120;
  canvas.width = canvas.height = fullSize;

  const modelCache: Array<Promise<UploadedModel> | undefined> = [];
  let active: UploadedModel | null = null;
  let seq = 0;
  let raf = 0;
  let timerId = 0;
  let disposed = false;
  let begin = 0;
  let zoom = 1;
  let yaw = 0;
  let pitch = 0;
  let vel = 0;
  let last = 0;
  let loop = false;
  let playing = false;
  let visible = true;
  let phase = 1;
  let target = 1;
  let origin = 1;
  let duration = 0;
  let hx = 0;
  let hy = 0;
  let mx = 0;
  let my = 0;
  let slowFrames = 0;
  let compact = false;
  let lastHint = '';

  let drag: {
    x: number;
    y: number;
    id: number;
    time: number;
    moved: boolean;
  } | null = null;

  async function loadModel(i: number): Promise<UploadedModel> {
    const resp = await fetch(`/assets/mesh${i}.saql`);
    if (!resp.ok) throw new Error(`Failed to fetch mesh${i}.saql`);
    const rawBuf = await resp.arrayBuffer();
    const bytes = new Uint8Array(rawBuf);
    let buf: ArrayBuffer;
    // Detect gzip magic bytes (1f 8b) so we stay immune to transparent proxy decompression.
    if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      buf = await new Response(stream).arrayBuffer();
    } else {
      buf = rawBuf;
    }

    const data = new DataView(buf);
    const gridCount = data.getUint32(0, true);
    const count = data.getUint32(4, true);
    const faces = data.getUint32(8, true);

    const vertices = new Float32Array(count * 14);
    const indices = new Uint32Array(faces * 3);
    const pivots = Array.from({ length: 128 }, () => [1e3, 1e3, 1e3, -1e3, -1e3, -1e3]);

    let offset = 12 + 8 * gridCount;
    let k = 0;
    let j = 0;

    for (let a = 0; a < gridCount; a++) {
      const h = 12 + a * 8;
      const nu = data.getUint16(h, true);
      const nv = data.getUint16(h + 2, true);
      const mat = data.getUint16(h + 4, true);
      const g = data.getUint16(h + 6, true);
      const box = pivots[Math.min(g, pivots.length - 1)];

      for (let u = 0; u <= nu; u++) {
        for (let v = 0; v <= nv; v++, k++, offset += 10) {
          const id = k * 14;
          for (let c = 0; c < 3; c++) {
            const coord = data.getInt16(offset + 2 * c, true) / 8192;
            vertices[id + c] = coord;
            vertices[id + 3 + c] = data.getInt8(offset + 6 + c) / 127;
            box[c] = Math.min(box[c], coord);
            box[c + 3] = Math.max(box[c + 3], coord);
          }
          vertices[id + 6] = u / nu;
          vertices[id + 7] = v / nv;
          vertices[id + 8] = mat;
          vertices[id + 9] = data.getUint8(offset + 9) / 255;
          vertices[id + 13] = g;
          if (u && v) {
            indices[j++] = k - nv - 2;
            indices[j++] = k - 1;
            indices[j++] = k;
            indices[j++] = k - nv - 2;
            indices[j++] = k;
            indices[j++] = k - nv - 1;
          }
        }
      }
    }

    for (let id = 0; id < vertices.length; id += 14) {
      const box = pivots[Math.min(Math.round(vertices[id + 13]), pivots.length - 1)];
      for (let c = 0; c < 3; c++) {
        vertices[id + 10 + c] = 0.5 * (box[c] + box[c + 3]);
      }
    }

    const vao = gl!.createVertexArray();
    if (!vao) throw new Error('Unable to create VAO');
    gl!.bindVertexArray(vao);
    const vbo = gl!.createBuffer();
    gl!.bindBuffer(gl!.ARRAY_BUFFER, vbo);
    gl!.bufferData(gl!.ARRAY_BUFFER, vertices, gl!.STATIC_DRAW);
    const ibo = gl!.createBuffer();
    gl!.bindBuffer(gl!.ELEMENT_ARRAY_BUFFER, ibo);
    gl!.bufferData(gl!.ELEMENT_ARRAY_BUFFER, indices, gl!.STATIC_DRAW);
    [0, 3, 6, 10].forEach((first, idx) => {
      gl!.enableVertexAttribArray(idx);
      gl!.vertexAttribPointer(idx, idx < 2 ? 3 : 4, gl!.FLOAT, false, 56, first * 4);
    });
    gl!.bindVertexArray(null);

    return {
      i,
      vao,
      count: indices.length,
      palette: buildPalette(i),
      flip: i % 2 ? -1 : 1,
    };
  }

  function emitHint(msg: string) {
    if (msg !== lastHint) {
      lastHint = msg;
      callbacks.onHintChange(msg);
    }
  }

  function schedule() {
    if (!raf && !timerId && active && visible && !disposed) {
      raf = requestAnimationFrame(draw);
    }
  }

  function renderSize(elapsed: number, changing: boolean) {
    if (isSoftwareGl) return;
    if (reduced.matches || !changing) slowFrames = 0;
    else if (elapsed > 48) slowFrames++;
    else slowFrames = Math.max(0, slowFrames - 1);

    if (!compact && slowFrames >= 3) {
      compact = true;
      canvas.width = canvas.height = coarseInput ? 592 : 736;
    } else if (compact && !changing) {
      compact = false;
      canvas.width = canvas.height = fullSize;
    }
  }

  function draw(now: number) {
    raf = 0;
    if (!active || !visible || disposed) return;

    const elapsed = last ? now - last : 16.67;
    const dt = clamp(elapsed / 16.67, 0, 6);
    last = now;
    if (!begin) begin = now;

    const time = playing ? clamp((now - begin) / duration, 0, 1) : 1;
    if (playing) phase = origin + (target - origin) * time;
    if (time === 1) playing = false;

    const t = phase;
    emitHint(
      target < 1
        ? 'Click to open · Drag to orbit'
        : t < 0.41
          ? 'Move cursor or drag to orbit'
          : 'Click to combine · Drag to orbit'
    );

    const settle = clamp(t / 0.24, 0, 1);
    const ease = 1 - (1 - settle) ** 3;
    const pop = 1 + (1 - settle) ** 2 * (2.6 * settle - 1);
    const split = ramp(t, 0.25, 0.68);
    const bounce = Math.sin(Math.PI * clamp((t - 0.54) / 0.38, 0, 1)) ** 2;
    const pull = split + 0.058 * bounce;

    const follow = 1 - Math.pow(0.83, dt);
    hx += (mx - hx) * follow;
    hy += (my - hy) * follow;
    if (Math.abs(hx - mx) < 0.0009) hx = mx;
    if (Math.abs(hy - my) < 0.0009) hy = my;

    if (!drag) {
      yaw += vel * dt;
      vel *= Math.pow(0.912, dt);
    }
    if (loop) yaw += 0.009 * dt;

    const changing = playing || loop || Math.abs(vel) > 0.0005 || mx !== hx || my !== hy;
    renderSize(elapsed, changing || !!drag);

    const scale = zoom * (0.70 + 0.68 * pop - 0.38 * split);
    const tilt = yaw + hx * 0.30 + (ease - 1) * 0.73 * active.flip;
    const kx = -0.73 + hx * 0.21;
    const ky = 0.93 - hy * 0.18;
    const kz = 0.66;
    const inv = 1 / Math.hypot(kx, ky, kz);

    if (shadowEl) {
      shadowEl.style.transform = `translateX(${
        -active.flip * split * 8 * Math.cos(tilt) + hx * 4
      }%) scale(${0.73 + 0.32 * split + 0.12 * Math.abs(Math.sin(tilt))}, ${0.8 + 0.22 * split})`;
      shadowEl.style.opacity = String(0.14 + 0.16 * split);
    }

    gl!.bindVertexArray(active.vao);

    const runPass = (isLight: boolean) => {
      gl!.useProgram(isLight ? depthProgram : program);
      const loc = locations[isLight ? 1 : 0];
      gl!.uniform3f(loc.keyDir, kx * inv, ky * inv, kz * inv);
      gl!.uniform1f(loc.flip, active!.flip);
      gl!.uniform2f(loc.pointer, hx, hy);
      gl!.uniform4f(
        loc.camera,
        tilt,
        pitch + hy * 0.23 - 0.29 * (1 - split) + 0.23 * (1 - ease),
        (-0.52 * (1 - ease) - 0.135 * (1 - split) + 0.035 * bounce) * active!.flip,
        (0.372 * scale) / 1.14
      );
      gl!.uniform4f(
        loc.motion,
        t,
        pull,
        Math.sin((t - 0.32) * Math.PI * 5.0) * ramp(t, 0.32, 0.52) * (1 - ramp(t, 0.72, 1)),
        -0.087 * (1 - ease) + 0.019 * Math.sin(Math.PI * t) - 0.011 * hy
      );

      if (isLight) {
        gl!.bindFramebuffer(gl!.FRAMEBUFFER, fbo);
        gl!.viewport(0, 0, mapSize, mapSize);
        gl!.clear(gl!.DEPTH_BUFFER_BIT);
        gl!.enable(gl!.POLYGON_OFFSET_FILL);
        gl!.polygonOffset(1.65, 1.55);
      } else {
        gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
        gl!.viewport(0, 0, canvas.width, canvas.height);
        gl!.clearColor(0, 0, 0, 0);
        gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT);
        gl!.uniform3fv(colorsLoc, active!.palette);
        gl!.uniform1i(variantLoc, active!.i);
        gl!.uniform3fv(bgLoc, REFLECTIONS[active!.i]);
      }

      gl!.drawElements(gl!.TRIANGLES, active!.count, gl!.UNSIGNED_INT, 0);
      if (isLight) gl!.disable(gl!.POLYGON_OFFSET_FILL);
    };

    if (castShadows) runPass(true);
    runPass(false);
    callbacks.onStatusChange('live');

    if (changing) {
      if (isSoftwareGl) {
        timerId = window.setTimeout(() => {
          timerId = 0;
          schedule();
        }, 33);
      } else {
        schedule();
      }
    }
  }

  function setSpin(on: boolean) {
    loop = on;
    callbacks.onSpinChange(on);
    schedule();
  }

  function clearScheduled() {
    if (timerId) {
      clearTimeout(timerId);
      timerId = 0;
    }
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  function reset(play: boolean) {
    clearScheduled();
    begin = 0;
    last = 0;
    vel = yaw = pitch = 0;
    zoom = 1;
    drag = null;
    playing = play;
    loop = false;
    callbacks.onSpinChange(false);
    hx = hy = mx = my = 0;
    target = 1;
    origin = phase = playing ? 0 : 1;
    duration = 3600;
    emitHint(playing ? 'Opening… Drag to orbit' : 'Click to combine · Drag to orbit');
    schedule();
  }

  function toggleOpen() {
    clearScheduled();
    loop = false;
    callbacks.onSpinChange(false);
    vel = 0;
    begin = 0;
    last = 0;
    origin = phase;
    target = target === 1 ? 0.22 : 1;
    duration = Math.max(600, Math.abs(target - origin) * 2800);
    playing = true;
    emitHint(target === 1 ? 'Click to combine · Drag to orbit' : 'Click to open · Drag to orbit');
    schedule();
  }

  function zoomBy(delta: number) {
    zoom = clamp(zoom + delta, 0.74, 1.55);
    schedule();
  }

  const onPointerLeave = () => {
    mx = my = 0;
    schedule();
  };

  const onPointerDown = (e: PointerEvent) => {
    if (!active || drag || e.button !== 0) return;
    stageEl.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, time: performance.now(), moved: false };
    setSpin(false);
    vel = 0;
    schedule();
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!drag && e.pointerType === 'mouse' && !reduced.matches && active) {
      const box = stageEl.getBoundingClientRect();
      mx = clamp((2 * (e.clientX - box.left)) / box.width - 1, -1, 1);
      my = clamp((2 * (e.clientY - box.top)) / box.height - 1, -1, 1);
      schedule();
      return;
    }
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
    if (!drag.moved) {
      yaw += hx * 0.30;
      pitch += hy * 0.23;
      mx = my = hx = hy = 0;
    }
    const s = 5 / Math.max(260, stageEl.clientWidth);
    const dx = (e.clientX - drag.x) * s;
    const dy = (e.clientY - drag.y) * s;
    const now = performance.now();
    yaw += dx;
    pitch = clamp(pitch + dy, -1.48, 1.48);
    vel = reduced.matches ? 0 : clamp((dx * 16.67) / Math.max(now - drag.time, 10), -0.075, 0.075);
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, time: now, moved: true };
    schedule();
  };

  const onPointerUp = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (performance.now() - drag.time > 80) vel = 0;
    if (!drag.moved && e.type === 'pointerup') toggleOpen();
    drag = null;
    schedule();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === ' ') {
      e.preventDefault();
      if (!e.repeat) toggleOpen();
      return;
    }
    const actions: Record<string, () => void> = {
      ArrowLeft: () => { yaw -= 0.22; },
      ArrowRight: () => { yaw += 0.22; },
      ArrowDown: () => { pitch = clamp(pitch + 0.15, -1.48, 1.48); },
      ArrowUp: () => { pitch = clamp(pitch - 0.15, -1.48, 1.48); },
      '+': () => zoomBy(0.14),
      '=': () => zoomBy(0.14),
      '-': () => zoomBy(-0.14),
      Home: () => reset(false),
      Enter: () => reset(true),
    };
    if (actions[e.key]) {
      e.preventDefault();
      e.stopPropagation();
      setSpin(false);
      actions[e.key]();
      schedule();
    }
  };

  const onContextLost = (e: Event) => {
    e.preventDefault();
    active = null;
    callbacks.onStatusChange('fallback');
  };

  const resizeObs = new ResizeObserver(() => schedule());
  resizeObs.observe(canvas);

  const interObs = new IntersectionObserver((entries) => {
    visible = entries[0]?.isIntersecting ?? true;
    if (visible) schedule();
  });
  interObs.observe(stageEl);

  stageEl.addEventListener('pointerleave', onPointerLeave);
  stageEl.addEventListener('pointerdown', onPointerDown);
  stageEl.addEventListener('pointermove', onPointerMove);
  stageEl.addEventListener('pointerup', onPointerUp);
  stageEl.addEventListener('pointercancel', onPointerUp);
  stageEl.addEventListener('lostpointercapture', onPointerUp);
  stageEl.addEventListener('keydown', onKeyDown);
  window.addEventListener('blur', onPointerLeave);
  canvas.addEventListener('webglcontextlost', onContextLost);

  const show = async (flavorIndex: number) => {
    const stamp = ++seq;
    clearScheduled();
    active = null;
    callbacks.onStatusChange('loading');
    try {
      const model = await (modelCache[flavorIndex] ??= loadModel(flavorIndex));
      if (stamp !== seq || disposed) return;
      active = model;
      reset(true);
    } catch (err) {
      modelCache[flavorIndex] = undefined;
      console.error('Failed to load Luqayma model:', err);
      if (stamp === seq && !disposed) callbacks.onStatusChange('fallback');
    }
  };

  return {
    show,
    toggleOpen,
    reset,
    toggleSpin: () => {
      vel = 0;
      setSpin(!loop);
    },
    zoomBy,
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(raf);
      clearTimeout(timerId);
      resizeObs.disconnect();
      interObs.disconnect();
      stageEl.removeEventListener('pointerleave', onPointerLeave);
      stageEl.removeEventListener('pointerdown', onPointerDown);
      stageEl.removeEventListener('pointermove', onPointerMove);
      stageEl.removeEventListener('pointerup', onPointerUp);
      stageEl.removeEventListener('pointercancel', onPointerUp);
      stageEl.removeEventListener('lostpointercapture', onPointerUp);
      stageEl.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('blur', onPointerLeave);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      gl.deleteTexture(volumeTex);
      gl.deleteTexture(depthTex);
      gl.deleteFramebuffer(fbo);
      gl.deleteProgram(program);
      gl.deleteProgram(depthProgram);
    },
  };
}
