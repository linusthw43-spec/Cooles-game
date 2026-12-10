// Shared GLSL chunk (ARCHITECTURE 14.2). Every world material is a RawShaderMaterial (GLSL3) that starts with one of
// these two strings. Function signatures are frozen; bodies belong to render-world.
// Light-field channels (uLightTex): R eased light level / 3, G eased explored, B network depth / 32, A reveal pulse.
const UNIFORMS = /* glsl */ `
precision highp float;
precision highp int;
uniform float uTime;
uniform float uNight;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyColor;
uniform vec3 uGroundColor;
uniform vec3 uFogColor;
uniform vec4 uFogParams;
uniform float uDesat;
uniform float uPressure;
uniform float uExposure;
uniform float uEmissiveBoost;
uniform sampler2D uLightTex;
uniform sampler2D uCellTex;
uniform vec2 uInvMap;
uniform vec3 uCamPos;
uniform vec3 uAccent;
uniform float uDaemmer;
uniform float uDim;
`;

const FUNCTIONS = /* glsl */ `
float al_hash(vec2 p) {
  ivec2 q = ivec2(floor(p));
  uint h = uint(q.x) * 374761393u + uint(q.y) * 668265263u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  h ^= h >> 16u;
  return float(h & 0xffffu) / 65535.0;
}
vec4 al_lightField(vec2 worldXZ) {
  return texture(uLightTex, worldXZ * uInvMap);
}
// Hemisphere ambient + one directional light (sun by day, moon by night) + the warm pool of the light network.
// By day the pool only adds a little warmth (light reads as colour and clarity, see al_daemmer); at night it IS the light.
vec3 al_shade(vec3 albedo, vec3 normal, vec3 worldPos, vec4 lf) {
  float hemi = normal.y * 0.5 + 0.5;
  vec3 ambient = mix(uGroundColor, uSkyColor, hemi);
  float sun = max(dot(normal, uSunDir), 0.0);
  float pool = lf.r * lf.r * (3.0 - 2.0 * lf.r);
  float reach = exp(-max(worldPos.y, 0.0) * 0.11);              // street light fades up a tall facade
  vec3 warmColor = mix(vec3(1.0, 0.56, 0.24), uAccent, 0.3);
  vec3 warm = warmColor * pool * mix(0.06, 0.9, uNight) * (0.4 + 0.6 * hemi) * reach * (1.0 - 0.55 * uDim);
  return albedo * (ambient + uSunColor * sun + warm);
}
vec3 al_emissive(vec3 color, float strength, vec4 lf) {
  float awake = smoothstep(0.05, 0.3, lf.r);
  return color * strength * awake * uEmissiveBoost * (1.0 - 0.75 * uDim);
}
// What the Daemmer does to a colour: unlit places lose saturation and sink into ground-hugging fog, unexplored places
// are swallowed (only what rises above the fog stays as a silhouette), distance fades into haze. With uDaemmer = 0
// (an ending removed it) unlit places are simply dark.
vec3 al_daemmer(vec3 color, vec3 worldPos, vec4 lf) {
  float unlit = 1.0 - smoothstep(0.06, 0.42, lf.r);
  float seen = lf.g;
  float h = max(worldPos.y, 0.0);
  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  vec3 grey = vec3(luma) * mix(vec3(1.0), vec3(0.88, 0.92, 1.08), uDaemmer);
  vec3 c = mix(color, grey, clamp(unlit * uDesat, 0.0, 1.0));
  c *= 1.0 - unlit * mix(0.62, 0.34, uDaemmer);
  float hug = exp(-h * uFogParams.x);
  float fog = unlit * hug * mix(uFogParams.y, uFogParams.z, uPressure);
  c = mix(c, uFogColor, clamp(fog, 0.0, 1.0) * uDaemmer);
  vec3 unknown = mix(vec3(luma) * 0.05, uFogColor * 0.5, uDaemmer);
  c = mix(c, unknown, (1.0 - seen) * (0.72 + 0.28 * hug));
  float dist = length(worldPos - uCamPos);
  float haze = 1.0 - exp(-dist * uFogParams.w);
  c = mix(c, uFogColor, clamp(haze, 0.0, 1.0) * (0.3 + 0.7 * unlit));
  c += uAccent * (lf.a * lf.a) * 0.8 * exp(-h * 0.3);          // the reveal wave runs over everything
  return c;
}
vec3 al_output(vec3 linearColor, vec2 fragCoord) {
  vec3 c = max(linearColor, 0.0) * uExposure;
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);  // filmic curve: deep blacks, soft shoulder
  c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  float d = (al_hash(fragCoord) + al_hash(fragCoord + 71.0) - 1.0) / 255.0;   // triangular dither against banding in dark gradients
  return c + d;
}
`;

export const GLSL_COMMON_VERT: string = UNIFORMS + /* glsl */ `
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
` + FUNCTIONS;

export const GLSL_COMMON_FRAG: string = UNIFORMS + FUNCTIONS;
