// The three programs of the buildings layer (ARCHITECTURE 14.2: at most 16 programs in the whole game).
//   BUILDING  every batched mesh: buildings, ruins, landmarks, megastructures, props, greenery, border, backdrop
//   GLOW      the instanced glow sprites
//   HOLO      placement ghost, its cell overlay and the thumbnails (uKind 0 ghost · 1 thumbnail · 2 cells)
import { GLSL_COMMON_FRAG, GLSL_COMMON_VERT } from '../shared';

/** Object state texture: 128 objects per row, two texels each. */
export const OBJ_TEX_W = 256;
export const OBJ_TEX_H = 64;
export const OBJ_SLOTS = (OBJ_TEX_W / 2) * OBJ_TEX_H;

const SPIN = /* glsl */ `
vec2 al_spin(vec2 o, float speed) {
  float a = uTime * (speed - 128.0) / 16.0;
  float c = cos(a), s = sin(a);
  return vec2(o.x * c - o.y * s, o.x * s + o.y * c);
}`;

// Kerzenhöhe (14.4): districts with flag 16 in uCellTex.A render lamps low and warm and windows dimmer
const KERZE = /* glsl */ `
float al_kerze(vec2 worldXZ) {
  ivec2 c = clamp(ivec2(floor(worldXZ)), ivec2(0), ivec2(127));
  return float((int(texelFetch(uCellTex, c, 0).a * 255.0 + 0.5) & 16) != 0);
}`;

export const BUILDING_VERT = GLSL_COMMON_VERT + SPIN + KERZE + /* glsl */ `
in vec3 position;
in vec4 normal;
in vec2 uv;
in vec4 color;
in vec4 mat;
in vec2 aObj;
uniform sampler2D uObjTex;
uniform float uLampScale;
out vec3 vWorld;
out vec3 vNormal;
out vec2 vUv;
out vec4 vColor;
out float vKerze;
flat out vec4 vMat;
flat out vec4 vS0;
flat out vec4 vS1;
flat out vec2 vObj;
void main() {
  int slot = int(aObj.x + 0.5);
  ivec2 tc = ivec2((slot & 127) * 2, slot >> 7);
  vS0 = texelFetch(uObjTex, tc, 0);
  vS1 = texelFetch(uObjTex, tc + ivec2(1, 0), 0);
  vec3 p = position;
  vec3 n = normal.xyz;
  vec2 u = uv / 256.0;
  int flags = int(mat.y + 0.5);
  if ((flags & 1) != 0) {
    p.xz += al_spin(u, mat.z);
    n.xz = al_spin(n.xz, mat.z);
    u = vec2(length(u), p.y);
  }
  vKerze = al_kerze(p.xz);
  if ((flags & 2) != 0) p.y *= uLampScale * (1.0 - 0.4 * vKerze);
  vWorld = p;
  vNormal = n;
  vUv = u;
  vColor = color;
  vMat = mat;
  vObj = vec2(aObj.x, aObj.y / 256.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const ANIM = /* glsl */ `
