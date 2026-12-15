/**
 * Shared GLSL shader chunks for Sanctuary & Summit Recall materials.
 * Eliminates verbatim hash/noise/fog duplication across 14+ shader modules.
 */

export const GLSL_HASH_21 = /* glsl */ `
  float wdHash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
`;

export const GLSL_VNOISE_2D = /* glsl */ `
  ${GLSL_HASH_21}
  float wdVnoise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(wdHash21(i), wdHash21(i + vec2(1.0, 0.0)), f.x),
      mix(wdHash21(i + vec2(0.0, 1.0)), wdHash21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }
`;

export const GLSL_NOISE_3D = /* glsl */ `
  float wdHash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float wdNoise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(
        mix(wdHash31(i), wdHash31(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(wdHash31(i + vec3(0.0, 1.0, 0.0)), wdHash31(i + vec3(1.0, 1.0, 0.0)), f.x),
        f.y
      ),
      mix(
        mix(wdHash31(i + vec3(0.0, 0.0, 1.0)), wdHash31(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(wdHash31(i + vec3(0.0, 1.0, 1.0)), wdHash31(i + vec3(1.0, 1.0, 1.0)), f.x),
        f.y
      ),
      f.z
    );
  }
`;

export const GLSL_FOG_EXP2_FN = /* glsl */ `
  float wdFogExp2(float density, float dist) {
    float fd = density * dist;
    return clamp(1.0 - exp(-(fd * fd)), 0.0, 1.0);
  }
`;
