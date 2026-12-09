// Shared GLSL chunk (ARCHITECTURE 14.2). Every world material is a RawShaderMaterial (GLSL3) that starts with one of
// these two strings. Function signatures are frozen; bodies belong to render-world.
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
vec3 al_shade(vec3 albedo, vec3 normal, vec3 worldPos, vec4 lf) {
  float hemi = normal.y * 0.5 + 0.5;
  vec3 ambient = mix(uGroundColor, uSkyColor, hemi);
  float sun = max(dot(normal, uSunDir), 0.0);
  vec3 warm = vec3(1.0, 0.72, 0.42) * lf.r * (0.35 + 0.65 * uNight) * (0.55 + 0.45 * hemi);
  return albedo * (ambient + uSunColor * sun + warm);
}
vec3 al_emissive(vec3 color, float strength, vec4 lf) {
  float awake = smoothstep(0.05, 0.3, lf.r);
  return color * strength * awake * uEmissiveBoost * (1.0 - 0.6 * uDim);
}
vec3 al_daemmer(vec3 color, vec3 worldPos, vec4 lf) {
  float unlit = (1.0 - smoothstep(0.08, 0.45, lf.r)) * uDaemmer;
  float luma = dot(color, vec3(0.299, 0.587, 0.114));
  vec3 c = mix(color, vec3(luma), clamp(unlit * uDesat, 0.0, 1.0));
  float ground = exp(-max(worldPos.y, 0.0) * uFogParams.x);
  float fog = clamp(unlit * ground * mix(uFogParams.y, uFogParams.z, uPressure), 0.0, 1.0);
  float dist = length(worldPos - uCamPos);
  float haze = 1.0 - exp(-dist * uFogParams.w);
  c = mix(c, uFogColor, fog);
  return mix(c, uFogColor, clamp(haze, 0.0, 1.0) * (0.35 + 0.65 * unlit));
}
vec3 al_output(vec3 linearColor, vec2 fragCoord) {
  vec3 c = linearColor * uExposure;
  c = c / (1.0 + c);
  c = pow(c, vec3(1.0 / 2.2));
  float d = (al_hash(fragCoord) - 0.5) / 255.0;
  return c + d;
}
`;

export const GLSL_COMMON_VERT: string = UNIFORMS + /* glsl */ `
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
` + FUNCTIONS;

export const GLSL_COMMON_FRAG: string = UNIFORMS + FUNCTIONS;
