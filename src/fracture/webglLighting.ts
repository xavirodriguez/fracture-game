import { getBiomeById } from './biomes';
import { getSlagSecondLaserOffset, raycastObstacles } from './geometry';
import { SUN_DIR_X, SUN_DIR_Y, type BakedArenaAssets } from './proceduralTextures';
import { computeEffectiveViewScale } from './cameraMath';
import { ARENA_HEIGHT, ARENA_WIDTH, type FractureSimulation } from './simulation';

const MAX_LIGHTS = 12;
const HDR_SCALE = 2.5;
const MAX_INSTANCES = 384;
// Stride en floats por instancia: x, y, vx, vy, size, life, kind (0=dust, 1=spark, 2=shell, 3=turboSpark)
const INSTANCE_STRIDE_FLOATS = 7;

const VERT_SRC = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

// Pasada 1: PBR HDR (Parallax/Displacement Mapping + Normal + Roughness + HDRI/IBL + Anisotropic + SSS)
const LIGHT_FRAG_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uNormalMap;
uniform sampler2D uRoughnessMap;
uniform vec2 uViewport;
uniform vec2 uCamera;
uniform vec2 uShake;
uniform float uZoom;
uniform vec2 uArenaSize;
uniform vec2 uSunDir;
uniform float uTime;
uniform float uReducedMotion;
uniform vec3 uSunTint;
uniform vec3 uHdriZenith;
uniform vec3 uHdriHorizon;

uniform int uLightCount;
uniform vec4 uLightPosRad[${MAX_LIGHTS}];   // xy = world pos, z = radius, w = intensity
uniform vec3 uLightColor[${MAX_LIGHTS}];    // rgb

// Mapa de entorno solarizado procedural tipo HDRI (IBL parametrizado por bioma)
vec3 sampleProceduralHDRI(vec3 R, vec3 sunDir3) {
  float h = clamp(R.z, 0.0, 1.0);
  vec3 sky = mix(uHdriHorizon, uHdriZenith, pow(max(h, 0.0001), 0.55));

  float gantry = smoothstep(0.88, 0.96, abs(sin(R.x * 9.0 + R.y * 4.5))) * (1.0 - h * 0.7);
  sky *= mix(1.0, 0.55, gantry * 0.45);

  float sunAlign = max(dot(R, sunDir3), 0.0001);
  sky += uSunTint * 1.62 * pow(sunAlign, 48.0);
  sky += uSunTint * 0.52 * pow(sunAlign, 6.0);
  return sky;
}

// Lóbulo especular anisotrópico estirado (modelo Ward simplificado en espacio tangente)
float anisoSpecular(vec3 N, vec3 V, vec3 L, vec3 T, vec3 B, float ax, float ay) {
  vec3 H = normalize(L + V);
  float ndh = max(dot(N, H), 0.001);
  float ndl = max(dot(N, L), 0.0);
  float ndv = max(dot(N, V), 0.001);
  float hdt = dot(H, T) / max(ax, 0.05);
  float hdb = dot(H, B) / max(ay, 0.05);
  float expo = -(hdt * hdt + hdb * hdb) / max(ndh * ndh, 0.02);
  float norm = 1.0 / (4.0 * 3.14159 * max(ax * ay, 0.015) * sqrt(ndl * ndv + 0.001));
  return ndl * exp(expo) * clamp(norm, 0.0, 2.2);
}

