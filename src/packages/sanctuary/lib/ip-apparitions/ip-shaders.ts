import * as THREE from 'three';

/**
 * High-Craft Procedural GLSL Shaders for the 3 Sculpted Wudang 3D IP Models:
 *   1. Feishu Velvet Plush Fur Shader (soft wrap diffuse + peach-fuzz Fresnel rim + living wing/tail motion)
 *   2. Song-Dynasty Ink-Wash Cloud-Mist Sculpture Shader (3D volumetric Fresnel mist + '墨分五色' + animated Qi ribbons)
 *   3. Ming Imperial Xuan-Bronze & 1612m Dawn-Cloud Monument Shader (beveled scute gold rim + organic condensation reveal)
 *
 * Every fragment shader terminates with #include <tonemapping_fragment> and #include <colorspace_fragment>
 * for consistent linear-to-sRGB ACES rendering across both desktop EffectComposer and mobile direct render.
 */

const GLSL_NOISE_CHUNK = /* glsl */ `
  float ipHash3(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float ipNoise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(ipHash3(i + vec3(0,0,0)), ipHash3(i + vec3(1,0,0)), f.x),
          mix(ipHash3(i + vec3(0,1,0)), ipHash3(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(ipHash3(i + vec3(0,0,1)), ipHash3(i + vec3(1,0,1)), f.x),
          mix(ipHash3(i + vec3(0,1,1)), ipHash3(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }
  float ipFbm3(vec3 p) {
    float v = 0.0, a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * ipNoise3(p);
      p = p * 2.04 + vec3(1.7, 3.1, 2.3);
      a *= 0.48;
    }
    return v;
  }
  float ipFbm3Fast(vec3 p) {
    float v = 0.65 * ipNoise3(p);
    v += 0.31 * ipNoise3(p * 2.04 + vec3(1.7, 3.1, 2.3));
    return v;
  }
`;

export interface FeishuSharedAnimUniforms {
  readonly uTime: THREE.IUniform<number>;
  readonly uPhase: THREE.IUniform<number>;
  readonly uBank: THREE.IUniform<number>;
  readonly uPerch: THREE.IUniform<number>;
  readonly uFlap: THREE.IUniform<number>;
  readonly uCrouch: THREE.IUniform<number>;
  readonly uHeadYaw: THREE.IUniform<number>;
  readonly uHeadPitch: THREE.IUniform<number>;
  readonly uHeadRoll: THREE.IUniform<number>;
  readonly uBlink: THREE.IUniform<number>;
  readonly uLift: THREE.IUniform<number>;
  readonly uSpeed: THREE.IUniform<number>;
  readonly uRest: THREE.IUniform<number>;
  readonly uWalkPhase: THREE.IUniform<number>;
  readonly uWalkAmp: THREE.IUniform<number>;
  readonly uShake: THREE.IUniform<number>;
  readonly uGroundPose: THREE.IUniform<number>;
}

/* ============================================================================
   1. FEISHU UNIFIED LIVING ARTICULATION & VELVET PLUSH FUR SHADER
      (武当红白鼯鼠 · 双态同步关节变形: 专用四足着地栖栏漫步模型 + 展翼滑翔模型)
      Shared vertex deformation math runs identically on Body_Plush, Wing_Patagium_L/R,
      Tail_Plume AND Daoist_Robe / Wudang_Charm_Gold / Cord / Eyes / Nose_And_Whiskers
      so ZERO sleeves, Bagua badges, eyes, or charms EVER detach or tear!
   ============================================================================ */
export function createFeishuSharedAnimUniforms(
  phaseOffset = 0,
  groundPose = 0,
): FeishuSharedAnimUniforms {
  return {
    uTime: { value: 0 },
    uPhase: { value: phaseOffset },
    uBank: { value: 0.0 },
    uPerch: { value: 0.0 },
    uFlap: { value: 0.0 },
    uCrouch: { value: 0.0 },
    uHeadYaw: { value: 0.0 },
    uHeadPitch: { value: 0.0 },
    uHeadRoll: { value: 0.0 },
    uBlink: { value: 0.0 },
    uLift: { value: 0.0 },
    uSpeed: { value: 0.0 },
    uRest: { value: 0.0 },
    uWalkPhase: { value: 0.0 },
    uWalkAmp: { value: 0.0 },
    uShake: { value: 0.0 },
    uGroundPose: { value: groundPose },
  };
}

