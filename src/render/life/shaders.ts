// The three programs of the life layer (ARCHITECTURE 14.2: at most 16 programs in the whole game).
//   AGENT   instanced low-poly bodies with lamp glows (citizens, drones, trains, convoy and boats, set-piece props)
//   SPRITE  instanced quads with procedural shapes (particles, pickups, Schemen, rings, Quellen, fireflies, ending lights)
//   BEAM    instanced open cones (beacon beams, the Leuchtfeuer sweep, Altfeuer, Zehrlampen, light wells)
// AGENT and SPRITE blend premultiplied: alpha 1 replaces (bodies), alpha 0 adds (glows), in between tints (fog, Schemen).
import { GLSL_COMMON_FRAG, GLSL_COMMON_VERT } from '../shared';

const ROT = /* glsl */ `
vec2 al_yaw(vec2 p, float h) {
  float c = cos(h), s = sin(h);
  return vec2(p.x * c + p.y * s, -p.x * s + p.y * c);
}`;

export const AGENT_VERT = GLSL_COMMON_VERT + ROT + /* glsl */ `
in vec3 position;
in vec3 normal;
in vec4 aPart;
in vec4 iA;      // x, y, z, heading
in vec4 iB;      // scale, shape, lamp, seed
in vec4 iC;      // lamp rgb, flags (1 light figure, 2 pennant, 4 walking, 8 lantern held up, 16 rocking)
in vec4 iD;      // body rgb, animation phase
uniform float uPxK;            // drawing-buffer pixels per world unit at distance 1
out vec3 vWorld;
out vec3 vNormal;
out vec2 vQ;
out vec3 vCol;
flat out vec4 vInfo;           // part, flags, seed, lamp
void main() {
  float part = aPart.x;
  int flags = int(iC.a + 0.5);
  if ((aPart.y >= 0.0 && abs(aPart.y - iB.y) > 0.5) || (part > 5.5 && part < 6.5 && (flags & 2) == 0)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float sc = iB.x;
  float ph = iD.a;
  vec3 lp = position;
  // per-part animation
  int g = int(aPart.z + 0.5);
  if (part < 1.5 || part > 2.5) {
    if (g == 1) lp.z += sin(ph) * 0.05 * aPart.w;                                   // legs
    else if (g == 2) lp.x += sin(ph * 0.6 + lp.z * 6.0) * 0.05 * (-lp.z - 0.15);   // tail
    else if (g == 4) lp *= vec3(1.0, 0.8 + 0.3 * sin(uTime * 13.0 + iB.w * 40.0), 1.0) ;
    else if (g == 5) lp.x += sin(uTime * 5.0 + lp.z * 7.0 + iB.w * 9.0) * 0.07 * aPart.w;   // flags and pennants
  }
  bool lampPart = part > 0.5 && part < 2.5;
  if ((flags & 8) != 0 && lampPart) lp.y += 0.2;                                    // lantern held up
  if ((flags & 4) != 0) lp.y += abs(sin(ph)) * 0.025;                               // walking bob
  if ((flags & 16) != 0) { float r = sin(uTime * 1.3 + iB.w * 20.0) * 0.06; lp.y += lp.x * r; }   // rocking boats
  vec3 base = iA.xyz;
  float dist = max(0.5, length(base - uCamPos));
  float pxUnit = uPxK / dist;
  vInfo = vec4(part, float(flags), iB.w, iB.z);
  if (part > 1.5 && part < 2.5) {
    vec2 gxz = al_yaw(lp.xz * sc, iA.w);
    vec3 c = vec3(base.x + gxz.x, base.y + lp.y * sc, base.z + gxz.y);
    float r = max(normal.x * sc, normal.y / pxUnit);
    float bodyPx = 0.5 * sc * pxUnit;
    // small on screen: the glow carries the agent, so streets twinkle at any zoom
    float far = 1.0 + 1.6 * (1.0 - smoothstep(2.0, 9.0, bodyPx));
    float glow = iB.z * (0.1 + 0.9 * uNight) * (1.0 - 0.6 * uDim) * far;
    if ((flags & 1) != 0) glow = max(glow, 0.6 * iB.z);
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vQ = aPart.zw;
    vCol = iC.rgb * glow;
    vWorld = c;
    vNormal = vec3(0.0, 1.0, 0.0);
    gl_Position = glow > 0.004 ? projectionMatrix * viewMatrix * vec4(c + (right * aPart.z + up * aPart.w) * r, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  if (0.5 * sc * pxUnit < 1.2) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }  // sub-pixel bodies vanish into their glow
  vec2 xz = al_yaw(lp.xz * sc, iA.w);
  vec3 w = vec3(base.x + xz.x, base.y + lp.y * sc, base.z + xz.y);
  vWorld = w;
  vNormal = vec3(al_yaw(normal.xz, iA.w), normal.y).xzy;
  vQ = vec2(0.0);
  vCol = part > 0.5 && part < 1.5 ? iC.rgb * iB.z : part > 2.5 && part < 3.5 ? uAccent : part > 5.5 && part < 6.5 ? uAccent : iD.rgb;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

export const AGENT_FRAG = GLSL_COMMON_FRAG + /* glsl */ `
in vec3 vWorld;
in vec3 vNormal;
in vec2 vQ;
in vec3 vCol;
flat in vec4 vInfo;
out vec4 outColor;
void main() {
  float part = vInfo.x;
  int flags = int(vInfo.y + 0.5);
  if (part > 1.5 && part < 2.5) {
    float d = length(vQ);
    if (d > 1.0) discard;
    float a = 1.0 - d;
    float core = exp(-d * d * 18.0);
    outColor = vec4((vCol * (a * a * 0.38) + vCol * core * 0.85) * uExposure, 0.0);
    return;
  }
  vec4 lf = al_lightField(vWorld.xz);
  if ((flags & 1) != 0) {                                    // an Echo walking as light
    float rim = 1.0 - abs(normalize(vNormal).y);
    outColor = vec4(vec3(0.55, 0.85, 1.0) * (0.55 + 0.6 * rim) * (0.4 + 0.6 * uNight), 0.0);
    return;
  }
  if (part > 0.5 && part < 1.5) {                            // lamp: emissive, wakes up at dusk
    vec3 e = vCol * (0.35 + 1.4 * uNight) * (1.0 - 0.6 * uDim) + vCol * 0.15;
    outColor = vec4(al_output(e * 1.6, gl_FragCoord.xy), 1.0);
    return;
  }
  vec3 albedo = vCol;
  if (part > 3.5 && part < 4.5) albedo = vec3(0.55, 0.42, 0.34);
  else if (part > 4.5 && part < 5.5) albedo = vec3(0.05, 0.055, 0.065);
  else if (part > 2.5 && part < 3.5 || part > 5.5 && part < 6.5) albedo = vCol * 0.5;
  else if (part > 6.5) albedo = vec3(0.62, 0.26, 0.08);
  vec3 n = normalize(vNormal);
  vec3 c = al_shade(albedo, n, vWorld, lf);
  // a lantern lights its bearer a little at night
  c += albedo * vec3(1.0, 0.62, 0.3) * 0.35 * uNight * vInfo.w * (1.0 - 0.6 * uDim);
  c = al_daemmer(c, vWorld, lf);
  outColor = vec4(al_output(c, gl_FragCoord.xy), 1.0);
}`;

/** Sprite kinds (iC.x). Flat kinds lie on the ground; Schemen are upright and turn only about the vertical. */
export const SK = {
  dot: 0, spark: 1, ring: 2, vortex: 3, progress: 4, saumlicht: 5, flocke: 6, bitte: 7, treibgut: 8, cache: 9, echo: 10,
  schemen: 11, firefly: 12, fog: 13, streak: 14, window: 15, bow: 16, well: 17, mote: 18,
} as const;

export const SPRITE_VERT = GLSL_COMMON_VERT + /* glsl */ `
in vec3 position;
in vec4 iA;      // x, y, z, size
in vec4 iB;      // rgb, alpha (0 = additive, 1 = over)
in vec4 iC;      // kind, phase, param, minimum size in pixels
uniform float uPxK;
out vec2 vQ;
out vec4 vCol;
flat out vec4 vK;
void main() {
  int kind = int(iC.x + 0.5);
  vec3 c = iA.xyz;
  float dist = max(0.5, length(c - uCamPos));
  float size = max(iA.w, iC.w * dist / uPxK);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec2 q = position.xy;
  if (kind == 2 || kind == 3 || kind == 4 || kind == 16 || kind == 17) {
    right = vec3(1.0, 0.0, 0.0); up = vec3(0.0, 0.0, 1.0);
  } else if (kind == 11) {
    vec3 toCam = uCamPos - c;
    right = normalize(vec3(toCam.z, 0.0, -toCam.x));
    up = vec3(0.0, 1.0, 0.0);
    c.y += size * 1.1;
    q.y *= 1.1;
    q.x += position.y * 0.18 * iC.z * (position.y + 1.0) * 0.5;   // a slight lean toward the lit windows
  } else if (kind == 14) {
    vec3 dir = normalize(vec3(0.35, -1.0, 0.12));
    vec3 side = normalize(cross(dir, c - uCamPos));
    right = side * 0.06; up = dir * 1.0;
  } else if (kind == 5 || kind == 6 || kind == 7 || kind == 8 || kind == 9 || kind == 10) {
    c.y += 0.08 * sin(uTime * 1.7 + iC.y * 6.0);                // pickups bob
  }
  vQ = position.xy;
  vCol = iB;
  vK = iC;
  gl_Position = projectionMatrix * viewMatrix * vec4(c + (right * q.x + up * q.y) * size, 1.0);
}`;

export const SPRITE_FRAG = GLSL_COMMON_FRAG + /* glsl */ `
in vec2 vQ;
in vec4 vCol;
flat in vec4 vK;
out vec4 outColor;
float box2(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
void main() {
  int kind = int(vK.x + 0.5);
  float ph = vK.y;
  vec2 q = vQ;
  float d = length(q);
  vec3 col = vCol.rgb;
  float add = 0.0;     // additive light
  float over = 0.0;    // coverage (darkens / tints what is behind)
  vec3 overCol = col;
  if (kind == 0 || kind == 18) {                       // soft dot, rising mote
    add = pow(max(0.0, 1.0 - d), 2.2);
  } else if (kind == 1) {                              // spark: hot core
    add = exp(-d * d * 10.0) * 1.4 + max(0.0, 1.0 - d) * 0.2;
  } else if (kind == 2) {                              // expanding ring (param = thickness share)
    float th = max(0.02, vK.z);
    float r = abs(d - (1.0 - th));
    add = smoothstep(th, 0.0, r) * (0.6 + 0.4 * smoothstep(1.0, 0.7, d));
  } else if (kind == 16) {                             // the fog bows: a soft violet ring that sinks inward
    float th = 0.2;
    float r = abs(d - 0.8);
    float wave = 0.5 + 0.5 * sin(atan(q.y, q.x) * 9.0 + ph * 6.0);
    over = smoothstep(th, 0.0, r) * 0.45 * (0.6 + 0.4 * wave) * vCol.a;
    overCol = col * 0.5;
    add = smoothstep(th * 0.5, 0.0, r) * 0.25;
  } else if (kind == 3) {                              // Daemmerquelle: a dark, slowly turning vortex
    float a = atan(q.y, q.x);
    float swirl = 0.5 + 0.5 * sin(a * 3.0 + d * 9.0 - uTime * 1.3 + ph * 6.0);
    over = smoothstep(1.0, 0.2, d) * (0.55 + 0.35 * swirl);
    overCol = mix(vec3(0.01, 0.0, 0.03), col * 0.6, smoothstep(0.0, 0.9, d) * swirl);
    add = smoothstep(0.08, 0.0, abs(d - 0.75 - 0.05 * swirl)) * 0.25;
  } else if (kind == 17) {                             // sealed Quelle: a light well
    float a = atan(q.y, q.x);
    add = smoothstep(1.0, 0.0, d) * 0.5 + smoothstep(0.08, 0.0, abs(d - 0.62)) * (0.6 + 0.4 * sin(a * 6.0 + uTime * 2.0));
  } else if (kind == 4) {                              // progress ring (param = 0..1)
    float a = fract(atan(q.x, q.y) / 6.2831853 + 1.0);
    float ring = smoothstep(0.09, 0.0, abs(d - 0.86));
    float done = step(a, vK.z);
    add = ring * (0.18 + 0.9 * done);
  } else if (kind == 5) {                              // Saumlicht: a warm orb with soft rays
    float rays = pow(abs(sin(atan(q.y, q.x) * 3.0 + uTime * 0.7)), 18.0) * smoothstep(1.0, 0.2, d) * 0.4;
    add = exp(-d * d * 14.0) * 1.6 + pow(max(0.0, 1.0 - d), 3.0) * 0.6 + rays;
  } else if (kind == 6) {                              // Lichtflocke: a six-pointed flake
    float a = atan(q.y, q.x);
    float star = smoothstep(0.16, 0.0, abs(sin(a * 3.0)) * d) * smoothstep(1.0, 0.4, d);
    add = star * 1.1 + exp(-d * d * 22.0) * 1.2;
  } else if (kind == 7) {                              // Fensterbitte: one lit window with a frame
    float frame = box2(q, vec2(0.46, 0.62));
    float glass = box2(q, vec2(0.36, 0.52));
    over = step(frame, 0.0) * 0.9;
    overCol = vec3(0.07, 0.06, 0.06);
    float bars = min(1.0, step(abs(q.x), 0.03) + step(abs(q.y), 0.03));
    col = col * (step(glass, 0.0) * (1.0 - 0.6 * bars) * 1.4 + exp(-max(frame, 0.0) * 9.0) * 0.35);
    add = 1.0;
  } else if (kind == 8) {                              // Treibgut: a drifting crate outline
    vec2 r = vec2(q.x * 0.707 - q.y * 0.707, q.x * 0.707 + q.y * 0.707);
    float b = box2(r, vec2(0.42));
    over = step(b, 0.0) * 0.8;
    overCol = vec3(0.12, 0.1, 0.08);
    add = smoothstep(0.08, 0.0, abs(b)) * 1.0 + exp(-d * d * 3.0) * 0.15;
  } else if (kind == 9) {                              // cache: a chest glyph with a cyan seam
    float b = box2(q - vec2(0.0, -0.05), vec2(0.5, 0.34));
    over = step(b, 0.0) * 0.85;
    overCol = vec3(0.09, 0.08, 0.1);
    add = smoothstep(0.06, 0.0, abs(b)) * 0.9 + step(b, 0.0) * smoothstep(0.05, 0.0, abs(q.y - 0.02)) * 1.2;
  } else if (kind == 10) {                             // Echo: a cyan diamond that blinks
    float b = abs(q.x) + abs(q.y);
    float blink = 0.35 + 0.65 * step(0.45, fract(uTime * 0.9 + ph));
    add = (smoothstep(0.1, 0.0, abs(b - 0.55)) * 1.2 + exp(-d * d * 12.0) * 1.3) * blink + exp(-d * d * 2.0) * 0.15;
  } else if (kind == 11) {                             // Schemen: a pale figure, head and narrowing robe
    vec2 p = q;
    float head = length(p - vec2(0.0, 0.62)) - 0.16;
    float w = mix(0.36, 0.14, smoothstep(-1.0, 0.45, p.y));
    float body = max(abs(p.x) - w, max(p.y - 0.46, -p.y - 1.0));
    float s = min(head, body);
    float edge = smoothstep(0.08, -0.04, s);
    float flick = 0.75 + 0.25 * sin(uTime * 2.3 + ph * 12.0) * sin(uTime * 0.7 + ph * 5.0);
    float fadeFoot = smoothstep(-1.0, -0.4, p.y);
    over = edge * 0.42 * flick * fadeFoot * vCol.a;
    overCol = col * 0.55;
    add = edge * 0.12 * flick * fadeFoot;
    col = col * vCol.a;
  } else if (kind == 12) {                             // firefly
    float blink = smoothstep(0.55, 1.0, sin(uTime * 2.1 + ph * 40.0));
    add = exp(-d * d * 9.0) * blink * 1.3;
  } else if (kind == 13) {                             // Daemmerflut: a rolling fog puff
    float n = 0.5 + 0.5 * sin(q.x * 3.0 + ph * 7.0 + uTime * 0.6) * sin(q.y * 2.6 - ph * 5.0);
    over = smoothstep(1.0, 0.1, d) * (0.32 + 0.2 * n) * vCol.a;
    overCol = col;
  } else if (kind == 14) {                             // storm streak
    add = smoothstep(1.0, 0.0, abs(q.x)) * smoothstep(1.0, 0.3, abs(q.y)) * 0.55;
  } else if (kind == 15) {                             // a single lit window (ending set pieces)
    float b = box2(q, vec2(0.34, 0.46));
    add = step(b, 0.0) * 1.1 + exp(-max(b, 0.0) * 7.0) * 0.35;
  }
  vec3 light = col * add * uExposure;
  outColor = vec4(overCol * over + light, over);
}`;

export const BEAM_VERT = GLSL_COMMON_VERT + ROT + /* glsl */ `
in vec3 position;
in vec4 iA;      // base x, y, z, length
in vec4 iB;      // yaw, tilt from vertical, r0, r1
in vec4 iC;      // rgb, intensity
out float vV;
out float vEdge;
out vec3 vCol;
out vec3 vWorld;
void main() {
  float v = position.y;
  float r = mix(iB.z, iB.w, v);
  vec3 p = vec3(position.x * r, v * iA.w, position.z * r);
  vec3 n = vec3(position.x, 0.0, position.z);
  float ct = cos(iB.y), st = sin(iB.y);
  p = vec3(p.x, p.y * ct - p.z * st, p.y * st + p.z * ct);
  n = vec3(n.x, n.y * ct - n.z * st, n.y * st + n.z * ct);
  vec2 xz = al_yaw(p.xz, iB.x);
  vec2 nxz = al_yaw(n.xz, iB.x);
  vec3 w = iA.xyz + vec3(xz.x, p.y, xz.y);
  vec3 wn = normalize(vec3(nxz.x, n.y, nxz.y));
  vec3 view = normalize(uCamPos - w);
  vEdge = abs(dot(wn, view));
  vV = v;
  vCol = iC.rgb * iC.a;
  vWorld = w;
  gl_Position = iC.a > 0.002 ? projectionMatrix * viewMatrix * vec4(w, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;

export const BEAM_FRAG = GLSL_COMMON_FRAG + /* glsl */ `
in float vV;
in float vEdge;
in vec3 vCol;
in vec3 vWorld;
out vec4 outColor;
void main() {
  float along = pow(1.0 - vV, 1.6) * smoothstep(0.0, 0.04, vV);
  float soft = pow(vEdge, 1.8);
  float motes = 0.85 + 0.15 * sin(vWorld.y * 1.7 - uTime * 2.2 + vWorld.x * 0.9);
  float a = along * soft * motes * 0.5;
  outColor = vec4(vCol * a * uExposure, 0.0);
}`;