void main() {
  vec2 screenPos = vec2(vUv.x * uViewport.x, (1.0 - vUv.y) * uViewport.y);
  vec2 worldPos = (screenPos - uViewport * 0.5) / uZoom + uCamera - uShake;

  if (worldPos.x < 0.0 || worldPos.x > uArenaSize.x || worldPos.y < 0.0 || worldPos.y > uArenaSize.y) {
    fragColor = vec4(0.0);
    return;
  }

  vec2 baseUv = worldPos / uArenaSize;

  // Displacement / Parallax Mapping ligero de 2 pasos leyendo heightmap empaquetado en G
  vec2 viewOffsetDir = clamp((screenPos - uViewport * 0.5) / max(uViewport.x, uViewport.y), vec2(-0.5), vec2(0.5));
  float pScale = 0.0085;
  float h0 = texture(uRoughnessMap, baseUv).g;
  vec2 uv1 = clamp(baseUv + viewOffsetDir * (h0 - 0.38) * pScale * 0.6, vec2(0.001), vec2(0.999));
  float h1 = texture(uRoughnessMap, uv1).g;
  vec2 mapUv = clamp(baseUv + viewOffsetDir * (h1 - 0.38) * pScale, vec2(0.001), vec2(0.999));

  vec3 N = normalize(texture(uNormalMap, mapUv).xyz * 2.0 - 1.0);
  float roughness = clamp(texture(uRoughnessMap, mapUv).r, 0.08, 0.99);

  float wetness = smoothstep(0.30, 0.14, roughness);
  float metalMask = smoothstep(0.62, 0.32, roughness) * (1.0 - wetness);
  float isCoolant = step(roughness, 0.145) * wetness;

  if (wetness > 0.01 && uReducedMotion < 0.5) {
    float wx = sin(worldPos.x * 0.085 + uTime * 2.4) * cos(worldPos.y * 0.095 - uTime * 1.9);
    float wy = cos(worldPos.x * 0.072 - uTime * 2.1) * sin(worldPos.y * 0.082 + uTime * 2.3);
    N = normalize(N + vec3(wx, wy, 0.0) * 0.075 * wetness);
  }

  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 Ls = normalize(vec3(-uSunDir.x, -uSunDir.y, 0.62));
  vec3 R = reflect(-V, N);

  vec3 refAxis = wetness > 0.1
    ? normalize(vec3(uSunDir.x, -uSunDir.y * 0.5, 0.0))
    : normalize(vec3(1.0, 0.18, 0.0));
  vec3 T = normalize(refAxis - N * dot(refAxis, N));
  vec3 B = normalize(cross(N, T));

  float shininess = mix(104.0, 6.0, roughness * roughness);
  float specWeight = mix(0.74, 0.04, roughness);
  float fresnel = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 3.0);

  vec3 Hs = normalize(Ls + V);
  float diffSun = max(dot(N, Ls), 0.0);
  float isoSun = pow(max(dot(N, Hs), 0.0001), shininess) * specWeight;
  float anisoAx = mix(0.58, 0.12, max(metalMask, wetness * 0.7));
  float anisoAy = mix(0.62, 0.44, max(metalMask, wetness * 0.7));
  float anisoSun = anisoSpecular(N, V, Ls, T, B, anisoAx, anisoAy) * max(metalMask * 0.45, wetness * 0.35);

  vec3 lightAccum = uSunTint * (max(diffSun - 0.5, 0.0) * 0.18 + isoSun * 0.30 + anisoSun * 0.38);

  // Micro-oclusión sutil derivada del heightmap (realza profundidad de grietas y juntas)
  float creviceAO = smoothstep(0.08, 0.42, h1);
  lightAccum *= mix(0.68, 1.0, creviceAO);

  // HDRI / IBL procedural reflejado en charcos y biseles metálicos
  vec3 ibl = sampleProceduralHDRI(R, Ls);
  float iblStrength = wetness * (0.28 + fresnel * 0.42) + metalMask * (0.09 + fresnel * 0.22);
  vec3 iblTint = mix(uSunTint, vec3(0.45, 0.92, 1.0), isCoolant * 0.65);
  lightAccum += ibl * iblTint * iblStrength;

  lightAccum += uSunTint * fresnel * (0.14 + wetness * 0.26);

  // Luces puntuales dinámicas en HDR + anisotropía + Subsurface Scattering
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= uLightCount) break;
    vec4 pr = uLightPosRad[i];
    vec3 lc = uLightColor[i];
    vec3 delta = vec3(pr.xy - worldPos, 46.0);
    float dist = length(delta);
    if (dist > pr.z) continue;

    float atten = 1.0 - dist / pr.z;
    atten = atten * atten;

    vec3 L = delta / max(dist, 0.001);
    vec3 H = normalize(L + V);

    float ndl = max(dot(N, L), 0.0);
    float wrapNdl = max((dot(N, L) + 0.42) / 1.42, 0.0001);
    float sss = pow(wrapNdl, 1.8) * (0.22 + isCoolant * 0.35 + (1.0 - roughness) * 0.18);

    float spec = pow(max(dot(N, H), 0.0001), shininess) * specWeight;
    float aniso = anisoSpecular(N, V, L, T, B, anisoAx, anisoAy) * max(metalMask * 0.65, wetness * 0.55);
    float edgeBoost = fresnel * ndl * 0.38;

    vec3 sssTint = mix(lc, mix(vec3(1.0, 0.62, 0.20), vec3(0.28, 0.94, 1.0), isCoolant), 0.42);
    lightAccum += lc * pr.w * atten * (ndl * 0.58 + spec * 1.25 + aniso * 0.85 + edgeBoost);
    lightAccum += sssTint * pr.w * atten * sss;
  }

  fragColor = vec4(clamp(lightAccum / ${HDR_SCALE.toFixed(1)}, 0.0, 1.0), 1.0);
}
`;

// Pasada 2: Extracción de altas luces HDR (bright-pass)
const BRIGHT_FRAG_SRC = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uSource;

void main() {
  vec3 hdr = texture(uSource, vUv).rgb * ${HDR_SCALE.toFixed(1)};
  float lum = dot(hdr, vec3(0.2126, 0.7152, 0.0722));
  float threshold = 0.56;
  float knee = 0.28;
  float soft = clamp(lum - threshold + knee, 0.0, 2.0 * knee);
  soft = soft * soft / (4.0 * knee + 0.0001);
  float contrib = max(soft, lum - threshold) / max(lum, 0.0001);
  vec3 bright = hdr * max(contrib, 0.0);
  fragColor = vec4(clamp(bright / ${HDR_SCALE.toFixed(1)}, 0.0, 1.0), 1.0);
}
`;

// Pasada 3 & 4: Blur gaussiano separable 9-tap (horizontal y vertical)
const BLUR_FRAG_SRC = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uSource;
uniform vec2 uDirection;