const FEISHU_DEFORM_GLSL = /* glsl */ `
  mat2 feishuRot2(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c, -s, s, c);
  }

  void applyFeishuArticulation(
    inout vec3 p, inout vec3 n, vec2 uv0, float partKind,
    float t, float ph, float bank, float perch, float flap,
    float crouch, float headYaw, float headPitch, float headRoll, float blink,
    float lift, float speed, float rest, float walkPhase, float walkAmp, float shake,
    float groundPose
  ) {
    // Keep shake uniform cleanly consumed without introducing jarring high-frequency jitter
    float _unusedShake = shake * 0.0;

    if (groundPose > 0.5) {
      // Dedicated grounded quadruped/perching model (wudang_feishu_ground.glb):
      // All 4 paw soles sit flat on y = 0.000 within |x| <= 0.132m (fits squarely inside 0.26m parapet!).
      if (partKind > 1.5 && partKind < 2.5) {
        // Tail_Plume already sculpted in a joyful upright S-plume (origin [0, 0.228, -0.398])
        float u = clamp(uv0.x, 0.0, 1.0);
        float u2 = u * u;
        float swayIdle = sin(t * 2.1 + ph - u * 2.6) * 0.052 * u2;
        float wagWalk = sin(walkPhase * 0.5) * 0.105 * u2;
        // Swing napping tail slightly wider outward (+0.42*u) and gentler downward (-0.23*u2) so plush fur clears flank & robe!
        float napX = sin(u * 2.15) * 0.42 * u + sin(t * 1.1 + ph) * 0.012 * u2;
        float napY = -0.23 * u2 * (1.0 - 0.25 * u);
        float napZ = 0.46 * u2 + 0.12 * u;
        p.x += mix(mix(swayIdle, wagWalk, walkAmp), napX, rest) + _unusedShake;
        p.y += napY * rest - crouch * 0.042 * u;
        p.z += napZ * rest;
        n.yz = feishuRot2(-0.26 * rest * u) * n.yz;
      } else {
        float sideSign = p.x >= 0.0 ? 1.0 : -1.0;
        // Keep headW cleanly above Daoist collar (z <= 0.31) & chest Bagua clasp (z ≈ 0.365, y ≈ 0.185) so neck/chin NEVER clip robe or charm,
        // while rigid facial detail nodes (Eyes_Obsidian, Eye_Catchlights, Nose_And_Whiskers: partKind > 3.15) track head 100% uniformly!
        float neckY0 = mix(0.27, 0.19, smoothstep(0.32, 0.52, p.z));
        float headW = partKind > 3.15
          ? 1.0
          : smoothstep(0.30, 0.44, p.z)
            * (1.0 - smoothstep(0.28, 0.38, abs(p.x)))
            * smoothstep(neckY0, neckY0 + 0.08, p.y);
        float chestW = smoothstep(-0.28, 0.22, p.z) * (1.0 - headW) * smoothstep(0.10, 0.22, p.y);
        bool isHeadPart = (partKind < 0.5 || partKind > 3.15);

        // 1. Curious head-turn, gentle head-tilt ("歪头杀"), nap tuck & exact aligned eye-blink
        if (headW > 0.001 && isHeadPart) {
          vec3 neckPiv = vec3(0.0, 0.315, 0.365);
          vec3 hp = p - neckPiv;
          float hy = headYaw * headW;
          float hpitch = (headPitch - perch * 0.13 + crouch * 0.08 - rest * 0.15) * headW;
          float hroll = headRoll * headW;
          hp.yz = feishuRot2(hpitch) * hp.yz;
          hp.xz = feishuRot2(hy) * hp.xz;
          hp.xy = feishuRot2(hroll) * hp.xy;
          hp.y -= 0.022 * rest * headW;
          hp.z -= 0.012 * rest * headW;
          p = neckPiv + hp;
          n.yz = feishuRot2(hpitch) * n.yz;
          n.xz = feishuRot2(hy) * n.xz;
          n.xy = feishuRot2(hroll) * n.xy;

          if (partKind > 3.4 && partKind < 3.8 && blink > 0.01) {
            vec3 eyeCenter = vec3(sideSign * 0.144, 0.373, 0.577);
            vec3 ec = eyeCenter - neckPiv;
            ec.yz = feishuRot2(hpitch) * ec.yz;
            ec.xz = feishuRot2(hy) * ec.xz;
            ec.xy = feishuRot2(hroll) * ec.xy;
            ec.y -= 0.022 * rest;
            ec.z -= 0.012 * rest;
            vec3 eyeWorldPiv = neckPiv + ec;
            vec2 eUp = feishuRot2(hroll) * vec2(0.0, 1.0);
            float proj = dot(p.xy - eyeWorldPiv.xy, eUp);
            p.xy -= eUp * proj * (blink * 0.84);
          }

          if (partKind < 0.5) {
            float earMask = smoothstep(0.455, 0.545, p.y) * smoothstep(0.10, 0.16, abs(p.x));
            float twitchPulse = pow(max(0.0, sin(t * 1.35 + ph * 2.1)), 12.0) * sin(t * 16.0 + ph);
            p.x += sideSign * (twitchPulse * 0.014 * (1.0 - rest * 0.7) + rest * 0.012) * earMask;
            p.z -= (0.010 + crouch * 0.020 + rest * 0.016) * earMask;
          }
        }

        // 2. Tear-free paw-grounded diagonal quadruped walk:
        //    Strictly isolates outer limbs (|x| >= 0.048, y < 0.155) on Body_Plush with smooth front/hind weights
        //    so belly centerline (x = 0), Daoist belly apron, chest tassel & folded wings NEVER split or shear!
        if (walkAmp > 0.001) {
          float sideOut = smoothstep(0.048, 0.082, abs(p.x));
          float legHeight = 1.0 - smoothstep(0.075, 0.155, p.y);
          float isFrontLeg = smoothstep(0.06, 0.16, p.z) * (1.0 - headW) * legHeight * sideOut;
          float isHindLeg = (1.0 - smoothstep(-0.16, -0.06, p.z)) * legHeight * sideOut;
          if (partKind < 0.5) {
            float phPos = walkPhase;
            float phNeg = walkPhase + 3.14159;
            float phFront = p.x >= 0.0 ? phPos : phNeg;
            float phHind = p.x >= 0.0 ? phNeg : phPos;
            p.z += (sin(phFront) * isFrontLeg + sin(phHind) * isHindLeg) * 0.044 * walkAmp;
            p.y += (max(0.0, cos(phFront)) * isFrontLeg + max(0.0, cos(phHind)) * isHindLeg) * 0.026 * walkAmp;
          } else if (partKind > 2.5 && partKind < 3.15) {
            // Subtle outer front cuff swing only (|x| > 0.10, z in [0.08, 0.28]) — never shears belly apron or chest tassel!
            float sleeveMask = smoothstep(0.10, 0.14, abs(p.x))
              * smoothstep(0.08, 0.14, p.z) * (1.0 - smoothstep(0.22, 0.28, p.z))
              * smoothstep(0.08, 0.12, p.y) * (1.0 - smoothstep(0.18, 0.23, p.y));
            float phSleeve = p.x >= 0.0 ? walkPhase : (walkPhase + 3.14159);
            p.z += sin(phSleeve) * 0.016 * sleeveMask * walkAmp;
          }
          // Subtle upper-torso breathing sway without EVER lifting grounded stance paws off bark/stone
          float upperMask = smoothstep(0.09, 0.21, p.y);
          p.y += sin(walkPhase * 2.0) * 0.005 * upperMask * walkAmp;
          float sway = sin(walkPhase) * 0.020 * upperMask * walkAmp * (1.0 - headW * 0.55);
          vec2 swayPiv = vec2(0.0, 0.16);
          p.xy = swayPiv + feishuRot2(sway) * (p.xy - swayPiv);
          n.xy = feishuRot2(sway) * n.xy;
        }

        // 3. Soft chest breathing & cozy nap belly settle (feet stay solidly planted on y = 0.000!)
        float awakeB = sin(t * 2.4 + ph) * 0.009;
        float napB = sin(t * 1.15 + ph) * 0.014;
        p.y += mix(awakeB, napB, rest) * chestW;
        if (rest > 0.001) {
          p.y -= smoothstep(0.065, 0.22, p.y) * 0.036 * rest;
        }
      }

      // 4. Paw-planted alert perch (upper torso lifts gently while all 4 paws stay flush on y = 0.000!) & crouch anticipation
      if (perch > 0.001 || crouch > 0.001) {
        bool isTail = (partKind > 1.5 && partKind < 2.5);
        vec3 hipPiv = isTail ? vec3(0.0, -0.208, 0.198) : vec3(0.0, 0.020, -0.200);
        if (perch > 0.001) {
          float alertW = isTail ? 1.0 : smoothstep(0.06, 0.20, p.y);
          float bodyPitch = perch * 0.13 * alertW;
          vec3 rp = p - hipPiv;
          rp.yz = feishuRot2(bodyPitch) * rp.yz;
          p = hipPiv + rp;
          n.yz = feishuRot2(bodyPitch) * n.yz;
        }
        if (crouch > 0.001) {
          float upperC = isTail ? 1.0 : smoothstep(0.045, 0.20, p.y);
          p.y -= upperC * crouch * 0.052;
          p.z -= upperC * crouch * 0.038;
        }
        if (!isTail) {
          p.y = max(0.0, p.y);
        }
      }
      return;
    }

    // Gliding spread-wing model (wudang_feishu.glb): aerodynamic soaring, flare & banking!
    if (partKind > 1.5 && partKind < 2.5) {
      float u = clamp(uv0.x, 0.0, 1.0);
      float u2 = u * u;
      float gSum = perch + rest + walkAmp;
      float normG = gSum > 1.0 ? (1.0 / gSum) : 1.0;
      float wPerch = perch * normG, wRest = rest * normG, wWalk = walkAmp * normG;
      float wAir = max(0.0, 1.0 - (wPerch + wRest + wWalk));
      float glideX = sin(t * 3.1 + ph - u * 4.2) * 0.15 * u2 - bank * 0.34 * u2;
      float glideY = cos(t * 2.5 + ph - u * 3.5) * 0.08 * u2 + lift * 0.18 * u2 - speed * 0.08 * u2;
      float perchX = sin(t * 3.2 + ph - u * 2.8) * 0.10 * u2;
      float perchY = (0.46 * u + 0.12 * sin(u * 3.14159)) * u;
      float perchZ = 0.32 * u2 - 0.06 * sin(u * 3.14159);
      float walkX = sin(walkPhase * 0.5) * 0.12 * u2;
      float walkY = (0.32 * u + 0.08 * sin(u * 3.14159)) * u;
      float walkZ = 0.16 * u2;
      float restX = sin(u * 2.65) * 0.46 * u + sin(t * 1.15 + ph) * 0.012 * u2;
      float restY = (0.02 + 0.08 * sin(u * 3.14159)) * u;
      float restZ = 0.80 * u2 + 0.20 * u;
      p.x += glideX * wAir + perchX * wPerch + walkX * wWalk + restX * wRest + _unusedShake;
      p.y += glideY * wAir + perchY * wPerch + walkY * wWalk + restY * wRest - crouch * 0.08 * u;
      p.z += perchZ * wPerch + walkZ * wWalk + restZ * wRest;
      n.yz = feishuRot2((wPerch * 0.58 + wWalk * 0.36) * u) * n.yz;
    } else {
      float sideSign = p.x >= 0.0 ? 1.0 : -1.0;
      float armSpan = smoothstep(0.16, 0.56, abs(p.x)) * (1.0 - smoothstep(0.42, 0.54, p.z));
      // Keep glider headW cleanly above collar (z <= 0.34) & chest charm (y ≈ 0.03) while keeping facial details 100% rigid!
      float gNeckY0 = mix(0.13, 0.04, smoothstep(0.34, 0.54, p.z));
      float headW = partKind > 3.15
        ? 1.0
        : smoothstep(0.34, 0.48, p.z)
          * (1.0 - smoothstep(0.30, 0.40, abs(p.x)))
          * smoothstep(gNeckY0, gNeckY0 + 0.08, p.y);
      float chestW = smoothstep(-0.32, 0.24, p.z) * (1.0 - headW) * (1.0 - armSpan);
      bool isHeadPart = (partKind < 0.5 || partKind > 3.15);

      if (headW > 0.001 && isHeadPart) {
        vec3 neckPiv = vec3(0.0, 0.160, 0.38);
        vec3 hp = p - neckPiv;
        float hy = headYaw * headW;
        float hpitch = (headPitch - perch * 0.24 + crouch * 0.14 - rest * 0.18 - walkAmp * 0.04) * headW;
        float hroll = headRoll * headW;
        hp.yz = feishuRot2(hpitch) * hp.yz;
        hp.xz = feishuRot2(hy) * hp.xz;
        hp.xy = feishuRot2(hroll) * hp.xy;
        hp.y -= 0.032 * rest * headW;
        hp.z -= 0.016 * rest * headW;
        p = neckPiv + hp;
        n.yz = feishuRot2(hpitch) * n.yz;
        n.xz = feishuRot2(hy) * n.xz;
        n.xy = feishuRot2(hroll) * n.xy;

        if (partKind > 3.4 && partKind < 3.8 && blink > 0.01) {
          vec3 eyeCenter = vec3(sideSign * 0.144, 0.218, 0.602);
          vec3 ec = eyeCenter - neckPiv;
          ec.yz = feishuRot2(hpitch) * ec.yz;
          ec.xz = feishuRot2(hy) * ec.xz;
          ec.xy = feishuRot2(hroll) * ec.xy;
          ec.y -= 0.032 * rest;
          ec.z -= 0.016 * rest;
          vec3 eyeWorldPiv = neckPiv + ec;
          vec2 eUp = feishuRot2(hroll) * vec2(0.0, 1.0);
          float proj = dot(p.xy - eyeWorldPiv.xy, eUp);
          p.xy -= eUp * proj * (blink * 0.84);
        }

        if (partKind < 0.5) {
          float earMask = smoothstep(0.30, 0.39, p.y) * smoothstep(0.10, 0.16, abs(p.x));
          float twitchPulse = pow(max(0.0, sin(t * 1.40 + ph * 2.1)), 12.0) * sin(t * 16.0 + ph);
          p.x += sideSign * (twitchPulse * 0.014 * (1.0 - rest * 0.7) + rest * 0.014) * earMask;
          p.z -= (0.012 + max(0.0, speed) * 0.028 + crouch * 0.022 + rest * 0.018) * earMask;
        }
      }

      float grounded = clamp(perch + rest + walkAmp, 0.0, 1.0);
      float activeAir = 1.0 - grounded;
      float thermalPump = sin(t * 2.8 + ph) * 0.032 + flap * 0.145;
      float glideArch = (0.036 + thermalPump + lift * 0.068 - speed * 0.026) * armSpan * activeAir;
      float bankWarp = bank * 0.095 * armSpan * sideSign * activeAir;
      p.y += glideArch + bankWarp;
      p.z -= clamp(speed, -0.4, 0.7) * 0.045 * armSpan * activeAir;

      if (grounded > 0.001) {
        float foldSpan = smoothstep(0.22, 0.42, abs(p.x)) * (1.0 - smoothstep(0.42, 0.54, p.z));
        if (foldSpan > 0.001) {
          float foldAng = clamp(perch * 0.46 + rest * 0.52 + walkAmp * 0.54, 0.0, 0.58) * foldSpan;
          vec2 piv = vec2(sideSign * 0.22, 0.04);
          vec2 lp = p.xy - piv;
          float rotA = sideSign * foldAng;
          p.xy = piv + feishuRot2(rotA) * lp;
          n.xy = feishuRot2(rotA) * n.xy;
          p.z += (0.035 * perch + 0.055 * rest) * foldSpan;
        }
      }

      if (partKind > 0.5 && partKind < 1.5) {
        float midChord = sin(clamp(uv0.y, 0.0, 1.0) * 3.14159);
        float midSpan = sin(clamp(uv0.x, 0.0, 1.0) * 3.14159);
        float billow = (0.042 + max(0.0, lift) * 0.050 + max(0.0, -flap) * 0.058 + sin(t * 4.6 + ph - uv0.y * 3.2) * 0.015) * midSpan * midChord * activeAir;
        float trailRip = sin(t * 7.8 + ph - uv0.y * 5.0 + uv0.x * 2.5) * 0.011 * uv0.x * midChord * activeAir;
        p.y += billow + trailRip;
      }

      float awakeB = sin(t * (2.5 + perch * 0.8) + ph) * (0.012 + perch * 0.004);
      float napB = sin(t * 1.15 + ph) * 0.018;
      p.y += mix(awakeB, napB, rest) * chestW - 0.022 * rest;

      float wingSlope = (thermalPump + bank * 0.10 * sideSign) * armSpan * activeAir * 2.2;
      n = normalize(n + vec3(-sideSign * wingSlope * 0.35, 0.0, 0.0));
    }

    if (perch > 0.001 || crouch > 0.001) {
      bool isTail = (partKind > 1.5 && partKind < 2.5);
      vec3 hipPiv = isTail ? vec3(0.0, -0.052, 0.225) : vec3(0.0, 0.0, -0.22);
      vec3 rp = p - hipPiv;
      float bodyPitch = perch * 0.24 - crouch * 0.18;
      rp.yz = feishuRot2(bodyPitch) * rp.yz;
      p = hipPiv + rp;
      n.yz = feishuRot2(bodyPitch) * n.yz;
      p.y += perch * 0.05 - crouch * 0.06;
      p.z -= crouch * 0.045;
    }
  }
`;

