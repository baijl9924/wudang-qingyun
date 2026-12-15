import * as THREE from 'three';
import { createPointLightPool, type PointLightPool } from './point-light-pool';

/**
 * Sanctuary Sky Dome & Lighting Rig:
 *  - Morning HemisphereLight, dirty-triggered shadow-casting sun DirectionalLight,
 *    artifact SpotLight, and 4-slot PointLightPool.
 *  - 360° photographic cloud sky dome transitioning cleanly across Mao morning,
 *    Act 4 pre-dawn star abyss, and Tianzhu golden sunrise climax.
 */

export type SkyDomeTexLoader = (
  url: string,
  isSRGB?: boolean,
  repeatX?: number,
  repeatY?: number,
) => THREE.Texture;

export type SkyDomeUniforms = {
  [uniform: string]: THREE.IUniform;
  uSkyMorning: THREE.IUniform<THREE.Texture>;
  uSkyHero: THREE.IUniform<THREE.Texture>;
  uSkyDawn: THREE.IUniform<THREE.Texture>;
  uTime: THREE.IUniform<number>;
  uMorningMix: THREE.IUniform<number>;
  uDawnMix: THREE.IUniform<number>;
  uRimWarm: THREE.IUniform<number>;
  uColdMist: THREE.IUniform<number>;
  uFogColor: THREE.IUniform<THREE.Color>;
};

export type SkyDomeShaderMaterial = THREE.ShaderMaterial & {
  uniforms: SkyDomeUniforms;
};

export interface SanctuarySkyAndLighting {
  readonly hemiLight: THREE.HemisphereLight;
  readonly dirLight: THREE.DirectionalLight;
  readonly artifactSpot: THREE.SpotLight;
  readonly pointLightPool: PointLightPool;
  readonly skyMorningTex: THREE.Texture;
  readonly skyDawnTex: THREE.Texture;
  readonly cloudPuffTexs: THREE.Texture[];
  readonly cloudSeaRealTex: THREE.Texture;
  readonly skyDomeMat: SkyDomeShaderMaterial;
  readonly skyDome: THREE.Mesh;
}