void main() {
  vec3 sum = texture(uSource, vUv).rgb * 0.227027;
  sum += texture(uSource, vUv + uDirection * 1.384615).rgb * 0.316216;
  sum += texture(uSource, vUv - uDirection * 1.384615).rgb * 0.316216;
  sum += texture(uSource, vUv + uDirection * 3.230769).rgb * 0.070270;
  sum += texture(uSource, vUv - uDirection * 3.230769).rgb * 0.070270;
  fragColor = vec4(sum, 1.0);
}
`;

// Pasada 5: Composición HDR + Bloom + Atmospheric Scattering cenital + Volumetric Light Shafts
const COMPOSITE_FRAG_SRC = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uLightTex;
uniform sampler2D uBloomTex;
uniform float uBloomStrength;
uniform vec2 uViewport;
uniform vec2 uCamera;
uniform vec2 uShake;
uniform float uZoom;
uniform vec2 uSunDir;
uniform float uTime;
uniform float uReducedMotion;
uniform vec4 uHeadlight;   // xy = world pos, z = angle, w = active intensity
uniform vec4 uBossLaser;   // xy = world pos, z = angle, w = active intensity
uniform vec4 uBossLaser2;  // segundo haz del Soberano de Escoria Mk-V
uniform vec3 uMieColor;
uniform vec3 uRayleighColor;
uniform vec3 uShaftColor;

vec3 softFilmic(vec3 x) {
  return (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float volumetricCone(vec2 worldPos, vec2 origin, float angle, float maxDist, float spreadCos) {
  vec2 delta = worldPos - origin;
  float dist = length(delta);
  if (dist > maxDist || dist < 4.0) return 0.0;
  vec2 dir = vec2(cos(angle), sin(angle));
  float align = dot(delta / dist, dir);
  float cone = smoothstep(spreadCos, 1.0, align);
  float fade = 1.0 - dist / maxDist;
  return cone * fade * fade;
}

void main() {
  vec3 lightHdr = texture(uLightTex, vUv).rgb * ${HDR_SCALE.toFixed(1)};
  vec3 bloomHdr = texture(uBloomTex, vUv).rgb * ${HDR_SCALE.toFixed(1)};

  vec2 screenPos = vec2(vUv.x * uViewport.x, (1.0 - vUv.y) * uViewport.y);
  vec2 worldPos = (screenPos - uViewport * 0.5) / uZoom + uCamera - uShake;

  // 1. Atmospheric scattering cenital parametrizado por bioma
  vec2 screenN = vec2(vUv.x, 1.0 - vUv.y);
  float sunCorner = clamp(1.0 - length(screenN - vec2(0.0, 0.0)) * 0.92, 0.0, 1.0);
  float shadowCorner = clamp(1.0 - length(screenN - vec2(1.0, 1.0)) * 1.15, 0.0, 1.0);
  float drift = uReducedMotion < 0.5 ? uTime * 14.0 : 0.0;
  float hazeNoise = noise2(worldPos * 0.0028 + vec2(drift * 0.015, drift * 0.009));

  vec3 mieScatter = uMieColor * pow(max(sunCorner, 0.0001), 2.2) * (0.09 + hazeNoise * 0.07);
  vec3 rayleighScatter = uRayleighColor * pow(max(shadowCorner, 0.0001), 2.0) * 0.06;
  vec3 atmos = mieScatter + rayleighScatter;

  // 2. Volumetric light shafts (rayos solares filtrados por vigas aéreas fuera de cámara)
  float motionScale = uReducedMotion < 0.5 ? 1.0 : 0.35;
  vec2 perpSun = vec2(-uSunDir.y, uSunDir.x);
  float projPerp = dot(worldPos, perpSun);
  float projAlong = dot(worldPos, uSunDir);
  float beamWave = sin(projPerp * 0.011 + sin(uTime * 0.22) * 0.35) * 0.5 + 0.5;
  float beamWave2 = sin(projPerp * 0.023 - 1.4 + uTime * 0.06) * 0.5 + 0.5;
  float shaftMask = smoothstep(0.62, 0.96, beamWave * 0.7 + beamWave2 * 0.35);
  float shaftFade = smoothstep(-250.0, 1200.0, 1600.0 - projAlong) * (0.45 + 0.55 * hazeNoise);
  vec3 sunShafts = uShaftColor * shaftMask * shaftFade * 0.085 * motionScale;

  // 3. Haces volumétricos de faros del vehículo y láser del jefe
  vec3 localVolumetric = vec3(0.0);
  if (uHeadlight.w > 0.01) {
    float hCone = volumetricCone(worldPos, uHeadlight.xy, uHeadlight.z, 265.0, 0.82);
    float dustMod = 0.78 + 0.38 * hazeNoise;
    localVolumetric += vec3(0.24, 0.90, 0.98) * hCone * uHeadlight.w * 0.28 * dustMod;
  }
  if (uBossLaser.w > 0.01) {
    float lCone = volumetricCone(worldPos, uBossLaser.xy, uBossLaser.z, 860.0, 0.992);
    localVolumetric += vec3(1.0, 0.62, 0.16) * lCone * uBossLaser.w * 0.45;
  }
  if (uBossLaser2.w > 0.01) {
    float lCone2 = volumetricCone(worldPos, uBossLaser2.xy, uBossLaser2.z, 860.0, 0.992);
    localVolumetric += vec3(1.0, 0.62, 0.16) * lCone2 * uBossLaser2.w * 0.45;
  }

  vec3 combined = lightHdr + bloomHdr * uBloomStrength + (atmos + sunShafts) * motionScale + localVolumetric;
  vec3 mapped = clamp(softFilmic(combined), 0.0, 0.96);
  fragColor = vec4(mapped, 1.0);
}
`;

// Pasada 6: GPU Instancing (chispas, casquillos metálicos y motas de polvo solarizado en 1 solo draw call)
const INSTANCE_VERT_SRC = `#version 300 es
precision highp float;

const vec2 QUAD[6] = vec2[6](
  vec2(-1.0, -1.0), vec2(1.0, -1.0), vec2(-1.0, 1.0),
  vec2(-1.0, 1.0),  vec2(1.0, -1.0), vec2(1.0, 1.0)
);

layout(location = 0) in vec4 aPosVel;     // xy = world pos, zw = velocity
layout(location = 1) in vec3 aMeta;       // x = size, y = life (0..1), z = kind (0=dust, 1=spark, 2=shell)

uniform vec2 uViewport;
uniform vec2 uCamera;
uniform vec2 uShake;
uniform float uZoom;

out vec2 vLocal;
out float vLife;
out float vKind;

void main() {
  vec2 corner = QUAD[gl_VertexID];
  vLocal = corner;
  vLife = aMeta.y;
  vKind = aMeta.z;

  vec2 vel = aPosVel.zw;
  float speed = length(vel);
  vec2 fwd = speed > 5.0 ? vel / speed : vec2(1.0, 0.0);
  vec2 right = vec2(-fwd.y, fwd.x);

  float stretch = (vKind > 0.5 && vKind < 1.5) || vKind >= 2.5
    ? clamp(1.0 + speed * 0.011, 1.0, 4.2)
    : vKind >= 1.5
      ? 1.9
      : 1.0;

  vec2 offsetWorld = fwd * (corner.x * aMeta.x * stretch) + right * (corner.y * aMeta.x);
  vec2 worldPos = aPosVel.xy + offsetWorld;
  vec2 screenPos = (worldPos - uCamera + uShake) * uZoom + uViewport * 0.5;
  vec2 ndc = vec2(
    (screenPos.x / uViewport.x) * 2.0 - 1.0,
    1.0 - (screenPos.y / uViewport.y) * 2.0
  );
  gl_Position = vec4(ndc, 0.0, 1.0);
}
`;