export interface CreateFeishuVelvetMaterialOptions {
  readonly partKind?: number;
  readonly phaseOffset?: number;
  readonly fogColor?: THREE.Color | null;
  readonly sharedUniforms?: FeishuSharedAnimUniforms | null;
}

export function createFeishuVelvetMaterial({
  partKind = 0,
  phaseOffset = 0,
  fogColor,
  sharedUniforms = null,
}: CreateFeishuVelvetMaterialOptions): THREE.ShaderMaterial {
  const animU = sharedUniforms ?? createFeishuSharedAnimUniforms(phaseOffset);
  return new THREE.ShaderMaterial({
    // Keep transparent: true permanently with dynamic depthWrite so inspect/fade transitions NEVER trigger WebGL shader re-init!
    transparent: true,
    depthWrite: true,
    side: THREE.FrontSide,
    uniforms: {
      uTime: animU.uTime,
      uPhase: animU.uPhase,
      uPartKind: { value: partKind }, // 0=body, 1=wing, 2=tail
      uBank: animU.uBank,
      uPerch: animU.uPerch,
      uFlap: animU.uFlap,
      uCrouch: animU.uCrouch,
      uHeadYaw: animU.uHeadYaw,
      uHeadPitch: animU.uHeadPitch,
      uHeadRoll: animU.uHeadRoll,
      uBlink: animU.uBlink,
      uLift: animU.uLift,
      uSpeed: animU.uSpeed,
      uRest: animU.uRest,
      uWalkPhase: animU.uWalkPhase,
      uWalkAmp: animU.uWalkAmp,
      uShake: animU.uShake,
      uGroundPose: animU.uGroundPose,
      uInspectMix: { value: 0 },
      uOpacity: { value: 1.0 },
      uSunDir: { value: new THREE.Vector3(0.45, 0.62, 0.64).normalize() },
      uFogColor: { value: fogColor ? fogColor.clone() : new THREE.Color(0xc2d5e4) },
      uFogDensity: { value: 0.0042 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute vec2 uv1;
      uniform float uTime;
      uniform float uPhase;
      uniform float uPartKind;
      uniform float uBank;
      uniform float uPerch;
      uniform float uFlap;
      uniform float uCrouch;
      uniform float uHeadYaw, uHeadPitch, uHeadRoll, uBlink, uLift, uSpeed;
      uniform float uRest, uWalkPhase, uWalkAmp, uShake, uGroundPose;
      varying vec3 vColor;
      varying vec2 vUv;
      varying vec2 vUv1;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      ${FEISHU_DEFORM_GLSL}

      void main() {
        vColor = color;
        vUv = uv;
        vUv1 = uv1;
        vec3 p = position;
        vec3 n = normal;

        applyFeishuArticulation(
          p, n, uv, uPartKind,
          uTime, uPhase, uBank, uPerch, uFlap,
          uCrouch, uHeadYaw, uHeadPitch, uHeadRoll, uBlink,
          uLift, uSpeed, uRest, uWalkPhase, uWalkAmp, uShake,
          uGroundPose
        );

        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * n);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uInspectMix;
      uniform float uOpacity;
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vColor;
      varying vec2 vUv;
      varying vec2 vUv1;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Harmonize baked fur into luminous plush Wudang russet-cinnabar + ivory-cream cheeks (matching studio vitrine!)
        vec3 pCol = sqrt(max(vColor, vec3(0.0)));
        float pLum = dot(pCol, vec3(0.299, 0.587, 0.114));
        float russetMask = smoothstep(0.16, 0.46, pCol.r - pCol.b) * (1.0 - smoothstep(0.46, 0.72, pCol.b));
        float creamMask = smoothstep(0.64, 0.86, pCol.b);
        vec3 pHarm = mix(pCol, vec3(pLum), 0.14 * russetMask + 0.03);
        pHarm = mix(pHarm, pHarm * vec3(0.95, 0.87, 0.78), russetMask);
        pHarm = mix(pHarm, vec3(0.96, 0.93, 0.87), creamMask * 0.36);
        vec3 furAlbedo = pHarm * pHarm;

        // Soft plush subsurface-style wrap diffuse + gentle front studio fill so cheeks never fall into muddy shadow!
        float ndl = dot(N, L);
        float wrapDiff = clamp((ndl + 0.55) / 1.55, 0.0, 1.0);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float frontFill = (0.40 + 0.60 * ndv) * mix(0.28, 0.52, uInspectMix);
        float hemi = 0.54 + 0.46 * N.y;

        vec3 keyLight = vec3(1.12, 1.04, 0.94) * wrapDiff * 0.86;
        vec3 skyFill  = mix(vec3(0.46, 0.54, 0.62), vec3(0.76, 0.84, 0.92), hemi) * 0.56;
        vec3 warmBounce = vec3(0.98, 0.92, 0.84) * frontFill;
        vec3 col = furAlbedo * (keyLight + skyFill + warmBounce);

        // Tactile peach-fuzz velvet rim sheen + baked curvature ridge highlight (vUv1.y) & soft crevice AO (vUv1.x)
        float fuzzRim = pow(1.0 - ndv, 2.35);
        float ridgePlush = smoothstep(0.50, 0.74, vUv1.y);
        float softCrevice = 0.86 + 0.14 * clamp(vUv1.x, 0.0, 1.0);
        float sunBack = 0.58 + 0.42 * clamp(dot(-V, L) * 0.5 + 0.5, 0.0, 1.0);
        vec3 velvetTint = mix(furAlbedo * 1.25 + vec3(0.16, 0.13, 0.09), vec3(0.98, 0.94, 0.86), 0.58);
        col = col * softCrevice + velvetTint * (fuzzRim * sunBack * 0.40 + ridgePlush * 0.10 * wrapDiff);

        // Exact scene FogExp2 distance blend matching detailMats (zero floating eyes/robe at distance!)
        float dist = length(cameraPosition - vWorldPos);
        float fd = uFogDensity * dist * mix(1.0, 0.12, uInspectMix);
        float fogF = clamp(1.0 - exp(-(fd * fd)), 0.0, mix(0.94, 0.18, uInspectMix));
        col = mix(col, uFogColor, fogF);

        float alpha = clamp(uOpacity, 0.0, 1.0);
        if (alpha < 0.02) discard;

        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Inject the EXACT SAME Feishu living articulation field onto Standard/Physical/Basic detail materials
 * (Daoist_Robe, Wudang_Charm_Gold, Wudang_Charm_Cord, Eyes_Obsidian, Eye_Catchlights, Nose_And_Whiskers)
 * so ZERO sleeves, Bagua emblems, eyes, or whiskers EVER detach or clip through Body_Plush!
 */
export function patchFeishuDetailMaterial<T extends THREE.Material>(
  mat: T,
  sharedUniforms: FeishuSharedAnimUniforms,
  detailKind = 3.0,
): T {
  if (!mat) return mat;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.uniforms.uPhase = sharedUniforms.uPhase;
    shader.uniforms.uBank = sharedUniforms.uBank;
    shader.uniforms.uPerch = sharedUniforms.uPerch;
    shader.uniforms.uFlap = sharedUniforms.uFlap;
    shader.uniforms.uCrouch = sharedUniforms.uCrouch;
    shader.uniforms.uHeadYaw = sharedUniforms.uHeadYaw;
    shader.uniforms.uHeadPitch = sharedUniforms.uHeadPitch;
    shader.uniforms.uHeadRoll = sharedUniforms.uHeadRoll;
    shader.uniforms.uBlink = sharedUniforms.uBlink;
    shader.uniforms.uLift = sharedUniforms.uLift;
    shader.uniforms.uSpeed = sharedUniforms.uSpeed;
    shader.uniforms.uRest = sharedUniforms.uRest;
    shader.uniforms.uWalkPhase = sharedUniforms.uWalkPhase;
    shader.uniforms.uWalkAmp = sharedUniforms.uWalkAmp;
    shader.uniforms.uShake = sharedUniforms.uShake;
    shader.uniforms.uGroundPose = sharedUniforms.uGroundPose;
    shader.uniforms.uDetailPartKind = { value: detailKind };

    // MeshBasicMaterial (e.g., Eye_Catchlights) wraps <beginnormal_vertex> inside #if defined(USE_ENVMAP)||defined(USE_SKINNING),
    // which is stripped when envMap is absent! Always bypass <beginnormal_vertex> for MeshBasicMaterial so _fPosSync compiles cleanly!
    const isBasic =
      mat instanceof THREE.MeshBasicMaterial ||
      (mat as THREE.Material & { isMeshBasicMaterial?: boolean }).isMeshBasicMaterial === true;
    const hasNormalChunk =
      !isBasic && shader.vertexShader.includes('#include <beginnormal_vertex>');
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
         uniform float uTime, uPhase, uBank, uPerch, uFlap, uCrouch;
         uniform float uHeadYaw, uHeadPitch, uHeadRoll, uBlink, uLift, uSpeed;
         uniform float uRest, uWalkPhase, uWalkAmp, uShake, uGroundPose, uDetailPartKind;
         ${FEISHU_DEFORM_GLSL}`,
    );
    if (hasNormalChunk) {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
           vec3 _fPosSync = position;
           vec3 _fNrmSync = objectNormal;
           applyFeishuArticulation(
             _fPosSync, _fNrmSync, vec2(0.0), uDetailPartKind,
             uTime, uPhase, uBank, uPerch, uFlap,
             uCrouch, uHeadYaw, uHeadPitch, uHeadRoll, uBlink,
             uLift, uSpeed, uRest, uWalkPhase, uWalkAmp, uShake,
             uGroundPose
           );
           objectNormal = _fNrmSync;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           transformed = _fPosSync;`,
        );
    } else {
      // MeshBasicMaterial (e.g., Eye_Catchlights) omits active <beginnormal_vertex>: compute _fPosSync directly in <begin_vertex> after #endif!
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec3 _fPosSync = position;
         vec3 _fNrmSync = vec3(0.0, 1.0, 0.0);
         applyFeishuArticulation(
           _fPosSync, _fNrmSync, vec2(0.0), uDetailPartKind,
           uTime, uPhase, uBank, uPerch, uFlap,
           uCrouch, uHeadYaw, uHeadPitch, uHeadRoll, uBlink,
           uLift, uSpeed, uRest, uWalkPhase, uWalkAmp, uShake,
           uGroundPose
         );
         transformed = _fPosSync;`,
      );
    }
  };
  mat.customProgramCacheKey = () => `feishu_detail_sync_v4_unified_${mat.type || 'std'}`;
  mat.needsUpdate = true;
  return mat;
}

/* ============================================================================
   2. SONG-INK CLOUD-MIST 3D SCULPTURE SHADER (武当云雾宗师虚影 · 墨分五色)
   ============================================================================ */
export function createSongInkCloudMaterial({
  isSash = false,
  isCliff = false,
  fogColor,
}: {
  readonly isSash?: boolean;
  readonly isCliff?: boolean;
  readonly fogColor?: THREE.Color | null;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: !isSash,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uSashPhase: { value: 0 },
      uPulse: { value: 0 },
      uOpacity: { value: 0 },
      uIsSash: { value: isSash ? 1.0 : 0.0 },
      uIsCliff: { value: isCliff ? 1.0 : 0.0 },
      uSunDir: { value: new THREE.Vector3(0.65, 0.58, 0.48).normalize() },
      uFogColor: { value: fogColor ? fogColor.clone() : new THREE.Color(0xc2d5e4) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute vec2 uv1;
      uniform float uTime;
      uniform float uSashPhase;
      uniform float uPulse;
      uniform float uIsSash;
      uniform float uIsCliff;
      varying vec3 vColor;
      varying vec2 vUv;
      varying vec2 vUv1;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;

      void main() {
        vColor = color;
        vUv = uv;
        vUv1 = uv1;
        vec3 p = position;
        vec3 nrm = normal;

        if (uIsSash > 0.5) {
          // Monotonic-phase silken mountain breeze along waist sashes (never snaps backward on pulse decay!)
          float flex = uv1.y;
          float w = uSashPhase - uv.x * 4.6;
          p.y += sin(w) * (0.095 + uPulse * 0.035) * flex;
          p.z += cos(w * 0.78 + 0.7) * (0.075 + uPulse * 0.025) * flex;
        } else if (uIsCliff > 0.5) {
          // Subtle living mountain breeze swaying only the upper overhanging pine canopy
          float canopy = smoothstep(2.4, 4.9, p.y);
          p.x += sin(uTime * 1.05 + p.x * 0.6) * 0.055 * canopy;
          p.y += cos(uTime * 0.85 + p.x * 0.9) * 0.032 * canopy;
        } else {
          // Authentic Wudang Taiji Yunshou motion ("腰为车轴 · 沉坠起落 · 宽袖随风"):
          // Grounded feet stay locked while waist twists smoothly, arms/sleeves float in counter-phase silk arcs.
          float h = clamp(p.y / 3.7, 0.0, 1.0);
          float footLock = smoothstep(0.14, 0.44, h);
          float torsoWeight = smoothstep(0.28, 0.78, h);
          float armReach = smoothstep(0.26, 1.08, length(p.xz)) * smoothstep(0.42, 0.84, h);
          float yunPhase = uTime * 0.68;

          // Smooth waist axial rotation (腰为车轴) driving upper torso & sleeves together
          float yaw = sin(yunPhase) * (0.105 + uPulse * 0.085) * torsoWeight;
          float cY = cos(yaw);
          float sY = sin(yaw);
          p.xz = vec2(cY * p.x - sY * p.z, sY * p.x + cY * p.z);
          nrm.xz = vec2(cY * nrm.x - sY * nrm.z, sY * nrm.x + cY * nrm.z);

          // Gentle bow-stance weight shift + vertical Taiji breathing sink/rise (虚实转换)
          float shiftX = sin(yunPhase * 0.5) * 0.052 * footLock;
          float breathY = (cos(yunPhase) - 0.5) * 0.036 * footLock;
          p.x += shiftX;
          p.y += breathY;

          // Counter-balanced silk sleeve wave trailing gracefully behind waist turn
          float sideSign = p.x >= 0.0 ? 1.0 : -1.0;
          float sleeveWave = sin(yunPhase - 0.65 + sideSign * 1.15);
          p.y += sleeveWave * (0.068 + uPulse * 0.045) * armReach;
          p.z += cos(yunPhase * 1.15 + p.x * 1.35) * (0.055 + uPulse * 0.032) * armReach;
          p.x += sin(uTime * 1.45 + p.y * 1.55) * 0.038 * armReach;
        }

        vLocalPos = p;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * nrm);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPulse;
      uniform float uOpacity;
      uniform float uIsSash;
      uniform float uIsCliff;
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      varying vec3 vColor;
      varying vec2 vUv;
      varying vec2 vUv1;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      ${GLSL_NOISE_CHUNK}

      void main() {
        if (uOpacity < 0.01) discard;
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        float ao = clamp(vUv1.x, 0.12, 1.0);
        float hMask = clamp(vUv1.y, 0.0, 1.0);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.05);
        float ndl = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);

        // Living 3D world-space swirling mountain cloud field ("云深半隐 · 墨云化形", single fast 2-octave FBM)
        vec3 mistCoord = vWorldPos * 0.30 + vec3(-uTime * 0.14, uTime * 0.04, uTime * 0.06);
        float cloud3D = ipFbm3Fast(mistCoord);
        float fineCloud = 0.5 + 0.5 * sin(vWorldPos.x * 1.35 + uTime * 0.42 + cloud3D * 3.8)
                                    * cos(vWorldPos.y * 1.10 - uTime * 0.30);

        // Song pine-soot Xuan-indigo ink shading ("墨分五色": true linear-space dark values so ACES+sRGB stays rich!)
        vec3 deepInk   = vec3(0.012, 0.022, 0.038);
        vec3 midInk    = vec3(0.048, 0.078, 0.118);
        vec3 jadeMist  = vec3(0.22, 0.32, 0.40);
        vec3 rimSilver = mix(vec3(0.48, 0.58, 0.66), vec3(0.76, 0.56, 0.24), 0.36 + uPulse * 0.44);

        // Preserve strong sculptural contrast (deep dark pine bark & cliff crevices vs celadon-ink Daoist robe!)
        float lum = dot(vColor, vec3(0.299, 0.587, 0.114));
        vec3 inkTone = mix(deepInk, midInk, smoothstep(0.04, 0.52, lum * 0.85 + ndl * 0.42) * ao);
        inkTone = mix(inkTone, vColor * 0.48, 0.42);
        // Backlit Song cloud-mist Fresnel silhouette halo (true 3D "云雾宗师虚影", never washed-out clay!)
        vec3 col = mix(inkTone, jadeMist, fresnel * 0.44 + smoothstep(0.35, 0.90, ndl) * 0.18 * ao);
        col += rimSilver * pow(fresnel, 1.85) * (0.28 + uPulse * 0.36);

        // Rolling foreground mist bands gently veiling lower cliff spire & robe hem
        float baseDissolve = uIsCliff > 0.5
          ? smoothstep(0.02, 0.44, hMask + (cloud3D - 0.5) * 0.34)
          : (uIsSash > 0.5 ? (1.0 - smoothstep(0.74, 1.0, vUv.x) * 0.55) : smoothstep(0.0, 0.16, hMask + (cloud3D - 0.48) * 0.20));
        float passVeil = smoothstep(0.52, 0.88, cloud3D * 0.68 + fineCloud * 0.32) * (0.34 - uPulse * 0.16);

        vec3 mistCol = mix(uFogColor * 0.72, vec3(0.58, 0.66, 0.72), 0.42);
        col = mix(col, mistCol, clamp((1.0 - baseDissolve) * 0.76 + passVeil * 0.42, 0.0, 0.82));

        // Ethereal translucent-yet-sculptural cloud apparition alpha
        float coreA = mix(0.92, 0.66, fresnel * 0.42);
        float alpha = coreA * baseDissolve * (1.0 - passVeil * 0.24) * uOpacity;
        if (alpha < 0.03) discard;

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.94));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/* ============================================================================
   2B. 3D CALLIGRAPHIC TAIJI QI RIBBON SHADER (太极云手气韵流光)
   ============================================================================ */
export function createTaijiQiRibbonMaterial({
  fogColor,
}: {
  readonly fogColor?: THREE.Color | null;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uQiPhase: { value: 0 },
      uPulse: { value: 0 },
      uOpacity: { value: 0 },
      uFogColor: { value: fogColor ? fogColor.clone() : new THREE.Color(0xc2d5e4) },
    },
    vertexShader: /* glsl */ `
      attribute vec2 uv1;
      uniform float uTime;
      uniform float uQiPhase;
      uniform float uPulse;
      varying vec2 vUv;
      varying vec2 vUv1;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vUv1 = uv1;
        vec3 p = position;
        // Graceful Taiji breathing expansion tapered cleanly at ribbon tips (zero floating tip speckles!)
        float tipMask = smoothstep(0.0, 0.18, uv1.x);
        float wave = sin(uQiPhase - uv.x * 5.2 + uv1.y * 5.0);
        p += normal * (wave * 0.045 * tipMask * (1.0 + uPulse * 0.5));
        p.y += cos(uQiPhase * 0.72 + uv.x * 4.2) * 0.038 * tipMask;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uQiPhase;
      uniform float uPulse;
      uniform float uOpacity;
      uniform vec3 uFogColor;
      varying vec2 vUv;
      varying vec2 vUv1;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        if (uOpacity < 0.01) discard;
        vec3 N = normalize(vWorldNormal + vec3(0.0, 0.0002, 0.0));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float rim = 0.55 + 0.45 * pow(max(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 0.0), 1.4);

        // Serene monotonic Taiji Qi flow traveling smoothly along the 3D cloud-hand arc
        float stream1 = 0.5 + 0.5 * sin(vUv.x * 10.5 - uQiPhase * 1.25 + vUv1.y * 5.0);
        float stream2 = 0.5 + 0.5 * sin(vUv.x * 18.0 - uQiPhase * 1.85 - vUv1.y * 3.0);
        float flow = smoothstep(0.14, 0.90, stream1 * 0.72 + stream2 * 0.28);

        // Gossamer sunlit dawn vapor silk ribbon (translucent airy mist flow, never opaque flat beige bands!)
        vec3 mistSilk = vec3(0.92, 0.94, 0.95);
        vec3 warmGold = vec3(1.00, 0.86, 0.58);
        vec3 col = mix(mistSilk, warmGold, clamp(flow * 0.65 + uPulse * 0.45, 0.0, 1.0));
        col *= (0.94 + 0.24 * rim + uPulse * 0.22);

        float edgeV = smoothstep(0.0, 0.36, vUv.y) * smoothstep(0.0, 0.36, 1.0 - vUv.y);
        float alpha = smoothstep(0.12, 0.34, vUv1.x) * vUv1.x * edgeV * (0.015 + 0.045 * flow + uPulse * 0.35) * uOpacity;
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.32));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/* ============================================================================
   3. ETHEREAL DAWN-CLOUD APPARITION XUANWU SHADER (玄武龟蛇 · 云深半隐 · 虚幻显象)
      Semi-translucent celestial cloud-spirit: body core dissolves softly into
      1612m sunrise sky-haze while backlit golden Fresnel rims & glimpsed
      hexagonal scutes/serpent coils emerge organically through drifting mist.
   ============================================================================ */
export function createXuanwuMonumentMaterial({
  partKind = 0,
  fogColor,
  depthPrePass = false,
}: {
  readonly partKind?: number;
  readonly fogColor?: THREE.Color | null;
  readonly depthPrePass?: boolean;
}): THREE.ShaderMaterial {
  // partKind: 0=carapace, 1=tortoise body/head, 2=coiling serpent, 3=Ruyi cloud throne
  // Two-pass clean depth sorting in the transparent queue:
  // depthPrePass stays transparent:true at renderOrder=3 so all background mountains/clouds
  // (renderOrder <= 2) render first without cutout, while eliminating internal Xuanwu back-face bleed!
  const isSculpture = partKind < 2.5;
  return new THREE.ShaderMaterial({
    transparent: true,
    colorWrite: !depthPrePass,
    depthWrite: depthPrePass,
    depthFunc: !depthPrePass && isSculpture ? THREE.LessEqualDepth : THREE.LessDepth,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uStrength: { value: 0 },
      uInspectMix: { value: 0 },
      uPartKind: { value: partKind },
      uDepthOnly: { value: depthPrePass ? 1.0 : 0.0 },
      uSunDir: { value: new THREE.Vector3(0.2, 0.52, -0.83).normalize() },
      uFogColor: { value: fogColor ? fogColor.clone() : new THREE.Color(0xd7c7b7) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute vec2 uv1;
      uniform float uTime;
      uniform float uPartKind;
      varying vec3 vColor;
      varying vec2 vUv;
      varying vec2 vUv1;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;

      void main() {
        vColor = color;
        vUv = uv;
        vUv1 = uv1;
        vec3 p = position;

        if (uPartKind > 2.5) {
          p.y += sin(uTime * 0.55 + p.x * 0.45) * 0.09;
          p.x += cos(uTime * 0.38 + p.z * 0.50) * 0.07;
        } else if (uPartKind > 1.5) {
          // Gentle ethereal drifting undulation along the upper serpent coils & head
          float upperFlex = smoothstep(1.65, 3.65, p.y);
          p.x += sin(uTime * 0.92 - p.y * 0.85) * 0.14 * upperFlex;
          p.y += cos(uTime * 0.72 + p.x * 0.65) * 0.075 * upperFlex;
          p.z += sin(uTime * 0.80 + 1.1) * 0.09 * upperFlex;
        } else {
          // Deep slow celestial breath across the monumental 3D tortoise carapace
          p.y += sin(uTime * 0.60) * 0.048 * smoothstep(-0.2, 1.8, p.y);
        }

        vLocalPos = p;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uReveal;
      uniform float uStrength;
      uniform float uInspectMix;
      uniform float uPartKind;
      uniform float uDepthOnly;
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      varying vec3 vColor;
      varying vec2 vUv;
      varying vec2 vUv1;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      ${GLSL_NOISE_CHUNK}

      void main() {
        // Retire the low-poly Cloud_Throne side pillows (partKind=3) — living volumetric xuanwuVeils cradle the lower coils instead!
        if (uPartKind > 2.5 || uStrength < 0.008 || uReveal < 0.008) discard;

        // Fast-path depth pre-pass: single-octave 3D noise cuts depth-pass ALU by 75% before full shading!
        float hNorm = clamp((vLocalPos.y + 0.65) / 4.85, 0.0, 1.0);
        if (uDepthOnly > 0.5) {
          float fastCloud = ipNoise3(vLocalPos * 0.42 + vec3(-uTime * 0.13, uTime * 0.038, uTime * 0.048));
          float fastSilField = hNorm * 0.14 + (1.0 - fastCloud) * 0.16;
          float fastSil = smoothstep(fastSilField - 0.18, fastSilField + 0.24, uReveal * 1.65) * smoothstep(0.0, 0.10, uReveal);
          float fastSubLo = mix(0.02, -0.72, uInspectMix);
          float fastSubHi = mix(1.36, 0.24, uInspectMix);
          float fastSub = smoothstep(fastSubLo, fastSubHi, vLocalPos.y + (fastCloud - 0.48) * mix(0.76, 0.22, uInspectMix));
          if (fastSub * fastSil * uStrength < 0.03) discard;
          gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
          return;
        }

        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L_back = normalize(uSunDir);
        vec3 L_top = normalize(vec3(-0.18, 0.86, 0.42));

        float ao = clamp(vUv1.x, 0.12, 1.0);
        float ridge = clamp(vUv1.y, 0.0, 1.0);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        // Sculptural celestial Fresnel rim: gossamer cool-silver silhouette in Shot A -> Xuan-indigo gilded bronze in Shot B
        float fresnel = pow(1.0 - ndv, 2.25);
        float rimSharp = pow(1.0 - ndv, 3.6);

        // Living 3D drifting mountain-cloud density field weaving softly across tortoise shell & serpent coils
        float cloudWisp = ipFbm3Fast(vLocalPos * 0.40 + vec3(-uTime * 0.13, uTime * 0.038, uTime * 0.048));
        float fineMist = ipFbm3Fast(vLocalPos * 0.92 + vec3(uTime * 0.07, -uTime * 0.04, uTime * 0.03));
        float cloudMix = cloudWisp * 0.68 + fineMist * 0.32;

        // Two-stage ethereal-to-sculptural condensation ("先虚后实 · 云深半藏"):
        // 1) silWave (p=0.82..0.86, uReveal~0.46): ethereal gossamer cool-silver tortoise & serpent silhouette in starry sky
        // 2) solidEase (p=0.92..0.97, uReveal->1.0): condenses into half-veiled Xuan-indigo & sunrise-gold 3D monument!
        float silField = hNorm * 0.14 + (1.0 - cloudWisp) * 0.16;
        float silWave = smoothstep(silField - 0.18, silField + 0.24, uReveal * 1.65) * smoothstep(0.0, 0.10, uReveal);
        if (silWave < 0.008) discard;
        float solidRaw = clamp((uReveal - (0.52 + hNorm * 0.08 + (1.0 - cloudWisp) * 0.10)) / 0.36, 0.0, 1.0);
        float solidEase = solidRaw * solidRaw * (3.0 - 2.0 * solidRaw);

        // Softly submerge lower tortoise base into drifting alpine cloud veils above the Golden Hall ridge (drops low on direct inspect)
        float subLo = mix(0.02, -0.72, uInspectMix);
        float subHi = mix(1.36, 0.24, uInspectMix);
        float submergeY = smoothstep(subLo, subHi, vLocalPos.y + (cloudMix - 0.48) * mix(0.76, 0.22, uInspectMix));

        // Emphasize BOTH facing divine heads (Tortoise head near x=-3.3, y=2.2 & Serpent crest near x=-1.0, y=3.2)
        float headBeacon = smoothstep(1.45, 2.55, vLocalPos.y) * (1.0 - smoothstep(1.8, 3.8, vLocalPos.x));
        float cloudCutBase = mix(0.52, 0.84, uInspectMix);
        float cloudCut = cloudCutBase + (1.0 - cloudCutBase) * smoothstep(0.16, 0.84, cloudMix + headBeacon * 0.24 + ridge * 0.22);

        // Dual-phase Wudang Xuanwu Palette:
        // Phase 1 (Cool Star-Abyss): ethereal cloud-dissolved silver-indigo silhouette (云气初凝 · 若隐若现)
        // Phase 2 (Molten Sunrise): deep Song Xuan-indigo ink-bronze core + crisp 24K sunrise-gold bevels & drifting dawn mist
        vec3 twilightMist = mix(uFogColor * 0.92, vec3(0.52, 0.66, 0.84), 0.42);
        vec3 twilightRim  = vec3(0.84, 0.92, 1.00);
        vec3 dawnMist     = mix(uFogColor * 0.82, vec3(0.72, 0.54, 0.40), 0.36);
        vec3 skyMist      = mix(twilightMist, dawnMist, smoothstep(0.10, 0.88, solidEase));

        vec3 deepCloud = vec3(0.011, 0.020, 0.044);   // Deep Song Xuan-indigo ink-bronze shadow core
        vec3 mistyJade = vec3(0.052, 0.088, 0.138);   // Song celadon-indigo midtone for dignified contrast against bright sunrise sky
        vec3 dawnGold  = vec3(1.14, 0.74, 0.24);      // Burnished sunrise gold kissing scute ridges & serpent spine
        vec3 palePeach = vec3(0.92, 0.72, 0.42);      // Restrained warm dawn rim halo (never bleaches carapace white!)

        float topDiff = clamp(dot(N, L_top) * 0.5 + 0.5, 0.0, 1.0);
        float keyDiff = clamp(dot(N, normalize(vec3(-0.35, 0.72, 0.60))) * 0.5 + 0.5, 0.0, 1.0);
        float backGlow = pow(clamp(dot(N, L_back) * 0.5 + 0.5, 0.0, 1.0), 1.55);
        float maxAlpha = mix(0.84, 0.96, uInspectMix);

        vec3 spiritCore = mix(deepCloud, mistyJade, smoothstep(0.18, 0.88, topDiff * 0.36 + keyDiff * 0.32 + ao * 0.32));
        spiritCore = mix(spiritCore, vColor * (0.58 + 0.34 * keyDiff), (0.48 + 0.20 * uInspectMix) * (0.28 + 0.72 * ao));
        spiritCore *= mix(0.34, 1.04, ao);

        // Preserve mystical cloud-haze immersion in vista while keeping deep Song Xuan-indigo sculptural contrast at sunrise & inspect
        float hazeBase = mix(0.11, 0.02, uInspectMix) * (1.0 - 0.54 * headBeacon) * (1.0 - 0.46 * ridge);
        float hazeMix = mix(0.80, hazeBase, solidEase);
        vec3 col = mix(spiritCore, skyMist, hazeMix);

        // Phase 1 delicate cloud-silver rim & carved filigree vs Phase 2 molten sunrise gold bevels
        float crispRidge = pow(ridge, 1.50);
        float goldMask = clamp(fresnel * (0.28 + 0.64 * crispRidge) + rimSharp * 0.56 + backGlow * crispRidge * 0.38 + crispRidge * 0.36, 0.0, 1.0);
        vec3 rimAccent = mix(twilightRim, dawnGold, smoothstep(0.16, 0.84, solidEase));
        col = mix(col, rimAccent, goldMask * mix(0.36, 0.72 + 0.10 * uInspectMix, solidEase));
        col += mix(twilightRim * 0.52, palePeach * 0.62, solidEase) * rimSharp * (0.24 + 0.22 * crispRidge);

        // Organic mist-woven silhouette glow while ethereal in Star-Abyss (modulated by 3D cloud noise so edges breathe like living vapor!)
        float mistEdgeMod = 0.42 + 0.58 * smoothstep(0.18, 0.84, cloudMix);
        float ghostRim = (fresnel * 0.44 + rimSharp * 0.38 + crispRidge * 0.24) * mistEdgeMod * (1.0 - solidEase) * silWave;
        col += mix(twilightMist * 1.08, twilightRim, 0.56) * ghostRim * 0.42;

        // Gradual condensation: misty vapor-dissolved silhouette (Shot A) -> half-veiled Xuan-indigo & gold cloud-spirit (Shot B) -> full clarity on Inspect
        float vaporFill = (0.04 + 0.14 * smoothstep(0.26, 0.84, cloudMix)) * silWave;
        float solidFill = mix(0.68, 0.90, uInspectMix) * cloudCut;
        float interiorA = mix(vaporFill, solidFill, solidEase);
        float silEdgeA = (fresnel * 0.36 + rimSharp * 0.30 + crispRidge * 0.22 + headBeacon * 0.16) * mistEdgeMod * silWave;
        float solidEdgeA = (fresnel * 0.26 + crispRidge * 0.26 + headBeacon * 0.20) * (0.80 + 0.20 * cloudCut);
        float edgeA = mix(silEdgeA, solidEdgeA, solidEase);
        float alpha = clamp(interiorA + edgeA, 0.0, maxAlpha) * submergeY;

        // Gentle warm mist luminescence while condensing from star-mist into sunrise monument
        float condenseGlow = sin(clamp(solidRaw, 0.0, 1.0) * 3.14159) * (1.0 - smoothstep(0.82, 1.0, solidRaw));
        col += dawnGold * condenseGlow * fresnel * 0.30;

        alpha *= silWave * uStrength;
        if (alpha < 0.008) discard;

        gl_FragColor = vec4(col, clamp(alpha, 0.0, maxAlpha));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/* ============================================================================
   3B. FOREGROUND DRIFTING DAWN-CLOUD VEIL PLANES (前景穿行晨岚云幕 · 遮掩龟蛇半身)
   Layered between Golden Hall roof & Xuanwu so the divine apparition truly
   hides inside living rolling 1612m mountain clouds!
   ============================================================================ */
export function createXuanwuMistVeilMaterial({
  fogColor,
  seed = 0.0,
}: {
  readonly fogColor?: THREE.Color | null;
  readonly seed?: number;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uWarmMix: { value: 0 },
      uSeed: { value: seed },
      uFogColor: { value: fogColor ? fogColor.clone() : new THREE.Color(0xd7c7b7) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uWarmMix;
      uniform float uSeed;
      uniform vec3 uFogColor;
      varying vec2 vUv;
      ${GLSL_NOISE_CHUNK}

      void main() {
        if (uOpacity < 0.006) discard;
        // Ultra-soft feather-out oval vignette (ZERO straight card or diagonal cutoff lines!)
        vec2 c = (vUv - 0.5) * 2.0;
        float r2 = dot(c * vec2(1.06, 1.32), c * vec2(1.06, 1.32));
        float env = pow(max(1.0 - smoothstep(0.06, 0.92, r2), 0.0001), 1.65);
        if (env < 0.008) discard;

        // Billowing multi-octave feathered cumulus wisps weaving seamlessly across Xuanwu's base & coils!
        vec2 swirlUv = vUv + vec2(sin(vUv.y * 5.2 + uTime * 0.24 + uSeed) * 0.045, cos(vUv.x * 4.4 - uTime * 0.18) * 0.032);
        vec3 p1 = vec3(swirlUv.x * 4.2 - uTime * (0.048 + uSeed * 0.008) + uSeed * 3.7, swirlUv.y * 3.0 + uSeed, uTime * 0.015);
        float c1 = ipFbm3Fast(p1);
        float c2 = ipFbm3Fast(p1 * 2.15 + vec3(3.2, -1.7, 0.8));
        float cloud = c1 * 0.66 + c2 * 0.34;
        float puff = smoothstep(0.26, 0.82, cloud) * env;

        // Dual-phase alpine mist veil: Shot A cool moonlit silver-blue mist -> Shot B soft warm dawn cumulus (restrained luminance so Xuanwu never bleaches!)
        vec3 bellyCol = mix(mix(uFogColor * 0.72, vec3(0.22, 0.30, 0.46), 0.45), vec3(0.24, 0.20, 0.28), uWarmMix);
        vec3 midTone  = mix(mix(uFogColor * 0.96, vec3(0.46, 0.58, 0.76), 0.42), vec3(0.62, 0.46, 0.36), uWarmMix);
        vec3 crestCol = mix(vec3(0.72, 0.80, 0.92), vec3(0.86, 0.66, 0.44), uWarmMix);
        float lit = smoothstep(0.14, 0.88, (1.0 - vUv.y * 0.42) * 0.42 + cloud * 0.58);
        vec3 col = mix(bellyCol, midTone, smoothstep(0.10, 0.58, lit));
        col = mix(col, crestCol, smoothstep(0.52, 0.95, lit));

        float a = puff * uOpacity;
        if (a < 0.008) discard;
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.38));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
