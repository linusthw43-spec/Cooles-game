// Shader strings of the world layer (ARCHITECTURE 14.3): sky, ground, water, Daemmer sheets, overlay batch, post.
// All of them are RawShaderMaterial sources (GLSL3) built on the shared chunk. Six programs in total.
import { GLSL_COMMON_FRAG, GLSL_COMMON_VERT } from '../shared';

// ------------------------------------------------------------------------------------------------ sky
export const SKY_VERT = /* glsl */ `precision highp float;
in vec3 position;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamFwd;
uniform vec2 uTanHalf;
out vec3 vDir;
void main() {
  vDir = uCamFwd + uCamRight * position.x * uTanHalf.x + uCamUp * position.y * uTanHalf.y;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}`;

export const SKY_FRAG = GLSL_COMMON_FRAG + /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec4 uSkyFx;        // x stars 0..1+, y ceiling 0..1, z Kranz strength, w lamp blink 0..1
uniform sampler2D uNoise;
in vec3 vDir;
out vec4 outColor;
void main() {
  vec3 d = normalize(vDir);
  float up = d.y;
  float t = clamp(up, 0.0, 1.0);
  vec3 col = mix(uHorizon, uZenith, 1.0 - pow(1.0 - t, 2.6));
  // stars: jittered points on a stretched dome grid
  if (uSkyFx.x > 0.003 && up > 0.0) {
    vec2 sp = d.xz / (0.4 + up) * 70.0;
    vec2 id = floor(sp);
    vec2 f = fract(sp) - 0.5;
    float h = al_hash(id);
    vec2 off = (vec2(al_hash(id + 17.0), al_hash(id + 43.0)) - 0.5) * 0.7;
    float size = 0.05 + 0.09 * al_hash(id + 5.0);
    float star = step(0.9, h) * (1.0 - smoothstep(size * 0.35, size, length(f - off)));
    float tw = 0.72 + 0.28 * sin(uTime * (1.0 + h * 5.0) + h * 50.0);
    vec3 sc = mix(vec3(0.78, 0.87, 1.0), vec3(1.0, 0.9, 0.74), al_hash(id + 9.0));
    col += sc * star * tw * uSkyFx.x * smoothstep(0.03, 0.3, up) * (0.4 + 2.2 * al_hash(id + 3.0));
  }
  // the directional light as a disc with a halo (moon at night, a veiled sun by day)
  float md = max(dot(d, uSunDir), 0.0);
  float disc = smoothstep(0.99950, 0.99972, md);
  float halo = pow(md, 600.0) * 0.5 + pow(md, 40.0) * 0.12;
  vec3 discColor = mix(vec3(1.0, 0.93, 0.8), vec3(0.72, 0.8, 1.0), uNight);
  float veilK = uSkyFx.y * uDaemmer;
  float open = 1.0 - 0.75 * veilK;
  col += discColor * (disc * 1.6 * open + halo * (0.35 + 0.65 * open)) * mix(1.4, 0.55, uNight);
  // the Daemmer ceiling: slow violet billows, thicker towards the horizon, back-lit where the moon or the sun stands
  float v = 0.0;
  if (veilK > 0.003) {
    vec2 cp = d.xz / (0.25 + max(up, 0.0));
    float n = texture(uNoise, cp * 0.19 + vec2(uTime * 0.0016, -uTime * 0.0011)).b;
    float n2 = texture(uNoise, cp * 0.52 - vec2(uTime * 0.0027, uTime * 0.0006)).g;
    float cloud = smoothstep(0.25, 0.85, n * 0.7 + n2 * 0.45);
    float band = mix(0.95, 0.5, smoothstep(0.0, 0.7, up));
    v = clamp(band * (0.5 + 0.5 * cloud), 0.0, 1.0) * veilK;
    vec3 veilCol = uFogColor * (0.5 + 1.1 * cloud);
    vec3 glow = mix(uSunColor * 0.4, vec3(0.2, 0.25, 0.44), uNight);
    veilCol += glow * (pow(md, 5.0) * 0.9 + pow(md, 60.0) * 1.2) * (1.15 - cloud);
    col = mix(col, veilCol, v);
  }
  // the Kranz: a faint dashed ring across the sky, glimpsed through the veil
  vec3 kn = normalize(vec3(0.22, 0.52, -0.83));
  float kd = abs(dot(d, kn));
  vec3 ka = normalize(cross(kn, vec3(0.0, 1.0, 0.0)));
  float along = atan(dot(d, ka), dot(d, cross(kn, ka)));
  float dash = smoothstep(0.36, 0.42, abs(fract(along * 11.0) - 0.5) * 2.0);
  float ring = (1.0 - smoothstep(0.0010, 0.0040, kd)) * dash + (1.0 - smoothstep(0.0, 0.03, kd)) * 0.06;
  col += vec3(0.71, 0.96, 0.97) * ring * uSkyFx.z * (1.0 - 0.55 * v) * smoothstep(0.015, 0.12, up);
  // a luminous band where the fog sea meets the sky
  col += uHorizon * 0.55 * exp(-max(up, 0.0) * 11.0);
  // below the horizon the sky meets the haze of the ground
  col = mix(uFogColor, col, smoothstep(-0.03, 0.06, up));
  // 03:12: a lamp blinks in the east, low over the fog
  vec3 lampDir = normalize(vec3(1.0, 0.085, 0.16));
  float ld = max(dot(d, lampDir), 0.0);
  col += vec3(1.0, 0.86, 0.62) * (pow(ld, 60000.0) * 4.0 + pow(ld, 2500.0) * 0.35) * uSkyFx.w;
  outColor = vec4(al_output(col, gl_FragCoord.xy), 1.0);
}`;

// ------------------------------------------------------------------------------------------------ ground
export const GROUND_VERT = GLSL_COMMON_VERT + /* glsl */ `
in vec3 position;
out vec3 vWorld;
void main() {
  vWorld = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;

export const GROUND_FRAG = GLSL_COMMON_FRAG + /* glsl */ `
precision highp sampler2DArray;
uniform sampler2D uAuxTex;
uniform sampler2D uSoftTex;
uniform sampler2DArray uDetail;
uniform vec3 uTerrainColor[6];
uniform vec3 uDistrictTint[8];
uniform float uDistrictElev[8];
uniform vec4 uRingA;       // x, z, radius, style (0 off, 1 connected, 2 not connected)
uniform vec4 uRingB;
uniform vec4 uSelRect;     // x, z, w, h
uniform float uSel;        // 0 off, else seconds since selection
uniform vec4 uFootRect;
uniform vec3 uFoot;        // on, valid, bit mask of failing cells (5 x 5)
uniform vec2 uGrid;        // strength, reticle on
uniform int uOverlay;      // 0 none, 1 licht, 2 energie, 3 zuversicht, 4 druck
uniform int uShadowTaps;
uniform vec4 uSpark;       // x, z, intensity, radius
uniform vec4 uWave;        // x, z, radius, strength
in vec3 vWorld;
out vec4 outColor;

const vec3 CYAN = vec3(0.058, 0.74, 0.81);
const vec3 DANGER = vec3(1.0, 0.09, 0.14);

float hatch(vec2 p, float scale) { return step(0.5, fract((p.x + p.y) * scale)); }

void main() {
  vec2 xz = vWorld.xz;
  vec2 cid = floor(xz);
  vec2 cuv = xz - cid;
  bool inMap = xz.x >= 0.0 && xz.y >= 0.0 && xz.x < 128.0 && xz.y < 128.0;
  vec2 cellUv = (cid + 0.5) * uInvMap;
  vec4 cell = vec4(0.0);
  vec4 aux = vec4(0.0);
  vec4 soft = vec4(0.0);
  vec4 lf = vec4(0.0);
  if (inMap) {
    cell = texture(uCellTex, cellUv);
    aux = texture(uAuxTex, cellUv);
    soft = texture(uSoftTex, xz * uInvMap);
    lf = al_lightField(xz);
  }
  int pk = int(cell.r * 255.0 + 0.5);
  int terrain = pk & 7;
  int district = (pk >> 3) & 7;
  int flags = int(cell.a * 255.0 + 0.5);
  int rv = inMap ? int(aux.b * 255.0 + 0.5) : int(al_hash(cid) * 255.0);
  float px = max(fwidth(xz.x), fwidth(xz.y));
  float detailK = 1.0 - smoothstep(0.12, 0.45, px);          // detail fades before it turns into noise

  // ---- albedo
  bool organic = terrain != 1 && terrain != 4;
  vec2 duv = cuv;
  if (organic) {
    if ((rv & 1) != 0) duv.x = 1.0 - duv.x;
    if ((rv & 2) != 0) duv.y = 1.0 - duv.y;
    if ((rv & 4) != 0) duv = duv.yx;
  }
  bool rubble = (flags & 4) != 0;
  int layer = rubble ? 5 : (terrain > 4 ? 0 : terrain);
  vec3 det = textureGrad(uDetail, vec3(duv, float(layer)), dFdx(xz), dFdy(xz)).rgb * 2.0;
  vec3 albedo = uTerrainColor[layer] * mix(vec3(1.0), det, 0.35 + 0.65 * detailK);
  albedo = mix(albedo, vec3(dot(albedo, vec3(0.3, 0.6, 0.1))), 0.4) * (0.93 + 0.14 * float(rv & 15) / 15.0);
  vec3 tint = uDistrictTint[district];
  albedo = mix(albedo, albedo * tint * 2.4, 0.38) * (1.0 + 0.05 * uDistrictElev[district]);
  if (terrain == 2) {
    int m = int(aux.r * 255.0 + 0.5);
    bool sn = (m & 1) != 0, se = (m & 2) != 0, ss = (m & 4) != 0, sw = (m & 8) != 0;
    float aa = px * 1.2;
    float cw = 0.085;
    float curb = 0.0;
    if (!sn) curb = max(curb, 1.0 - smoothstep(cw - aa, cw + aa, cuv.y));
    if (!ss) curb = max(curb, smoothstep(1.0 - cw - aa, 1.0 - cw + aa, cuv.y));
    if (!sw) curb = max(curb, 1.0 - smoothstep(cw - aa, cw + aa, cuv.x));
    if (!se) curb = max(curb, smoothstep(1.0 - cw - aa, 1.0 - cw + aa, cuv.x));
    albedo = mix(albedo, uTerrainColor[1] * 1.5, curb * (0.35 + 0.65 * detailK));
    float dash = 0.0;
    if (se && sw && !sn && !ss) dash = (1.0 - smoothstep(0.022, 0.022 + aa, abs(cuv.y - 0.5))) * step(0.2, cuv.x) * step(cuv.x, 0.8);
    if (sn && ss && !se && !sw) dash = (1.0 - smoothstep(0.022, 0.022 + aa, abs(cuv.x - 0.5))) * step(0.2, cuv.y) * step(cuv.y, 0.8);
    albedo = mix(albedo, vec3(0.36, 0.34, 0.27), dash * 0.6 * detailK);
  }
  if ((flags & 8) != 0) {                                   // quay edge along the water
    int m = int(aux.g * 255.0 + 0.5);
    float aa = px * 1.2;
    float q = 0.0;
    if ((m & 1) != 0) q = max(q, 1.0 - smoothstep(0.14 - aa, 0.14 + aa, cuv.y));
    if ((m & 4) != 0) q = max(q, smoothstep(0.86 - aa, 0.86 + aa, cuv.y));
    if ((m & 8) != 0) q = max(q, 1.0 - smoothstep(0.14 - aa, 0.14 + aa, cuv.x));
    if ((m & 2) != 0) q = max(q, smoothstep(0.86 - aa, 0.86 + aa, cuv.x));
    albedo = mix(albedo, vec3(0.2, 0.2, 0.19), q * 0.8);
  }
  if ((flags & 2) != 0) {                                   // Blassland: bleached for good
    float l = dot(albedo, vec3(0.3, 0.6, 0.1));
    albedo = mix(albedo, vec3(l) * 1.5 + 0.035, 0.85);
  }

  // ---- light: the pool of the network (three plateaus that follow the light levels) plus hot spots at its sources
  float L = soft.b * 3.0;
  float pool = smoothstep(0.1, 1.0, L) * 0.15 + smoothstep(1.0, 2.0, L) * 0.21 + smoothstep(2.0, 3.0, L) * 0.3;
  vec3 warmColor = mix(vec3(1.0, 0.56, 0.24), uAccent, 0.3);
  float dim = 1.0 - 0.55 * uDim;
  float awake = smoothstep(0.05, 0.3, lf.r);
  float hot = soft.g * (1.0 - 0.45 * soft.r);
  vec3 warm = warmColor * pool * mix(0.07, 1.0, uNight) * dim;
  warm += mix(warmColor, vec3(1.0, 0.72, 0.42), 0.5) * (hot * hot * 1.5 + hot * 0.3) * mix(0.05, 1.0, uNight) * awake * (1.0 - 0.75 * uDim);
  // heightfield shadows: an exact walk through the next uShadowTaps cells towards the sun (no holes, no noise)
  float shadow = 1.0;
  if (uShadowTaps > 0 && inMap) {
    float tanEl = uSunDir.y / max(length(uSunDir.xz), 0.05);
    vec2 dir = normalize(uSunDir.xz + vec2(1e-5));
    dir = sign(dir) * max(abs(dir), vec2(1e-4));
    vec2 stp = sign(dir);
    vec2 tDelta = abs(1.0 / dir);
    vec2 tMax = (cid + max(stp, 0.0) - xz) / dir;
    vec2 cp = cid;
    float reach = float(uShadowTaps) * 1.05 + 0.5;
    float occ = 0.0;
    for (int i = 0; i < 8; i++) {
      if (i >= uShadowTaps) break;
      float sIn;
      if (tMax.x < tMax.y) { sIn = tMax.x; tMax.x += tDelta.x; cp.x += stp.x; }
      else { sIn = tMax.y; tMax.y += tDelta.y; cp.y += stp.y; }
      float top = texture(uCellTex, (cp + 0.5) * uInvMap).g * 16.0;
      float need = sIn * tanEl;
      occ = max(occ, smoothstep(need, need + 0.5, top) * clamp(1.0 - sIn / reach, 0.0, 1.0));
    }
    shadow = 1.0 - 0.88 * occ;
  }
  float ao = 1.0 - 0.6 * soft.r;
  vec3 light = (uSkyColor + uSunColor * max(uSunDir.y, 0.0) * shadow + warm) * ao;
  // lamp light falls on stone, not on paint: the warm term sees a greyer albedo so that the pool stays amber
  vec3 stone = mix(albedo, vec3(dot(albedo, vec3(0.3, 0.6, 0.1))) * vec3(1.08, 1.0, 0.9), 0.7);
  vec3 c = albedo * (light - warm * ao) + stone * warm * ao;

  // ---- overlay modes tint the lit map (never colour alone: each class has its own pattern)
  vec3 ov = vec3(0.0);
  float ovK = 0.0;
  if (uOverlay != 0 && inMap) {
    vec4 softN = texelFetch(uSoftTex, ivec2(cid), 0);
    if (uOverlay == 1) {
      float lv = lf.r * 3.0;
      vec3 band = lv < 0.5 ? vec3(0.07, 0.06, 0.14) : lv < 1.5 ? vec3(0.02, 0.2, 0.23) : lv < 2.5 ? vec3(0.9, 0.46, 0.1) : vec3(1.0, 0.72, 0.3);
      float fw = max(fwidth(lv), 1e-4);
      float line = 0.0;
      line = max(line, 1.0 - smoothstep(0.0, 1.6, abs(lv - 0.5) / fw));
      line = max(line, 1.0 - smoothstep(0.0, 1.6, abs(lv - 1.5) / fw));
      line = max(line, 1.0 - smoothstep(0.0, 1.6, abs(lv - 2.5) / fw));
      float pat = lv >= 2.5 ? step(0.72, fract(cuv.x * 3.0)) * step(0.72, fract(cuv.y * 3.0)) : (lv >= 0.5 && lv < 1.5 ? hatch(xz, 2.0) * 0.5 : 0.0);
      ov = band * (0.55 + 0.45 * pat) + vec3(1.0, 0.9, 0.7) * line * 0.9;
      ovK = 0.72 * lf.g;
      if (terrain == 2) {                                    // the chain: pulses travel outwards along the streets
        float depth = texelFetch(uLightTex, ivec2(cid), 0).b * 32.0;
        if (depth < 30.0) {
          float ph = fract(uTime * 0.55 - depth * 0.31 - (cuv.x + cuv.y) * 0.15);
          float pulse = smoothstep(0.75, 1.0, ph) * smoothstep(0.3, 0.12, max(abs(cuv.x - 0.5), abs(cuv.y - 0.5)));
          ov += vec3(1.0, 0.95, 0.8) * pulse * 1.3;
        }
      }
    } else if (uOverlay == 2) {
      float v = softN.a;
      if (v > 0.02) {
        if (v > 0.85) ov = vec3(0.95, 0.52, 0.12);
        else if (v > 0.55) ov = vec3(0.1, 0.4, 0.45) * (0.6 + 0.4 * hatch(xz, 2.0));
        else if (v > 0.25) ov = vec3(0.16, 0.2, 0.3) * (0.5 + 0.5 * step(0.6, fract(cuv.x * 2.0)) * step(0.6, fract(cuv.y * 2.0)));
        else ov = DANGER * (0.35 + 0.65 * hatch(xz, 3.0) * hatch(vec2(xz.x, -xz.y), 3.0));
        ovK = 0.7 * lf.g;
      } else ovK = 0.35 * lf.g;
    } else if (uOverlay == 3) {
      float v = soft.a;
      if (v > 0.02) {
        float k = clamp((v - 0.5) * 2.0, -1.0, 1.0);
        ov = k >= 0.0 ? mix(vec3(0.16, 0.19, 0.22), vec3(0.18, 0.7, 0.26), k) : mix(vec3(0.16, 0.19, 0.22), DANGER, -k) * (0.6 + 0.4 * hatch(xz, 2.5));
        ovK = 0.68 * lf.g;
      } else ovK = 0.3 * lf.g;
    } else {
      float v = soft.a;
      if (v > 0.02) {
        float creep = step(0.55, fract((cuv.x - cuv.y) * 1.0 + xz.y * 0.5 + uTime * 0.12 * v));
        ov = mix(vec3(0.03, 0.2, 0.22), vec3(0.42, 0.2, 0.75), smoothstep(0.25, 0.85, v)) * (0.65 + 0.35 * creep * smoothstep(0.5, 0.9, v));
        ovK = 0.7 * lf.g;
      } else ovK = 0.3 * lf.g;
    }
  }

  vec4 lfs = vec4(inMap ? soft.b : 0.0, lf.g, lf.b, lf.a);
  c = al_daemmer(c, vWorld, lfs);
  // the Saum: a thin warm line where the pool ends
  float rim = (1.0 - smoothstep(0.0, 0.05, abs(soft.b - 0.13))) * lf.g;
  c += warmColor * rim * 0.05 * mix(0.3, 1.0, uNight) * dim;
  c = mix(c, ov * 0.5, ovK);

  // ---- decals (interface drawn on the ground)
  float aa = px * 1.3;
  if (uGrid.x > 0.0 && inMap) {
    vec2 g = min(cuv, 1.0 - cuv);
    float line = 1.0 - smoothstep(0.0, aa + 0.012, min(g.x, g.y));
    vec2 fc = uFootRect.xy + uFootRect.zw * 0.5;
    float nearFoot = 1.0 - smoothstep(2.5, 9.0, length(xz - fc));
    c += CYAN * line * uGrid.x * (0.035 + mix(0.3, 0.16, uNight) * nearFoot) * lf.g * detailK * (terrain == 3 ? 0.3 : 1.0);
  }
  if (uFoot.x > 0.5) {
    vec2 r = xz - uFootRect.xy;
    vec2 half2 = uFootRect.zw * 0.5;
    vec2 q = abs(r - half2) - half2;
    float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    if (sd < 0.5) {
      vec2 lc = floor(r);
      bool inside = sd < 0.0;
      float bad = 0.0;
      if (inside && lc.x < 5.0 && lc.y < 5.0) bad = float((int(uFoot.z) >> (int(lc.y) * 5 + int(lc.x))) & 1);
      if (inside && uFoot.y < 0.5 && uFootRect.z * uFootRect.w > 25.0) bad = 1.0;
      vec3 fcol = mix(CYAN, DANGER, max(bad, (1.0 - uFoot.y) * step(0.0, sd)));
      float fill = inside ? 0.16 + 0.3 * bad * hatch(xz, 4.0) : 0.0;
      vec2 gl2 = min(fract(r), 1.0 - fract(r));
      float cellLine = inside ? (1.0 - smoothstep(0.0, aa + 0.015, min(gl2.x, gl2.y))) * 0.35 : 0.0;
      float outline = 1.0 - smoothstep(0.03, 0.03 + aa, abs(sd - 0.06));
      vec2 cq = half2 + 0.06 - abs(r - half2);              // distance to the nearest corner along both axes
      float corner = step(max(cq.x, cq.y), 0.42);
      float pulse = 0.75 + 0.25 * sin(uTime * 5.0);
      c = mix(c, fcol, clamp(fill + cellLine + outline * mix(0.45, 1.0, corner) * pulse, 0.0, 0.92));
      if (uGrid.y > 0.5) {                                  // reticle: a fine cross in the middle of the footprint
        vec2 m = abs(r - half2);
        float plus = (1.0 - smoothstep(0.012, 0.012 + aa, min(m.x, m.y))) * step(max(m.x, m.y), 0.26);
        c = mix(c, vec3(1.0), plus * 0.8);
      }
    }
  }
  for (int i = 0; i < 2; i++) {
    vec4 ring = i == 0 ? uRingA : uRingB;
    if (ring.w < 0.5) continue;
    vec2 dv = xz - ring.xy;
    float dist = length(dv);
    float sd = dist - ring.z;
    if (sd > 0.6) continue;
    bool ok = ring.w < 1.5;
    float ang = atan(dv.y, dv.x);
    float dashes = ok ? step(0.18, fract(ang * ring.z * 0.55 + uTime * 0.12)) : step(0.55, fract(ang * ring.z * 0.55));
    float line = (1.0 - smoothstep(0.035, 0.035 + aa, abs(sd))) * dashes;
    float fill = (1.0 - smoothstep(-0.4, 0.0, sd)) * 0.05 + (1.0 - smoothstep(0.0, 0.5, abs(sd))) * 0.1;
    vec3 rc = ok ? mix(vec3(1.0, 0.76, 0.4), uAccent, 0.5) : DANGER;
    c = mix(c, rc, clamp(line * 0.95 + fill, 0.0, 0.95) * lf.g);
  }
  if (uSel > 0.0) {
    vec2 half2 = uSelRect.zw * 0.5;
    vec2 q = abs(xz - uSelRect.xy - half2) - half2;
    float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    if (sd < 2.2 && sd > -0.3) {
      float ringLine = 1.0 - smoothstep(0.03, 0.03 + aa, abs(sd - 0.14));
      float breathe = 0.7 + 0.3 * sin(uTime * 3.4);
      float ripple = fract(uSel * 0.7);
      float wave = (1.0 - smoothstep(0.0, 0.12, abs(sd - 0.14 - ripple * 1.8))) * (1.0 - ripple) * 0.6;
      float pop = exp(-uSel * 6.0);
      vec3 sc = mix(uAccent, vec3(1.0), 0.35);
      c = mix(c, sc, clamp(ringLine * breathe + wave + pop * (1.0 - smoothstep(0.0, 0.6, abs(sd))), 0.0, 0.95));
    }
  }
  if (uSpark.z > 0.0) {
    float d2 = dot(xz - uSpark.xy, xz - uSpark.xy);
    c += mix(uAccent, vec3(1.0, 0.92, 0.8), 0.5) * uSpark.z * exp(-d2 / (uSpark.w * uSpark.w));
  }
  if (uWave.w > 0.0) {
    float wd = abs(length(xz - uWave.xy) - uWave.z);
    c += mix(uAccent, vec3(0.75, 0.7, 1.0), 0.6) * uWave.w * exp(-wd * wd * 0.35);
  }
  outColor = vec4(al_output(c, gl_FragCoord.xy), 1.0);
}`;

// ------------------------------------------------------------------------------------------------ water
export const WATER_VERT = GROUND_VERT;

export const WATER_FRAG = GLSL_COMMON_FRAG + /* glsl */ `
uniform sampler2D uNoise;
uniform sampler2D uAuxTex;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uWaterColor;
in vec3 vWorld;
out vec4 outColor;
void main() {
  vec2 xz = vWorld.xz;
  vec2 cid = floor(clamp(xz, vec2(0.0), vec2(127.999)));
  vec2 cellUv = (cid + 0.5) * uInvMap;
  vec4 cell = texture(uCellTex, cellUv);
  if ((int(cell.r * 255.0 + 0.5) & 7) != 3) discard;
  bool inMap = xz.x >= 0.0 && xz.y >= 0.0 && xz.x < 128.0 && xz.y < 128.0;
  vec3 V = normalize(uCamPos - vWorld);
  vec2 n1 = texture(uNoise, xz * 0.09 + uTime * vec2(0.010, 0.007)).rg - 0.5;
  vec2 n2 = texture(uNoise, xz * 0.27 - uTime * vec2(0.021, 0.013)).gb - 0.5;
  vec2 rip = n1 + n2 * 0.55;
  vec3 N = normalize(vec3(rip.x * 0.42, 1.0, rip.y * 0.42));
  float fres = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
  vec3 R = reflect(-V, N);
  vec3 skyRef = mix(uHorizon, uZenith, clamp(R.y * 1.5, 0.0, 1.0));
  vec3 body = uWaterColor * (uSkyColor * 1.6 + uSunColor * 0.25 * max(uSunDir.y, 0.0));
  vec3 c = mix(body, skyRef, fres);
  c += uSunColor * pow(max(dot(R, uSunDir), 0.0), 140.0) * 1.3;
  // smeared city lights: whatever glows further along the line of sight stretches towards the viewer
  vec2 away = normalize(xz - uCamPos.xz + vec2(1e-4));
  float glow = 0.0;
  for (int i = 0; i < 4; i++) {
    float s = 0.7 + float(i) * 1.6;
    vec2 p = xz + away * s + rip * 2.6;
    float lr = texture(uLightTex, p * uInvMap).r;
    float spill = texture(uCellTex, (floor(p) + 0.5) * uInvMap).b;
    glow += (smoothstep(0.15, 1.0, lr) * 0.45 + spill * 1.1) / (1.0 + float(i) * 0.7);
  }
  c += mix(vec3(1.0, 0.66, 0.34), uAccent, 0.25) * glow * 0.2 * mix(0.12, 1.0, uNight) * (1.0 - 0.75 * uDim);
  vec4 lf = inMap ? al_lightField(xz) : vec4(0.0, 1.0, 0.0, 0.0);
  if (inMap) {                                              // a pale line where water meets the quay
    int m = int(texture(uAuxTex, cellUv).g * 255.0 + 0.5);
    vec2 cuv = xz - cid;
    float e = 0.0;
    if ((m & 1) != 0) e = max(e, 1.0 - smoothstep(0.0, 0.16, cuv.y + rip.x * 0.1));
    if ((m & 4) != 0) e = max(e, smoothstep(0.84, 1.0, cuv.y + rip.x * 0.1));
    if ((m & 8) != 0) e = max(e, 1.0 - smoothstep(0.0, 0.16, cuv.x + rip.y * 0.1));
    if ((m & 2) != 0) e = max(e, smoothstep(0.84, 1.0, cuv.x + rip.y * 0.1));
    c += (uSkyColor + uSunColor * 0.3) * e * 0.22;
  }
  c = al_daemmer(c, vWorld, lf);
  outColor = vec4(al_output(c, gl_FragCoord.xy), 1.0);
}`;

// ------------------------------------------------------------------------------------------------ Daemmer sheets
export const FOG_VERT = GLSL_COMMON_VERT + /* glsl */ `
in vec2 position;
uniform vec4 uSheet;       // x height, y pattern scale, z drift speed, w opacity
out vec3 vWorld;
void main() {
  vWorld = vec3(position.x, uSheet.x, position.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}`;

export const FOG_FRAG = GLSL_COMMON_FRAG + /* glsl */ `
uniform sampler2D uNoise;
uniform sampler2D uSoftTex;
uniform vec4 uSheet;
in vec3 vWorld;
out vec4 outColor;
void main() {
  vec2 xz = vWorld.xz;
  float t = uTime * uSheet.z * (0.7 + 0.6 * uPressure);
  vec4 w1 = texture(uNoise, xz * 0.017 * uSheet.y + vec2(t * 0.011, -t * 0.007));
  vec2 warp = (w1.rg - 0.5) * 4.5;
  vec2 p = xz + warp;
  bool inMap = p.x >= 0.0 && p.y >= 0.0 && p.x < 128.0 && p.y < 128.0;
  vec4 lf = vec4(0.0);
  float pool = 0.0;                                         // blurred light level / 3
  if (inMap) { lf = texture(uLightTex, p * uInvMap); pool = texture(uSoftTex, p * uInvMap).b; }
  float unseen = 1.0 - lf.g;
  float edge = mix(0.2, 0.34, uPressure);                   // under pressure the fog leans into the Zwielicht
  float dens = 1.0 - smoothstep(edge - 0.19, edge, pool);
  vec2 nuv = xz * 0.036 * uSheet.y + vec2(-t * 0.019, t * 0.015) + warp * 0.015;
  float n = texture(uNoise, nuv).b;
  float wisp = smoothstep(0.3, 0.8, n * 0.8 + w1.b * 0.3);
  // what was revealed once stays readable: only wisps drift over it; the unknown is a closed sea
  float cover = max(unseen, dens * mix(0.36, 0.6, uPressure));
  float body = mix(mix(0.1, 1.0, wisp), 0.72 + 0.28 * wisp, unseen);
  float a = cover * body * uSheet.w * mix(0.8, 1.0, uPressure) * uDaemmer;
  float d = length(vWorld - uCamPos);
  a *= smoothstep(1.0, 5.0, d);
  if (a < 0.004) discard;
  // billows: the noise read as a height field and lit from the sun (or the moon)
  float ns = texture(uNoise, nuv + uSunDir.xz * 0.014).b;
  float slope = clamp((n - ns) * 4.0, -1.0, 1.0);
  vec3 col = uFogColor * (0.62 + 0.5 * n + 0.1 * w1.a) * (1.0 - 0.3 * max(-slope, 0.0));
  col += (uSunColor * 0.2 + uSkyColor * 0.12) * max(slope, 0.0) * (0.4 + 0.6 * wisp);
  float lit = smoothstep(0.0, 0.3, pool) * (1.0 - unseen);  // the fog glows where it leans into the light
  col += mix(vec3(1.0, 0.62, 0.32), uAccent, 0.3) * lit * 0.06 * uSheet.w * mix(0.1, 1.0, uNight) * (1.0 - 0.6 * uDim);
  col += uAccent * lf.a * 0.5;
  float haze = 1.0 - exp(-d * uFogParams.w);
  col = mix(col, uFogColor, haze * 0.6);
  outColor = vec4(al_output(col, gl_FragCoord.xy), clamp(a + lf.a * 0.15 * dens, 0.0, 1.0));
}`;

// ------------------------------------------------------------------------------------------------ overlay batch (screen space)
export const OVERLAY_VERT = /* glsl */ `precision highp float;
in vec2 position;          // NDC
in vec2 uv;                // -1 .. 1 inside the quad
in vec4 aStyle;            // kind (0 dot, 1 handle, 2 line), alpha, p1, p2
in vec3 aColor;
out vec2 vUv;
out vec4 vStyle;
out vec3 vColor;
void main() {
  vUv = uv; vStyle = aStyle; vColor = aColor;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

export const OVERLAY_FRAG = /* glsl */ `precision highp float;
in vec2 vUv;
in vec4 vStyle;
in vec3 vColor;
out vec4 outColor;
void main() {
  float r = length(vUv);
  float a = 0.0;
  if (vStyle.x < 0.5) {
    a = (1.0 - smoothstep(0.35, 1.0, r));
  } else if (vStyle.x < 1.5) {
    float ring = 1.0 - smoothstep(0.045, 0.075, abs(r - 0.88));
    float disc = (1.0 - smoothstep(0.82, 0.9, r)) * 0.2;
    // grip: three short bars
    float bars = step(abs(vUv.x), 0.3) * step(abs(fract(vUv.y * 2.6 + 0.5) - 0.5), 0.12) * step(abs(vUv.y), 0.5);
    a = max(ring, disc + bars * 0.75) * (0.75 + 0.25 * vStyle.z);
  } else {
    a = (1.0 - smoothstep(0.5, 1.0, abs(vUv.y))) * step(0.5, fract(vUv.x * vStyle.z) + step(vStyle.z, 0.0));
  }
  a *= vStyle.y;
  if (a < 0.004) discard;
  outColor = vec4(vColor, a);
}`;

// ------------------------------------------------------------------------------------------------ post (high preset)
export const POST_VERT = /* glsl */ `precision highp float;
in vec3 position;
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

export const POST_FRAG = /* glsl */ `precision highp float;
uniform sampler2D uTex;
uniform sampler2D uBloom;
uniform vec2 uTexel;       // texel size of uTex
uniform vec2 uDir;
uniform int uMode;         // 0 bright pass + downsample, 1 blur, 2 composite
uniform float uStrength;
uniform float uThreshold;
in vec2 vUv;
out vec4 outColor;
void main() {
  if (uMode == 0) {
    vec3 c = (texture(uTex, vUv + uTexel * vec2(-0.5, -0.5)).rgb + texture(uTex, vUv + uTexel * vec2(0.5, -0.5)).rgb
            + texture(uTex, vUv + uTexel * vec2(-0.5, 0.5)).rgb + texture(uTex, vUv + uTexel * vec2(0.5, 0.5)).rgb) * 0.25;
    float m = max(c.r, max(c.g, c.b));
    outColor = vec4(c * smoothstep(uThreshold, uThreshold + 0.3, m), 1.0);
  } else if (uMode == 1) {
    vec2 o1 = uDir * uTexel * 1.3846;
    vec2 o2 = uDir * uTexel * 3.2308;
    vec3 c = texture(uTex, vUv).rgb * 0.227 + (texture(uTex, vUv + o1).rgb + texture(uTex, vUv - o1).rgb) * 0.316
           + (texture(uTex, vUv + o2).rgb + texture(uTex, vUv - o2).rgb) * 0.0703;
    outColor = vec4(c, 1.0);
  } else {
    vec3 c = texture(uTex, vUv).rgb;
    vec3 b = texture(uBloom, vUv).rgb;
    c = c + b * uStrength * (1.0 - c * 0.5);
    vec2 q = vUv - 0.5;
    c *= 1.0 - 0.34 * smoothstep(0.25, 0.95, dot(q, q) * 2.2);
    outColor = vec4(c, 1.0);
  }
}`;