export function createSanctuarySkyAndLighting({
  scene,
  loadTex,
  fogAct1,
  isMobile,
}: {
  readonly scene: THREE.Scene;
  readonly loadTex: SkyDomeTexLoader;
  readonly fogAct1: THREE.Color;
  readonly isMobile: boolean;
}): SanctuarySkyAndLighting {
  // Fresh Song-painting morning hemisphere (warm sunlit cream sky + neutral warm stone ground bounce)
  const hemiLight = new THREE.HemisphereLight(0xfff2dc, 0x8b7e6e, 1.22);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xffe0a8, 3.05);
  dirLight.position.set(-28, 13, 8);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
  dirLight.shadow.camera.near = 2;
  dirLight.shadow.camera.far = 104;
  dirLight.shadow.camera.left = -26;
  dirLight.shadow.camera.right = 26;
  dirLight.shadow.camera.top = 26;
  dirLight.shadow.camera.bottom = -26;
  dirLight.shadow.bias = -0.00038;
  dirLight.shadow.normalBias = 0.02;
  dirLight.shadow.radius = 2.4;
  dirLight.shadow.autoUpdate = false;
  dirLight.shadow.needsUpdate = true;
  scene.add(dirLight);
  scene.add(dirLight.target);

  const artifactSpot = new THREE.SpotLight(0xffe9c2, 24, 18, Math.PI / 4, 0.65, 1.4);
  artifactSpot.position.set(-1.5, 3.8, -41.6);
  artifactSpot.target.position.set(-2.35, 1.45, -43.2);
  artifactSpot.castShadow = true;
  artifactSpot.shadow.mapSize.set(512, 512);
  artifactSpot.shadow.bias = -0.0012;
  artifactSpot.shadow.autoUpdate = false;
  artifactSpot.shadow.needsUpdate = true;
  scene.add(artifactSpot, artifactSpot.target);

  const pointLightPool = createPointLightPool(scene, 4);

  // Real CC0 Poly Haven Pure Skies 360° Photographic Cloud Domes + High-Res Morning Cumulus Hero Sky Plate
  const skyMorningTex = loadTex('/real_v7/skies/sky_morning_clouds.webp', true);
  skyMorningTex.wrapS = THREE.RepeatWrapping;
  skyMorningTex.wrapT = THREE.ClampToEdgeWrapping;
  const skyHeroMorningTex = loadTex('/real_v7/skies/wudang_morning_sky.webp', true);
  skyHeroMorningTex.wrapS = THREE.ClampToEdgeWrapping;
  skyHeroMorningTex.wrapT = THREE.ClampToEdgeWrapping;
  const skyDawnTex = loadTex('/real_v7/skies/sky_summit_dawn.webp', true);
  skyDawnTex.wrapS = THREE.RepeatWrapping;
  skyDawnTex.wrapT = THREE.ClampToEdgeWrapping;
  const cloudPuffTexs = [1, 2, 3, 4].map((i) =>
    loadTex(`/real_v7/skies/cloud_puff_${i}.webp`, true),
  );
  const cloudSeaRealTex = loadTex('/real_v7/skies/cloud_sea_real.webp', true, 1, 1);
  cloudSeaRealTex.wrapS = THREE.RepeatWrapping;
  cloudSeaRealTex.wrapT = THREE.RepeatWrapping;

  const skyDomeUniforms: SkyDomeUniforms = {
    uSkyMorning: { value: skyMorningTex },
    uSkyHero: { value: skyHeroMorningTex },
    uSkyDawn: { value: skyDawnTex },
    uTime: { value: 0.0 },
    uMorningMix: { value: 0.0 },
    uDawnMix: { value: 0.0 },
    uRimWarm: { value: 0.0 },
    uColdMist: { value: 0.0 },
    uFogColor: { value: fogAct1.clone() },
  };

  const skyDomeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyDomeUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vDir;
      void main() {
        vUv = uv;
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSkyMorning;
      uniform sampler2D uSkyHero;
      uniform sampler2D uSkyDawn;
      uniform float uTime;
      uniform float uMorningMix;
      uniform float uDawnMix;
      uniform float uRimWarm;
      uniform float uColdMist;
      uniform vec3 uFogColor;
      varying vec2 vUv;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        float maoMask = (1.0 - uMorningMix) * (1.0 - uDawnMix);
        vec2 suvMorn = vec2(fract(vUv.x - 0.08 + uTime * 0.0014), clamp(vUv.y, 0.01, 0.99));
        vec3 cMornPhoto = texture2D(uSkyMorning, suvMorn).rgb;

        // Ultra-crisp 2K DSLR sunrise altocumulus sky plate mapped cleanly across both wide Act 4 FOV (53.5°, |az| <= 0.75) and high-pitch Act 2 roofs (el <= 0.68) with ZERO edge-clamp stretching!
        float az = atan(vDir.x, max(-vDir.z, 0.001));
        float el = atan(max(vDir.y, 0.0), max(length(vDir.xz), 0.001));
        vec2 heroUv = vec2(
          clamp(0.50 + az / 1.56 + sin(uTime * 0.012) * 0.003, 0.006, 0.994),
          clamp(0.02 + (el / 0.68) * 0.94, 0.006, 0.994)
        );
        vec3 heroSky = texture2D(uSkyHero, heroUv).rgb;
        float heroElFade = 1.0 - smoothstep(0.46, 0.64, el);
        float heroAzFade = 1.0 - smoothstep(0.56, 0.74, abs(az));
        float sunSide = clamp(-vDir.x * 0.72 - vDir.z * 0.68, 0.0, 1.0);
        // Crisp sunlit silver-white morning clouds in Shot A against clear morning cerulean blue, transitioning to champagne-ivory & dusty-periwinkle dawn in Shot B!
        float heroLuma = dot(heroSky, vec3(0.299, 0.587, 0.114));
        float cloudMask = smoothstep(0.42, 0.78, heroLuma);
        float shotASky = smoothstep(-13.2, -5.2, cameraPosition.z);
        vec3 ivoryCloud = mix(vec3(heroLuma) * vec3(1.00, 1.00, 1.00), heroSky, mix(0.32, 0.06, shotASky));
        vec3 balancedHero = mix(heroSky, ivoryCloud, cloudMask * maoMask * mix(0.84, 0.98, shotASky));
        // Crisp backlit silver-white altocumulus morning clouds contrasting cleanly against deeper clear cerulean upper-right sky!
        float urBlueMask = smoothstep(-0.08, 0.40, vDir.x) * smoothstep(0.08, 0.42, h) * maoMask * (1.0 - cloudMask * 0.78);
        vec3 airyPowderSky = mix(vec3(heroLuma) * vec3(0.84, 0.98, 1.16), balancedHero, 0.46) + vec3(0.08, 0.15, 0.25);
        vec3 crispSky = mix(balancedHero, airyPowderSky, urBlueMask * 0.86);
        float cloudPop = smoothstep(0.38, 0.82, heroLuma);
        crispSky = mix(crispSky, crispSky * vec3(1.18, 1.18, 1.16) + vec3(0.18, 0.18, 0.17), cloudPop * maoMask * mix(0.58, 0.78, shotASky));
        float forwardBlend = smoothstep(-0.26, 0.22, -vDir.z) * heroElFade * heroAzFade;
        vec3 fallbackSky = mix(vec3(0.88, 0.88, 0.87), vec3(0.48, 0.64, 0.82), smoothstep(0.08, 0.58, h));
        vec3 cMorn = mix(mix(cMornPhoto, fallbackSky, 0.56), crispSky, forwardBlend * (1.0 - uMorningMix * 0.22));

        // Act 4 Tianzhu Summit Pre-Dawn Star-Abyss Prelude (p=0.855, cameraPosition.z < -184): deep serene midnight-indigo twilight + natural cloud-occluded pinpoint stars + whispered low dawn edge!
        float onSummit = 1.0 - smoothstep(-188.0, -178.0, cameraPosition.z);
        vec3 cMornAct = cMorn;
        if (onSummit > 0.001) {
          vec3 starTwilight = mix(vec3(0.115, 0.175, 0.305), vec3(0.030, 0.062, 0.155), smoothstep(0.02, 0.38, h));
          float twCloud = smoothstep(0.42, 0.84, heroLuma) * forwardBlend;
          starTwilight = mix(starTwilight, vec3(0.165, 0.235, 0.375), twCloud * 0.36);
          float lowWhisper = (1.0 - smoothstep(0.01, 0.11, h)) * smoothstep(0.28, 0.96, max(-vDir.z, 0.0));
          starTwilight += vec3(0.16, 0.11, 0.07) * lowWhisper * 0.42;
          // Crisp sub-pixel pinpoint stars strictly occluded by clouds AND completely vanished once sunrise rises (zero daytime star dots!)
          float starNightMask = 1.0 - smoothstep(0.16, 0.34, uDawnMix);
          if (starNightMask > 0.001) {
            vec2 starGrid = vec2(az * 132.0, el * 132.0);
            vec2 sCell = floor(starGrid);
            vec2 sFract = fract(starGrid) - 0.5;
            float sRand = fract(sin(dot(sCell, vec2(127.1, 311.7))) * 43758.5453);
            float sRand2 = fract(sin(dot(sCell, vec2(269.5, 183.3))) * 43758.5453);
            vec2 sJitter = (vec2(sRand, sRand2) - 0.5) * 0.42;
            float sDist = length(sFract - sJitter);
            float sPin = smoothstep(0.978, 0.998, sRand) * (1.0 - smoothstep(0.018, 0.105, sDist)) * smoothstep(0.08, 0.30, h);
            float sCloudOcc = 1.0 - clamp(twCloud * 1.10, 0.0, 0.94);
            starTwilight += vec3(0.88, 0.93, 1.00) * sPin * sCloudOcc * starNightMask * (0.55 + 0.45 * sRand2);
          }
          cMornAct = mix(cMorn, starTwilight, onSummit);
        }

        // Keep Act 4 Shot A (low uDawnMix) cool & crystalline before exploding smoothly into full sunrise at Shot B (high uDawnMix)!
        float summitDawnCurve = onSummit > 0.5 ? smoothstep(0.22, 0.82, uDawnMix) : uDawnMix;
        vec3 col = cMornAct;
        if (summitDawnCurve > 0.001) {
          vec2 suvDawn = vec2(fract(vUv.x + uTime * 0.0012), clamp(vUv.y, 0.01, 0.99));
          vec3 cDawn = texture2D(uSkyDawn, suvDawn).rgb;
          // High-dynamic-range Act 4 Molten Sunrise Climax (p~0.94): deep steel-indigo upper sky (visible right in the upper 35% of Shot B!) vs fiery backlit plum/apricot-gold cumulus clouds + blazing ridge sunburst & dramatic cloud-occluded volumetric god-rays!
          vec3 dawnBase = pow(max(cDawn, vec3(0.0001)), vec3(0.98, 1.08, 1.18)) * vec3(1.02, 0.84, 0.74);
          vec3 coolZenith = mix(vec3(0.18, 0.25, 0.44), vec3(0.065, 0.135, 0.305), smoothstep(0.09, 0.34, h));
          vec3 warmHorizon = vec3(1.32, 0.62, 0.20);
          vec3 dawnGrad = mix(warmHorizon, coolZenith, smoothstep(0.02, 0.28, h));
          float dCloudBillow = smoothstep(0.28, 0.78, heroLuma);
          float dCloudRim = smoothstep(0.44, 0.84, heroLuma) * (1.0 - smoothstep(0.12, 0.40, h));
          vec3 dCloudDark = mix(vec3(0.14, 0.16, 0.30), vec3(0.32, 0.22, 0.34), smoothstep(0.04, 0.26, h));
          vec3 dCloudLit = mix(vec3(1.18, 0.56, 0.20), vec3(1.54, 0.94, 0.36), dCloudRim);
          vec3 dawnClouds = mix(dawnGrad, mix(dCloudDark, dCloudLit, dCloudBillow), forwardBlend * 0.84);
          // Blazing golden solar starburst perched directly behind Tianzhu Golden Hall ridge + rich asymmetric cloud-occluded volumetric crepuscular light shafts piercing into the deep steel-indigo upper sky!
          vec3 sunCoreDir = normalize(vec3(0.0, 0.138, -1.0));
          float sunCos = max(dot(normalize(vDir), sunCoreDir), 0.0);
          float sunCore = pow(max(sunCos, 0.0001), 90.0) * 1.35 + pow(max(sunCos, 0.0001), 24.0) * 0.58 + pow(max(sunCos, 0.0001), 6.0) * 0.18;
          float rayAng = atan(vDir.y - 0.132, vDir.x);
          float shaftA = smoothstep(0.16, 0.94, 0.5 + 0.5 * cos(rayAng * 5.0 - 0.42 + sin(rayAng * 2.0) * 0.72));
          float shaftB = smoothstep(0.30, 0.96, 0.5 + 0.5 * cos(rayAng * 9.0 + 1.18));
          float shaftC = smoothstep(0.42, 0.98, 0.5 + 0.5 * cos(rayAng * 13.0 - 0.75));
          float cloudGap = 0.26 + 0.74 * (1.0 - clamp(dCloudBillow * 0.74, 0.0, 0.74));
          float rayMask = smoothstep(0.46, 0.96, sunCos) * smoothstep(0.03, 0.24, h) * (1.0 - smoothstep(0.36, 0.62, h));
          float organicRays = (shaftA * 0.52 + shaftB * 0.32 + shaftC * 0.16) * cloudGap * rayMask;
          vec3 cDawnRich = mix(dawnBase, dawnClouds, 0.90)
                         + vec3(1.48, 0.82, 0.24) * sunCore
                         + vec3(1.36, 0.82, 0.30) * organicRays * 0.72;
          col = mix(cMornAct, cDawnRich, summitDawnCurve);
        }

        // Luminous airy morning ivory-champagne horizon radiance
        float maoH = (h - 0.18) / 0.30;
        float maoSunGlow = (sunSide * sunSide * 0.84 + max(-vDir.z, 0.0) * 0.16) * exp(-(maoH * maoH)) * maoMask;
        col += mix(vec3(0.18, 0.15, 0.11), vec3(0.24, 0.23, 0.20), shotASky) * maoSunGlow;

        // Eliminate equirectangular zenith-pole pinch with clear serene zenith matching each act's mood
        float poleFade = smoothstep(0.78, 0.97, abs(vDir.y));
        vec3 zenithBase = mix(vec3(0.46, 0.62, 0.78), vec3(0.030, 0.062, 0.155), onSummit);
        vec3 zenithCol = mix(zenithBase, vec3(0.065, 0.135, 0.305), summitDawnCurve);
        col = mix(col, zenithCol, poleFade);

        // Minimal low horizon haze so crisp photographed cumulus clouds stay 100% razor-sharp!
        float horArg = vDir.y / 0.065;
        float horBand = exp(-(horArg * horArg));
        float sunAhead = max(-vDir.z, 0.0);
        float seamArg = (vDir.y - 0.14) / 0.11;
        float seamMask = sunAhead * sunAhead * sunAhead * exp(-(seamArg * seamArg));
        vec3 maoHorCol = vec3(0.92, 0.85, 0.74);
        vec3 baseHorMist = mix(mix(maoHorCol, vec3(0.46, 0.58, 0.69), uMorningMix), vec3(0.115, 0.175, 0.305), onSummit);
        vec3 horMist = mix(baseHorMist, vec3(0.88, 0.56, 0.28), max(summitDawnCurve, uRimWarm * sunAhead * 0.45));
        col = mix(col, horMist, horBand * mix(0.18, 0.34, max(summitDawnCurve, uRimWarm * 0.35)));
        col = mix(col, uFogColor, uColdMist * (0.86 - 0.24 * smoothstep(0.10, 0.65, h)));

        // Stage 2-4 golden horizon seam -> low-horizon dawn bloom behind Golden Hall (strictly low h < 0.24 so deep steel-blue upper sky NEVER washes to milky peach!)
        float rimSeam = seamMask * uRimWarm * (1.0 - summitDawnCurve * 0.65) * (1.0 - onSummit * 0.65);
        float dawnBloom = sunAhead * sunAhead * (1.0 - smoothstep(0.0, 0.24, h)) * summitDawnCurve;
        col += vec3(0.36, 0.21, 0.06) * rimSeam + vec3(0.24, 0.12, 0.03) * dawnBloom;

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }) as SkyDomeShaderMaterial;

  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(240, 32, 20), skyDomeMat);
  skyDome.position.set(0, 6, -45);
  scene.add(skyDome);

  return {
    hemiLight,
    dirLight,
    artifactSpot,
    pointLightPool,
    skyMorningTex,
    skyDawnTex,
    cloudPuffTexs,
    cloudSeaRealTex,
    skyDomeMat,
    skyDome,
  };
}