const INSTANCE_FRAG_SRC = `#version 300 es
precision highp float;
in vec2 vLocal;
in float vLife;
in float vKind;
out vec4 fragColor;

void main() {
  float d = length(vLocal);
  if (vKind < 0.5) {
    // Mota de polvo iluminada por el sol (scatter suave)
    float soft = smoothstep(1.0, 0.1, d);
    fragColor = vec4(vec3(0.98, 0.87, 0.62) * soft * vLife * 0.36, 1.0);
  } else if (vKind < 1.5) {
    // Chispa incandescente estirada por velocidad
    float core = smoothstep(1.0, 0.05, d);
    vec3 col = mix(vec3(0.96, 0.45, 0.08), vec3(1.0, 0.94, 0.72), core);
    fragColor = vec4(col * core * vLife * 0.95, 1.0);
  } else if (vKind < 2.5) {
    // Casquillo/metralla con reflejo metálico
    float box = step(abs(vLocal.x), 0.72) * step(abs(vLocal.y), 0.45);
    fragColor = vec4(vec3(0.88, 0.72, 0.36) * box * vLife * 0.75, 1.0);
  } else {
    // Chispa cian de escape turbo (paridad con FRACTURE_PALETTE.cyan / cyanCore)
    float core = smoothstep(1.0, 0.05, d);
    vec3 col = mix(vec3(0.13, 0.83, 0.93), vec3(0.8, 0.98, 0.95), core);
    fragColor = vec4(col * core * vLife * 0.95, 1.0);
  }
}
`;

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

function linkProgram(gl: WebGL2RenderingContext, vertSrc: string, fragSrc: string): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  if (!prog) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

interface RenderTarget {
  fbo: WebGLFramebuffer;
  tex: WebGLTexture;
  w: number;
  h: number;
}

/**
 * Capa híbrida WebGL2 PBR HDR (Etapas 2, 4 y 5):
 *  - Displacement/Parallax mapping de 2 pasos (heightmap empaquetado en canal G de roughnessCanvas)
 *  - Normal Mapping + Roughness Mapping + HDRI/IBL procedural + Reflexiones anisotrópicas + SSS
 *  - HDR Bloom real (bright-pass + blur separable 9-tap + ACES filmic shoulder)
 *  - Atmospheric scattering cenital + Volumetric light shafts (rayos solares, faros y láser del jefe)
 *  - GPU Instancing (hasta 384 motas de polvo, chispas y casquillos en 1 solo drawArraysInstanced)
 */
export class FractureWebGL2Lighting {
  private canvas: HTMLCanvasElement | null = null;
  private gl: WebGL2RenderingContext | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private instVao: WebGLVertexArrayObject | null = null;
  private instBuf: WebGLBuffer | null = null;

  private lightProg: WebGLProgram | null = null;
  private brightProg: WebGLProgram | null = null;
  private blurProg: WebGLProgram | null = null;
  private compositeProg: WebGLProgram | null = null;
  private instProg: WebGLProgram | null = null;

  private normalTex: WebGLTexture | null = null;
  private roughTex: WebGLTexture | null = null;

  private lightRT: RenderTarget | null = null;
  private bloomRTA: RenderTarget | null = null;
  private bloomRTB: RenderTarget | null = null;
  private bloomSupported = true;

  private uploadedSeed = '';
  private disabled = false;

  private lightUniforms: Record<string, WebGLUniformLocation | null> = {};
  private compUniforms: Record<string, WebGLUniformLocation | null> = {};
  private instUniforms: Record<string, WebGLUniformLocation | null> = {};
  private brightSourceLoc: WebGLUniformLocation | null = null;
  private blurSourceLoc: WebGLUniformLocation | null = null;
  private blurDirLoc: WebGLUniformLocation | null = null;

  private lightPosRad = new Float32Array(MAX_LIGHTS * 4);
  private lightColors = new Float32Array(MAX_LIGHTS * 3);

  // Pool de partículas instanciadas en GPU (0 = dust, 1 = spark, 2 = shell)
  private instData = new Float32Array(MAX_INSTANCES * INSTANCE_STRIDE_FLOATS);
  private instWriteIdx = 0;
  private instSeeded = false;
  private prevMs = 0;
  private prevBlastCount = 0;
  private rngState = 0x51a7f329;