vec3 al_hue(float h) { return clamp(abs(fract(h + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
// brightness factor of an animated emissive face; 'level' (4) is resolved by the caller
float al_anim(int anim, vec3 world, vec2 uv, float seed) {
  float t = uTime;
  if (anim == 1) return 0.72 + 0.28 * sin(t * 2.2 + seed * 6.0);
  if (anim == 2) return step(0.5, fract(t * 0.8 + seed));
  if (anim == 3) return 0.35 + 0.65 * smoothstep(0.55, 0.9, fract((world.x + world.z + world.y) * 0.22 - t * 0.55));
  if (anim == 5) return 0.66 + 0.34 * al_hash(vec2(floor(t * 11.0), seed * 91.0));
  if (anim == 7) return 0.25 + 0.75 * smoothstep(0.6, 1.0, sin(atan(world.z - floor(world.z), world.x - floor(world.x)) + t * 1.4));
  if (anim == 8) return 0.62 + 0.38 * sin(t * 0.9 + seed * 6.0);
  if (anim == 9) return 0.45 + 0.55 * step(0.42, al_hash(floor(world.xz * 5.0) + floor(world.y * 5.0) * 7.0 + floor(t * 1.6 + seed * 3.0) * 13.0));
  if (anim == 10) return uNight;
  return 1.0;
}`;

export const BUILDING_FRAG = GLSL_COMMON_FRAG + ANIM + /* glsl */ `
in vec3 vWorld;
in vec3 vNormal;
in vec2 vUv;
in vec4 vColor;
in float vKerze;
flat in vec4 vMat;
flat in vec4 vS0;      // clip progress, lit share, power, flags
flat in vec4 vS1;      // accent rgb (display), charge
flat in vec2 vObj;     // slot, height
uniform vec4 uLook;    // x werkslicht · y zyanlicht · z fensterfest · w pflanzkuebel
uniform float uWinTime;
out vec4 outColor;

float al_window(int style, vec2 f) {
  vec2 c = abs(f - 0.5);
  if (style == 1) return step(c.x, 0.14) * step(c.y, 0.36);
  if (style == 2) return step(c.x, 0.46) * step(c.y, 0.24);
  if (style == 3) return step(c.x, 0.4) * step(c.y, 0.4);
  if (style == 4) return step(length(c), 0.3);
  if (style == 5) return step(c.x, 0.26) * step(f.y, 0.62) * step(0.12, f.y) + step(length(f - vec2(0.5, 0.62)), 0.26) * step(0.62, f.y);
  if (style == 6) return step(abs(c.x - 0.22), 0.14) * step(c.y, 0.3);
  if (style == 7) return step(c.x + c.y * 0.6, 0.38) * step(c.y, 0.34);
  return step(c.x, 0.28) * step(c.y, 0.3);
}

void main() {
  int flags = int(vS0.a * 255.0 + 0.5);
  float clip = vS0.r;
  float clipY = clip * vObj.y;
  if (clip < 0.995 && vWorld.y > clipY + 0.02) discard;

  int mode = int(vMat.x + 0.5);
  int anim = int(vMat.w + 0.5);
  float param = vColor.a * 255.0;
  float seed = fract(vObj.x * 0.6180339);
  vec3 n = normalize(vNormal);
  vec4 lf = al_lightField(vWorld.xz);
  vec3 accent = pow(vS1.rgb, vec3(2.2));
  float power = vS0.b;
  vec3 albedo = vColor.rgb;
  vec3 glowCol = vec3(0.0);
  float glow = 0.0;

  if (mode == 1) {                                         // wall with windows
    vec2 cell = floor(vUv);
    float m = clamp(al_window(int(param + 0.5), fract(vUv)), 0.0, 1.0);
    float h1 = al_hash(cell + vObj.x * 7.0);
    float h2 = al_hash(cell * 3.0 + vObj.x * 13.0 + 5.0);
    float share = vS0.g * 0.35 * uWinTime;
    if ((flags & 16) != 0) share = max(share, 0.55 * uLook.x);
    if ((flags & 4) != 0) share = max(share, 0.5 * uLook.y * uNight);
    share = max(share, uLook.z * uNight);
    if ((flags & 64) != 0 && h1 < 0.04) share = max(share, uNight);   // one window per house stays lit all night
    bool echo = (flags & 32) != 0 && h1 < 0.035;            // a ruin that still holds an echo: one blinking cyan window
    if (echo) share = 1.0;
    float lit = step(h1, share);
    vec3 wc = h2 < 0.7 ? vec3(1.0, 0.62, 0.26) : h2 < 0.9 ? vec3(1.0, 0.86, 0.66) : vec3(0.3, 0.86, 0.9);
    if ((flags & 4) != 0 && uLook.y > 0.5) wc = vec3(0.24, 0.86, 0.92);
    if (echo) wc = vec3(0.3, 0.9, 1.0);
    albedo = mix(albedo, albedo * 0.3 + vec3(0.012, 0.02, 0.032), m);
    glowCol = wc;
    glow = m * lit * (0.3 + 1.5 * uNight) * (0.7 + 0.3 * h2) * max(power, 0.3) * (1.0 - 0.45 * vKerze);
    if (echo) glow = m * (0.6 + 1.4 * uNight) * (0.25 + 0.75 * step(0.45, fract(uTime * 0.7 + h2)));
  } else if (mode == 2 || mode == 3) {                     // emissive, own colour or the accent
    vec3 col = mode == 3 ? mix(accent, vec3(1.0), vColor.r) : vColor.rgb;
    float k = anim == 4 ? step(vUv.y, vS1.a * 1.02 + 0.02) : al_anim(anim, vWorld, vUv, seed);
    if (anim == 6) col = al_hue(uTime * 0.07 + vWorld.y * 0.25 + seed);
    albedo = col * 0.12;
    glowCol = col;
    glow = param / 32.0 * k * power * (0.55 + 0.45 * uNight);
  } else if (mode == 4) {                                  // glass with an inner glow
    float fres = pow(1.0 - abs(dot(n, normalize(uCamPos - vWorld))), 2.0);
    albedo = vec3(0.03, 0.05, 0.07) + uSkyColor * 0.22 * fres;
    glowCol = vColor.rgb;
    glow = param / 32.0 * (0.2 + 0.8 * uNight) * power * (0.8 + 0.2 * al_hash(floor(vWorld.xz * 2.0) + floor(vWorld.y * 2.0)));
  } else if (mode == 5) {                                  // leaves
    albedo *= 0.8 + 0.4 * al_hash(floor(vWorld.xz * 4.0) + floor(vWorld.y * 4.0) * 3.0);
  } else if (mode == 6) {                                  // roofs: green under »Grüne Stadt«
    float moss = step(0.35, al_hash(floor(vWorld.xz * 1.5) + vObj.x));
    albedo = mix(albedo, vec3(0.1, 0.2, 0.09), uLook.w * moss * step(0.5, n.y) * 0.8);
  } else if (mode == 7) {                                  // water
    glowCol = vColor.rgb;
    glow = (0.25 + 0.15 * sin(uTime * 1.7 + vWorld.x * 3.0 + vWorld.z * 2.0)) * power;
    albedo = vColor.rgb * 0.25;
  }

  vec3 c = al_shade(albedo, n, vWorld, lf);
  c += al_emissive(glowCol, glow, lf);
  if ((flags & 8) != 0 && clip < 0.995) c += vec3(0.2, 0.85, 0.95) * smoothstep(0.22, 0.0, clipY - vWorld.y) * 1.6;
  c = al_daemmer(c, vWorld, lf);
  if ((flags & 1) != 0) c += vec3(0.16, 0.6, 0.66) * (0.35 + 0.25 * sin(uTime * 5.0)) * (0.4 + 0.6 * (1.0 - abs(n.y)));
  outColor = vec4(al_output(c, gl_FragCoord.xy), 1.0);
}`;

export const GLOW_VERT = GLSL_COMMON_VERT + KERZE + /* glsl */ `
in vec3 position;      // unit quad corner in xy
in vec4 aPos;          // world x, y, z, size
in vec4 aCol;          // display rgb, flags (1 lamp)
uniform float uLampScale;
out vec2 vQ;
out vec3 vCol;
void main() {
  vec3 centre = aPos.xyz;
  float kerze = aCol.a > 0.5 ? al_kerze(centre.xz) : 0.0;
  if (aCol.a > 0.5) centre.y *= uLampScale * (1.0 - 0.4 * kerze);
  vec4 lf = al_lightField(centre.xz);
  float awake = smoothstep(0.05, 0.3, lf.r) * lf.g;
  float warm = aCol.a > 0.5 ? mix(1.0, 0.8, max(step(uLampScale, 0.9), kerze)) : 1.0;
  vCol = pow(aCol.rgb, vec3(2.2)) * vec3(1.0, warm, warm * warm) * awake * (0.05 + 0.27 * uNight) * (1.0 - 0.75 * uDim) * uEmissiveBoost;
  vQ = position.xy;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float s = aPos.w * (0.75 + 0.25 * uNight);
  vec3 p = centre + (right * position.x + up * position.y) * s;
  gl_Position = awake > 0.003 ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;

export const GLOW_FRAG = GLSL_COMMON_FRAG + /* glsl */ `
in vec2 vQ;
in vec3 vCol;
out vec4 outColor;
void main() {
  float d = length(vQ) * 2.0;
  float a = max(0.0, 1.0 - d);
  outColor = vec4(vCol * a * a * uExposure, 1.0);
}`;

export const HOLO_VERT = GLSL_COMMON_VERT + SPIN + /* glsl */ `
in vec3 position;
in vec4 normal;
in vec2 uv;
in vec4 color;
in vec4 mat;
out vec3 vNormal;
out vec4 vColor;
out vec3 vLocal;
out vec2 vUv;
flat out vec4 vMat;
void main() {
  vec3 p = position;
  vec3 n = normal.xyz;
  if ((int(mat.y + 0.5) & 1) != 0) { p.xz += al_spin(uv / 256.0, mat.z); n.xz = al_spin(n.xz, mat.z); }
  vNormal = mat3(modelMatrix) * n;
  vColor = color;
  vMat = mat;
  vLocal = p;
  vUv = uv / 256.0;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0);
}`;

export const HOLO_FRAG = GLSL_COMMON_FRAG + /* glsl */ `
in vec3 vNormal;
in vec4 vColor;
in vec3 vLocal;
in vec2 vUv;
flat in vec4 vMat;
uniform int uKind;
uniform vec3 uTint;
uniform vec3 uThumbAccent;
out vec4 outColor;
void main() {
  vec3 n = normalize(vNormal);
  int mode = int(vMat.x + 0.5);
  if (uKind == 2) { outColor = vec4(pow(vColor.rgb, vec3(1.0 / 2.2)), 0.34 + 0.1 * sin(uTime * 4.0)); return; }
  if (uKind == 0) {
    float l = 0.45 + 0.55 * max(dot(n, normalize(vec3(0.4, 0.8, 0.45))), 0.0);
    float scan = 0.82 + 0.18 * step(0.5, fract(vLocal.y * 5.0 - uTime * 0.8));
    float em = mode == 2 || mode == 3 ? 1.6 : 1.0;
    outColor = vec4(uTint * l * scan * em, 0.62);
    return;
  }
  // thumbnail: a dusk portrait, lit from the upper left, lights on
  float sun = max(dot(n, normalize(vec3(-0.45, 0.75, 0.5))), 0.0);
  vec3 albedo = vColor.rgb;
  vec3 e = vec3(0.0);
  if (mode == 1) {
    vec2 c = abs(fract(vUv) - 0.5);
    float m = step(c.x, 0.3) * step(c.y, 0.3);
    float lit = step(al_hash(floor(vUv) + 3.0), 0.45);
    albedo = mix(albedo, vec3(0.02, 0.03, 0.05), m);
    e = vec3(1.0, 0.62, 0.26) * m * lit * 1.5;
  } else if (mode == 2) { e = vColor.rgb * vColor.a * 255.0 / 32.0; albedo *= 0.12; }
  else if (mode == 3) { vec3 a = mix(uThumbAccent, vec3(1.0), vColor.r); e = a * vColor.a * 255.0 / 32.0; albedo = a * 0.12; }
  else if (mode == 4) { albedo = vec3(0.05, 0.08, 0.11); e = vColor.rgb * vColor.a * 255.0 / 32.0 * 0.8; }
  else if (mode == 7) { e = vColor.rgb * 0.4; albedo = vColor.rgb * 0.25; }
  vec3 c = albedo * (vec3(0.42, 0.5, 0.7) * (0.55 + 0.45 * n.y) + vec3(1.25, 1.05, 0.85) * sun) * 1.05 + e;
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  outColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}`;