  private rand(): number {
    this.rngState = (Math.imul(this.rngState, 1664525) + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  }

  public isAvailable(): boolean {
    return !this.disabled;
  }

  private spawnInstance(x: number, y: number, vx: number, vy: number, size: number, life: number, kind: number): void {
    const i = this.instWriteIdx * INSTANCE_STRIDE_FLOATS;
    this.instData[i] = x;
    this.instData[i + 1] = y;
    this.instData[i + 2] = vx;
    this.instData[i + 3] = vy;
    this.instData[i + 4] = size;
    this.instData[i + 5] = life;
    this.instData[i + 6] = kind;
    this.instWriteIdx = (this.instWriteIdx + 1) % MAX_INSTANCES;
  }

  private seedAmbientDust(): void {
    for (let k = 0; k < 140; k++) {
      this.spawnInstance(
        this.rand() * ARENA_WIDTH,
        this.rand() * ARENA_HEIGHT,
        14 + this.rand() * 20,
        10 + this.rand() * 14,
        2.2 + this.rand() * 3.0,
        0.55 + this.rand() * 0.45,
        0,
      );
    }
    this.instSeeded = true;
  }

  private stepInstancedParticles(sim: FractureSimulation, dt: number): void {
    if (!this.instSeeded) this.seedAmbientDust();

    const paused = sim.phase === 'PAUSED' || sim.phase === 'CHOICE';
    const d = paused ? dt * 0.15 : dt;

    // Emitir chispas / casquillos puramente visuales desde el estado actual
    if (!paused && !sim.reducedMotion) {
      const p = sim.player;
      if (p.isDrifting || p.isTurbo) {
        const rearX = p.x - Math.cos(p.angle) * (p.radius * 1.05);
        const rearY = p.y - Math.sin(p.angle) * (p.radius * 1.05);
        for (let s = 0; s < (p.isTurbo ? 3 : 2); s++) {
          const ang = p.angle + Math.PI + (this.rand() - 0.5) * 0.9;
          const spd = 140 + this.rand() * 190;
          this.spawnInstance(
            rearX,
            rearY,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd,
            2.2 + this.rand() * 2.0,
            0.85,
            p.isTurbo ? 3 : 1,
          );
        }
      }
      if (p.muzzleFlash > 0) {
        const sx = p.x + Math.cos(p.turretAngle) * 14;
        const sy = p.y + Math.sin(p.turretAngle) * 14;
        const side = p.turretAngle + Math.PI * 0.55 + (this.rand() - 0.5) * 0.5;
        const spd = 90 + this.rand() * 80;
        this.spawnInstance(sx, sy, Math.cos(side) * spd, Math.sin(side) * spd, 3.0, 0.95, 2);
      }
      if (sim.blastRings.length > this.prevBlastCount) {
        const newest = sim.blastRings[sim.blastRings.length - 1];
        if (newest) {
          for (let s = 0; s < 22; s++) {
            const ang = this.rand() * Math.PI * 2;
            const spd = 190 + this.rand() * 290;
            this.spawnInstance(newest.x, newest.y, Math.cos(ang) * spd, Math.sin(ang) * spd, 2.8 + this.rand() * 2.6, 1.0, 1);
          }
        }
      }
    }
    this.prevBlastCount = sim.blastRings.length;

    // Integrar todo el buffer de instancias
    for (let idx = 0; idx < MAX_INSTANCES; idx++) {
      const i = idx * INSTANCE_STRIDE_FLOATS;
      const life = this.instData[i + 5];
      if (life <= 0) continue;
      const kind = this.instData[i + 6];

      this.instData[i] += this.instData[i + 2] * d;
      this.instData[i + 1] += this.instData[i + 3] * d;

      if (kind < 0.5) {
        // Polvo solar en bucle continuo sobre la arena
        if (this.instData[i] > ARENA_WIDTH) this.instData[i] = 0;
        if (this.instData[i + 1] > ARENA_HEIGHT) this.instData[i + 1] = 0;
      } else {
        const isSpark = (kind > 0.5 && kind < 1.5) || kind >= 2.5;
        this.instData[i + 2] *= isSpark ? 0.94 : 0.91;
        this.instData[i + 3] *= isSpark ? 0.94 : 0.91;
        this.instData[i + 5] = Math.max(0, life - d * (isSpark ? 1.85 : 1.05));
      }
    }
  }

  private createTarget(gl: WebGL2RenderingContext, w: number, h: number): RenderTarget | null {
    const tex = gl.createTexture();
    const fbo = gl.createFramebuffer();
    if (!tex || !fbo) return null;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!complete) {
      gl.deleteFramebuffer(fbo);
      gl.deleteTexture(tex);
      return null;
    }
    return { fbo, tex, w, h };
  }

  private disposeTarget(gl: WebGL2RenderingContext, rt: RenderTarget | null): void {
    if (!rt) return;
    gl.deleteFramebuffer(rt.fbo);
    gl.deleteTexture(rt.tex);
  }

  private ensureTargets(gl: WebGL2RenderingContext, fullW: number, fullH: number): boolean {
    if (!this.bloomSupported) return false;
    const bw = Math.max(1, Math.round(fullW / 4));
    const bh = Math.max(1, Math.round(fullH / 4));

    if (
      this.lightRT &&
      this.lightRT.w === fullW &&
      this.lightRT.h === fullH &&
      this.bloomRTA &&
      this.bloomRTA.w === bw &&
      this.bloomRTA.h === bh &&
      this.bloomRTB
    ) {
      return true;
    }

    this.disposeTarget(gl, this.lightRT);
    this.disposeTarget(gl, this.bloomRTA);
    this.disposeTarget(gl, this.bloomRTB);

    this.lightRT = this.createTarget(gl, fullW, fullH);
    this.bloomRTA = this.createTarget(gl, bw, bh);
    this.bloomRTB = this.createTarget(gl, bw, bh);

    if (!this.lightRT || !this.bloomRTA || !this.bloomRTB) {
      this.disposeTarget(gl, this.lightRT);
      this.disposeTarget(gl, this.bloomRTA);
      this.disposeTarget(gl, this.bloomRTB);
      this.lightRT = null;
      this.bloomRTA = null;
      this.bloomRTB = null;
      this.bloomSupported = false;
      return false;
    }
    return true;
  }

  private ensureInit(canvas: HTMLCanvasElement): WebGL2RenderingContext | null {
    if (this.disabled) return null;
    if (this.gl && this.canvas === canvas) return this.gl;
    if (this.gl && this.canvas !== canvas) {
      this.dispose();
    }

    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
    });
    if (!gl) {
      this.disabled = true;
      return null;
    }

    this.canvas = canvas;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.gl = null;
      this.lightProg = null;
      this.brightProg = null;
      this.blurProg = null;
      this.compositeProg = null;
      this.instProg = null;
      this.lightRT = null;
      this.bloomRTA = null;
      this.bloomRTB = null;
      this.uploadedSeed = '';
    });

    const lightProg = linkProgram(gl, VERT_SRC, LIGHT_FRAG_SRC);
    const brightProg = linkProgram(gl, VERT_SRC, BRIGHT_FRAG_SRC);
    const blurProg = linkProgram(gl, VERT_SRC, BLUR_FRAG_SRC);
    const compositeProg = linkProgram(gl, VERT_SRC, COMPOSITE_FRAG_SRC);
    const instProg = linkProgram(gl, INSTANCE_VERT_SRC, INSTANCE_FRAG_SRC);
    if (!lightProg || !brightProg || !blurProg || !compositeProg || !instProg) {
      if (lightProg) gl.deleteProgram(lightProg);
      if (brightProg) gl.deleteProgram(brightProg);
      if (blurProg) gl.deleteProgram(blurProg);
      if (compositeProg) gl.deleteProgram(compositeProg);
      if (instProg) gl.deleteProgram(instProg);
      this.disabled = true;
      return null;
    }

    this.gl = gl;
    this.lightProg = lightProg;
    this.brightProg = brightProg;
    this.blurProg = blurProg;
    this.compositeProg = compositeProg;
    this.instProg = instProg;
    this.vao = gl.createVertexArray();
    this.normalTex = gl.createTexture();
    this.roughTex = gl.createTexture();
    this.bloomSupported = true;

    // Configurar VAO de instancias en GPU (1 draw call para todas las partículas)
    this.instVao = gl.createVertexArray();
    this.instBuf = gl.createBuffer();
    gl.bindVertexArray(this.instVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.instData.byteLength, gl.DYNAMIC_DRAW);
    const strideBytes = INSTANCE_STRIDE_FLOATS * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, strideBytes, 0);
    gl.vertexAttribDivisor(0, 1);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, strideBytes, 16);
    gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);

    for (const name of [
      'uNormalMap',
      'uRoughnessMap',
      'uViewport',
      'uCamera',
      'uShake',
      'uZoom',
      'uArenaSize',
      'uSunDir',
      'uTime',
      'uReducedMotion',
      'uSunTint',
      'uHdriZenith',
      'uHdriHorizon',
      'uLightCount',
      'uLightPosRad',
      'uLightColor',
    ]) {
      this.lightUniforms[name] = gl.getUniformLocation(lightProg, name);
    }

    for (const name of [
      'uLightTex',
      'uBloomTex',
      'uBloomStrength',
      'uViewport',
      'uCamera',
      'uShake',
      'uZoom',
      'uSunDir',
      'uTime',
      'uReducedMotion',
      'uHeadlight',
      'uBossLaser',
      'uBossLaser2',
      'uMieColor',
      'uRayleighColor',
      'uShaftColor',
    ]) {
      this.compUniforms[name] = gl.getUniformLocation(compositeProg, name);
    }

    for (const name of ['uViewport', 'uCamera', 'uShake', 'uZoom']) {
      this.instUniforms[name] = gl.getUniformLocation(instProg, name);
    }

    this.brightSourceLoc = gl.getUniformLocation(brightProg, 'uSource');
    this.blurSourceLoc = gl.getUniformLocation(blurProg, 'uSource');
    this.blurDirLoc = gl.getUniformLocation(blurProg, 'uDirection');

    return gl;
  }

  private uploadTexture(gl: WebGL2RenderingContext, tex: WebGLTexture, source: HTMLCanvasElement, unit: number): void {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  }

  public render(
    canvas: HTMLCanvasElement,
    sim: FractureSimulation,
    assets: BakedArenaAssets,
    cssW: number,
    cssH: number,
    dpr: number,
  ): void {
    const gl = this.ensureInit(canvas);
    if (
      !gl ||
      !this.lightProg ||
      !this.brightProg ||
      !this.blurProg ||
      !this.compositeProg ||
      !this.instProg ||
      !this.vao ||
      !this.instVao ||
      !this.instBuf ||
      !this.normalTex ||
      !this.roughTex
    ) {
      return;
    }

    const now = performance.now();
    const dt = this.prevMs > 0 ? Math.min(0.05, Math.max(0.001, (now - this.prevMs) / 1000)) : 1 / 60;
    this.prevMs = now;
    this.stepInstancedParticles(sim, dt);

    const targetW = Math.max(1, Math.round(cssW * dpr));
    const targetH = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    if (this.uploadedSeed !== assets.seedKey) {
      this.uploadTexture(gl, this.normalTex, assets.normalCanvas, 0);
      this.uploadTexture(gl, this.roughTex, assets.roughnessCanvas, 1);
      this.uploadedSeed = assets.seedKey;
    }

    let count = 0;
    const pushLight = (x: number, y: number, radius: number, intensity: number, r: number, g: number, b: number) => {
      if (count >= MAX_LIGHTS) return;
      const p4 = count * 4;
      const c3 = count * 3;
      this.lightPosRad[p4] = x;
      this.lightPosRad[p4 + 1] = y;
      this.lightPosRad[p4 + 2] = radius;
      this.lightPosRad[p4 + 3] = intensity;
      this.lightColors[c3] = r;
      this.lightColors[c3 + 1] = g;
      this.lightColors[c3 + 2] = b;
      count++;
    };

    const p = sim.player;
    pushLight(
      p.x + Math.cos(p.angle) * 28,
      p.y + Math.sin(p.angle) * 28,
      p.isTurbo ? 290 : 200,
      p.isTurbo ? 1.45 : 0.68,
      0.13, 0.86, 0.96,
    );

    if (p.muzzleFlash > 0) {
      const mx = p.x + Math.cos(p.turretAngle) * (p.radius + 22);
      const my = p.y + Math.sin(p.turretAngle) * (p.radius + 22);
      const isRail = p.weapon.id === 'rail';
      pushLight(mx, my, isRail ? 260 : 185, isRail ? 1.75 : 1.15, isRail ? 0.25 : 0.99, isRail ? 0.94 : 0.80, isRail ? 1.0 : 0.36);
    }

    for (const r of sim.blastRings) {
      if (count >= MAX_LIGHTS) break;
      const fade = Math.max(0, r.life / r.maxLife);
      pushLight(r.x, r.y, r.maxRadius * 2.7, fade * 1.9, 1.0, 0.64, 0.16);
    }

    if (sim.boss) {
      const b = sim.boss;
      if (b.phase === 3) {
        pushLight(b.x, b.y, 460, 1.8, 1.0, 0.68, 0.28);
      } else if (b.phase === 2) {
        pushLight(b.x, b.y, 380, 1.4, 0.96, 0.45, 0.12);
      } else {
        pushLight(b.x, b.y, 320, 1.05, 0.96, 0.62, 0.10);
      }
      if (b.state === 'laser') {
        const rage = Math.max(0, Math.min(1, 1 - b.hp / Math.max(1, b.maxHp)));
        const beamAngles =
          b.kind === 'slag_sovereign' ? [b.laserAngle, b.laserAngle + getSlagSecondLaserOffset(rage)] : [b.laserAngle];
        for (const ang of beamAngles) {
          const ray = raycastObstacles(b.x, b.y, ang, 860, sim.obstacles, 0);
          const d1 = Math.min(260, ray.dist * 0.45);
          const d2 = Math.min(580, ray.dist * 0.85);
          pushLight(b.x + Math.cos(ang) * d1, b.y + Math.sin(ang) * d1, 270, 1.35, 1.0, 0.74, 0.26);
          if (ray.dist > 300) {
            pushLight(b.x + Math.cos(ang) * d2, b.y + Math.sin(ang) * d2, 240, 1.15, 0.98, 0.56, 0.16);
          }
        }
      }
    }

    for (const e of sim.enemies) {
      if (count >= MAX_LIGHTS) break;
      if (e.state === 'telegraph') {
        pushLight(e.x, e.y, 170, 0.88, 0.98, 0.64, 0.08);
      }
    }

    if (count < MAX_LIGHTS) {
      const sortedProj = sim.projectiles
        .filter((pr) => pr.active)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
      for (const proj of sortedProj) {
        if (count >= MAX_LIGHTS) break;
        if (proj.owner === 'player') {
          const isMortar = proj.weapon === 'mortar';
          const isRail = proj.weapon === 'rail';
          pushLight(
            proj.x,
            proj.y,
            isMortar ? 140 : isRail ? 135 : 110,
            isMortar ? 0.95 : isRail ? 1.15 : 0.62,
            isMortar ? 0.98 : 0.14,
            isMortar ? 0.64 : 0.88,
            isMortar ? 0.10 : 0.98,
          );
        } else {
          pushLight(proj.x, proj.y, 98, 0.55, 0.94, 0.36, 0.08);
        }
      }
    }

    const shakeAmt = sim.reducedMotion ? sim.camera.shake * 0.2 : sim.camera.shake;
    const shakeX = shakeAmt > 0.1 ? Math.sin(sim.tickCount * 1.9) * shakeAmt : 0;
    const shakeY = shakeAmt > 0.1 ? Math.cos(sim.tickCount * 2.3) * shakeAmt : 0;
    const zoom = computeEffectiveViewScale(cssW, cssH, sim.camera.zoom ?? 1);
    const useBloom = this.ensureTargets(gl, targetW, targetH);

    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.vao);

    // PASADA 1: iluminación HDR con parallax/displacement mapping
    gl.bindFramebuffer(gl.FRAMEBUFFER, useBloom && this.lightRT ? this.lightRT.fbo : null);
    gl.viewport(0, 0, targetW, targetH);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const biome = getBiomeById(assets.biomeId);

    gl.useProgram(this.lightProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.normalTex);
    gl.uniform1i(this.lightUniforms.uNormalMap, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.roughTex);
    gl.uniform1i(this.lightUniforms.uRoughnessMap, 1);
    gl.uniform2f(this.lightUniforms.uViewport, cssW, cssH);
    gl.uniform2f(this.lightUniforms.uCamera, sim.camera.x, sim.camera.y);
    gl.uniform2f(this.lightUniforms.uShake, shakeX, shakeY);
    gl.uniform1f(this.lightUniforms.uZoom, zoom);
    gl.uniform2f(this.lightUniforms.uArenaSize, ARENA_WIDTH, ARENA_HEIGHT);
    gl.uniform2f(this.lightUniforms.uSunDir, SUN_DIR_X, SUN_DIR_Y);
    gl.uniform1f(this.lightUniforms.uTime, sim.tickCount * 0.016);
    gl.uniform1f(this.lightUniforms.uReducedMotion, sim.reducedMotion ? 1.0 : 0.0);
    gl.uniform3f(this.lightUniforms.uSunTint, biome.sunTint[0], biome.sunTint[1], biome.sunTint[2]);
    gl.uniform3f(this.lightUniforms.uHdriZenith, biome.hdriZenith[0], biome.hdriZenith[1], biome.hdriZenith[2]);
    gl.uniform3f(this.lightUniforms.uHdriHorizon, biome.hdriHorizon[0], biome.hdriHorizon[1], biome.hdriHorizon[2]);
    gl.uniform1i(this.lightUniforms.uLightCount, count);
    gl.uniform4fv(this.lightUniforms.uLightPosRad, this.lightPosRad);
    gl.uniform3fv(this.lightUniforms.uLightColor, this.lightColors);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (useBloom && this.lightRT && this.bloomRTA && this.bloomRTB) {
      // PASADA 2: Bright-pass a 1/4 de resolución
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomRTA.fbo);
      gl.viewport(0, 0, this.bloomRTA.w, this.bloomRTA.h);
      gl.useProgram(this.brightProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.lightRT.tex);
      gl.uniform1i(this.brightSourceLoc, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // PASADA 3: Blur gaussiano horizontal
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomRTB.fbo);
      gl.viewport(0, 0, this.bloomRTB.w, this.bloomRTB.h);
      gl.useProgram(this.blurProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomRTA.tex);
      gl.uniform1i(this.blurSourceLoc, 0);
      gl.uniform2f(this.blurDirLoc, 1.0 / this.bloomRTA.w, 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // PASADA 4: Blur gaussiano vertical
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomRTA.fbo);
      gl.viewport(0, 0, this.bloomRTA.w, this.bloomRTA.h);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomRTB.tex);
      gl.uniform1i(this.blurSourceLoc, 0);
      gl.uniform2f(this.blurDirLoc, 0.0, 1.0 / this.bloomRTB.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // PASADA 5: Composición final HDR + bloom + atmospheric scattering + volumetric light shafts
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, targetW, targetH);
      gl.useProgram(this.compositeProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.lightRT.tex);
      gl.uniform1i(this.compUniforms.uLightTex, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomRTA.tex);
      gl.uniform1i(this.compUniforms.uBloomTex, 1);
      gl.uniform1f(this.compUniforms.uBloomStrength, sim.reducedMotion ? 0.34 : 0.92);
      gl.uniform2f(this.compUniforms.uViewport, cssW, cssH);
      gl.uniform2f(this.compUniforms.uCamera, sim.camera.x, sim.camera.y);
      gl.uniform2f(this.compUniforms.uShake, shakeX, shakeY);
      gl.uniform1f(this.compUniforms.uZoom, zoom);
      gl.uniform2f(this.compUniforms.uSunDir, SUN_DIR_X, SUN_DIR_Y);
      gl.uniform1f(this.compUniforms.uTime, sim.tickCount * 0.016);
      gl.uniform1f(this.compUniforms.uReducedMotion, sim.reducedMotion ? 1.0 : 0.0);
      gl.uniform3f(this.compUniforms.uMieColor, biome.mieColor[0], biome.mieColor[1], biome.mieColor[2]);
      gl.uniform3f(this.compUniforms.uRayleighColor, biome.rayleighColor[0], biome.rayleighColor[1], biome.rayleighColor[2]);
      gl.uniform3f(this.compUniforms.uShaftColor, biome.shaftColor[0], biome.shaftColor[1], biome.shaftColor[2]);

      const headActive = sim.phase === 'PLAYING' || sim.phase === 'REPLAY' ? (p.isTurbo ? 1.35 : 0.85) : 0.0;
      gl.uniform4f(
        this.compUniforms.uHeadlight,
        p.x + Math.cos(p.angle) * (p.radius * 0.9),
        p.y + Math.sin(p.angle) * (p.radius * 0.9),
        p.angle,
        headActive,
      );

      if (sim.boss && (sim.boss.state === 'laser' || sim.boss.state === 'telegraph_laser')) {
        const bossIntensity = sim.boss.state === 'laser' ? 1.25 : 0.38;
        gl.uniform4f(
          this.compUniforms.uBossLaser,
          sim.boss.x,
          sim.boss.y,
          sim.boss.laserAngle,
          bossIntensity,
        );
        if (sim.boss.kind === 'slag_sovereign') {
          const rage = Math.max(0, Math.min(1, 1 - sim.boss.hp / Math.max(1, sim.boss.maxHp)));
          gl.uniform4f(
            this.compUniforms.uBossLaser2,
            sim.boss.x,
            sim.boss.y,
            sim.boss.laserAngle + getSlagSecondLaserOffset(rage),
            bossIntensity,
          );
        } else {
          gl.uniform4f(this.compUniforms.uBossLaser2, 0, 0, 0, 0);
        }
      } else {
        gl.uniform4f(this.compUniforms.uBossLaser, 0, 0, 0, 0);
        gl.uniform4f(this.compUniforms.uBossLaser2, 0, 0, 0, 0);
      }

      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // PASADA 6: GPU Instancing (1 drawArraysInstanced para motas de polvo, chispas y casquillos)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, targetW, targetH);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.instProg);
    gl.bindVertexArray(this.instVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.instData);
    gl.uniform2f(this.instUniforms.uViewport, cssW, cssH);
    gl.uniform2f(this.instUniforms.uCamera, sim.camera.x, sim.camera.y);
    gl.uniform2f(this.instUniforms.uShake, shakeX, shakeY);
    gl.uniform1f(this.instUniforms.uZoom, zoom);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, MAX_INSTANCES);
    gl.disable(gl.BLEND);
  }

  public dispose(): void {
    const gl = this.gl;
    if (gl) {
      this.disposeTarget(gl, this.lightRT);
      this.disposeTarget(gl, this.bloomRTA);
      this.disposeTarget(gl, this.bloomRTB);
      if (this.normalTex) gl.deleteTexture(this.normalTex);
      if (this.roughTex) gl.deleteTexture(this.roughTex);
      if (this.instBuf) gl.deleteBuffer(this.instBuf);
      if (this.instVao) gl.deleteVertexArray(this.instVao);
      if (this.vao) gl.deleteVertexArray(this.vao);
      if (this.lightProg) gl.deleteProgram(this.lightProg);
      if (this.brightProg) gl.deleteProgram(this.brightProg);
      if (this.blurProg) gl.deleteProgram(this.blurProg);
      if (this.compositeProg) gl.deleteProgram(this.compositeProg);
      if (this.instProg) gl.deleteProgram(this.instProg);
    }
    this.canvas = null;
    this.lightRT = null;
    this.bloomRTA = null;
    this.bloomRTB = null;
    this.normalTex = null;
    this.roughTex = null;
    this.instBuf = null;
    this.instVao = null;
    this.vao = null;
    this.lightProg = null;
    this.brightProg = null;
    this.blurProg = null;
    this.compositeProg = null;
    this.instProg = null;
    this.gl = null;
    this.uploadedSeed = '';
  }
}
