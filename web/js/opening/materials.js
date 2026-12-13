import * as THREE from 'three';
import { WINDOWS } from './scene-data.js?v=11';

export function createOpeningMaterials({ scene, loadTex, fogAct1, maxAniso, isMobile }) {
/* ============================================================================
   5. SCULPTURAL MING ARCHITECTURE + REAL PBR BUMP RELIEF & SDF
   ============================================================================ */
const plasterDiff = loadTex('/pbr/painted_plaster_wall_diff.jpg', true, 1, 1);
plasterDiff.wrapS = plasterDiff.wrapT = THREE.RepeatWrapping;
const plasterNor = loadTex('/pbr/painted_plaster_wall_nor.jpg', false, 1, 1);
plasterNor.wrapS = plasterNor.wrapT = THREE.RepeatWrapping;
const plasterRough = loadTex('/pbr/painted_plaster_wall_rough.jpg', false, 1, 1);
plasterRough.wrapS = plasterRough.wrapT = THREE.RepeatWrapping;

// Procedural Authentic Ming Chiseled Wudang Bluestone Flagstone PBR Maps (replaces beach pebbles!)
function makeBluestoneMaps() {
  const S = isMobile ? 256 : 384;
  const hBuf = new Float32Array(S * S);
  const diffCv = document.createElement('canvas');
  const norCv = document.createElement('canvas');
  const rghCv = document.createElement('canvas');
  diffCv.width = norCv.width = rghCv.width = S;
  diffCv.height = norCv.height = rghCv.height = S;
  const dCtx = diffCv.getContext('2d');
  const nCtx = norCv.getContext('2d');
  const rCtx = rghCv.getContext('2d');
  const dImg = dCtx.createImageData(S, S);
  const nImg = nCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);

  const hash2 = (x, y) => {
    let h = Math.imul((x * 1024) | 0, 374761393) ^ Math.imul((y * 1024) | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) * 2.3283064365386963e-10;
  };
  const vnoise = (x, y, p) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash2(((ix % p) + p) % p, ((iy % p) + p) % p);
    const b = hash2((((ix + 1) % p) + p) % p, ((iy % p) + p) % p);
    const c = hash2(((ix % p) + p) % p, (((iy + 1) % p) + p) % p);
    const d = hash2((((ix + 1) % p) + p) % p, (((iy + 1) % p) + p) % p);
    return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uy;
  };

  const rows = 4, cols = 2;
  for (let y = 0; y < S; y++) {
    const v = y / S;
    const rowIdx = Math.floor(v * rows);
    const rowF = (v * rows) - rowIdx;
    const stagger = (rowIdx % 2) * 0.5;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const uStag = (u * cols + stagger) % cols;
      const colIdx = Math.floor(uStag);
      const colF = uStag - colIdx;

      const blockSeed = hash2(colIdx + rowIdx * 7.3, rowIdx * 13.7);
      const jv = Math.min(rowF, 1 - rowF) * rows;
      const jh = Math.min(colF, 1 - colF) * cols;
      const joint = Math.min(1, Math.min(jv, jh) / 0.042);
      const bevel = joint * joint * (3 - 2 * joint);

      // Authentic Ming hand-dressed parallel stone chisel tooling + mineral micro-grain
      const macro = vnoise(u * 8, v * 8, 8) * 0.55 + vnoise(u * 20, v * 20, 20) * 0.30 + vnoise(u * 48, v * 48, 48) * 0.15;
      const chisel = Math.sin((u * 96 + v * 28 + blockSeed * 9.0) * Math.PI * 2) * 0.5 + 0.5;
      const vein = Math.pow(Math.max(0, 1 - Math.abs(vnoise(u * 10 + 3, v * 10 + 1, 10) - 0.5) * 9.0), 2.0);

      const h = bevel * (0.64 + 0.22 * macro + 0.08 * chisel + 0.06 * blockSeed) + (1 - bevel) * 0.08;
      hBuf[y * S + x] = h;

      const idx = (y * S + x) * 4;
      const baseTone = 0.72 + (blockSeed - 0.5) * 0.14 + (macro - 0.5) * 0.18 + (chisel - 0.5) * 0.04;
      const jointDark = 0.42 + 0.58 * bevel;
      const r = Math.min(255, Math.max(0, Math.round((134 * baseTone + vein * 34) * jointDark)));
      const g = Math.min(255, Math.max(0, Math.round((146 * baseTone + vein * 36) * jointDark)));
      const b = Math.min(255, Math.max(0, Math.round((158 * baseTone + vein * 32) * jointDark)));
      dImg.data[idx] = r; dImg.data[idx + 1] = g; dImg.data[idx + 2] = b; dImg.data[idx + 3] = 255;

      const roughVal = Math.min(255, Math.max(80, Math.round((0.88 - bevel * 0.30 + (0.5 - macro) * 0.18) * 255)));
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = roughVal; rImg.data[idx + 3] = 255;
    }
  }
  const strength = 4.2;
  for (let y = 0; y < S; y++) {
    const ym = (y - 1 + S) % S, yp = (y + 1) % S;
    for (let x = 0; x < S; x++) {
      const xm = (x - 1 + S) % S, xp = (x + 1) % S;
      const dx = (hBuf[y * S + xp] - hBuf[y * S + xm]) * strength;
      const dy = (hBuf[yp * S + x] - hBuf[ym * S + x]) * strength;
      const inv = 1 / Math.hypot(-dx, -dy, 1.0);
      const idx = (y * S + x) * 4;
      nImg.data[idx]     = Math.round(((-dx * inv) * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round(((-dy * inv) * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round(((1.0 * inv) * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  dCtx.putImageData(dImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const mk = (cv, srgb) => {
    const t = new THREE.CanvasTexture(cv);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = maxAniso;
    return t;
  };
  return { diff: mk(diffCv, true), nor: mk(norCv, false), rough: mk(rghCv, false) };
}

// Procedural Authentic Ming Glazed Cylindrical Barrel Tile PBR Maps
// palette: 'peacock' (紫霄孔雀蓝筒瓦/板瓦) | 'emerald' (太子坡九曲红墙翠绿琉璃瓦)
function makeGlazedTileMaps(palette = 'peacock') {
  const S = isMobile ? 256 : 384;
  const hBuf = new Float32Array(S * S);
  const diffCv = document.createElement('canvas');
  const norCv = document.createElement('canvas');
  const rghCv = document.createElement('canvas');
  diffCv.width = norCv.width = rghCv.width = S;
  diffCv.height = norCv.height = rghCv.height = S;
  const dCtx = diffCv.getContext('2d');
  const nCtx = norCv.getContext('2d');
  const rCtx = rghCv.getContext('2d');
  const dImg = dCtx.createImageData(S, S);
  const nImg = nCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);

  const flutes = 10;  // 10 semicircular barrel-tile flutes across UV.x
  const courses = 6;  // 6 stepped tile overlap joints along UV.y
  const isEmerald = palette === 'emerald';
  // Precompute 1D x-profile (eliminates per-pixel sqrt/pow inside 2D loop)
  const barrelHArr = new Float32Array(S);
  const crownGlowArr = new Float32Array(S);
  const fIdxArr = new Int16Array(S);
  const uMicroArr = new Float32Array(S);
  for (let x = 0; x < S; x++) {
    const u = x / S;
    const fIdx = Math.floor(u * flutes);
    const fF = (u * flutes) - fIdx;
    const distRidge = Math.abs(fF - 0.5) * 2.0;
    let barrelH;
    if (distRidge < 0.52) {
      const t = distRidge / 0.52;
      barrelH = 0.32 + 0.68 * Math.sqrt(Math.max(0, 1 - t * t));
    } else {
      const t = (distRidge - 0.52) / 0.48;
      barrelH = 0.12 + 0.20 * (1 - Math.sin(t * Math.PI));
    }
    barrelHArr[x] = barrelH;
    crownGlowArr[x] = Math.pow(Math.max(0, barrelH), 1.40);
    fIdxArr[x] = fIdx;
    uMicroArr[x] = u * 42 * Math.PI * 2;
  }
  const kilnGrid = new Float32Array(flutes * courses);
  for (let c = 0; c < courses; c++) {
    for (let f = 0; f < flutes; f++) {
      kilnGrid[c * flutes + f] = Math.sin(f * 4.7 + c * 7.3) * 0.5 + 0.5;
    }
  }
  for (let y = 0; y < S; y++) {
    const v = y / S;
    const cIdx = Math.floor(v * courses);
    const cF = (v * courses) - cIdx;
    const stepLip = Math.min(1, cF / 0.14);
    const lapHeight = (0.18 * (1 - cF)) * stepLip;
    const lapAO = 0.62 + 0.38 * Math.min(1, cF / 0.22);
    const vMicro = v * 36 * Math.PI * 2;
    const kilnRowOff = cIdx * flutes;
    const rowBase = y * S;

    for (let x = 0; x < S; x++) {
      const barrelH = barrelHArr[x];
      const crownGlow = crownGlowArr[x];
      const kilnVar = kilnGrid[kilnRowOff + fIdxArr[x]];
      const glazeMicro = Math.sin(uMicroArr[x] + vMicro) * 0.015;
      const h = barrelH * 0.82 + lapHeight + glazeMicro;
      hBuf[rowBase + x] = h;

      // Authentic kiln-fired Ming Wudang glaze: restrained mineral emerald green (Taizipo) vs peacock blue (Zixiao)
      const idx = (rowBase + x) * 4;
      const r = isEmerald
        ? Math.min(255, Math.max(0, Math.round((13 + crownGlow * 20 + kilnVar * 7) * lapAO)))
        : Math.min(255, Math.max(0, Math.round((10 + crownGlow * 14 + kilnVar * 6) * lapAO)));
      const g = isEmerald
        ? Math.min(255, Math.max(0, Math.round((50 + crownGlow * 58 + kilnVar * 14) * lapAO)))
        : Math.min(255, Math.max(0, Math.round((40 + crownGlow * 44 + kilnVar * 12) * lapAO)));
      const b = isEmerald
        ? Math.min(255, Math.max(0, Math.round((27 + crownGlow * 32 + kilnVar * 8) * lapAO)))
        : Math.min(255, Math.max(0, Math.round((50 + crownGlow * 52 + kilnVar * 10) * lapAO)));
      dImg.data[idx] = r; dImg.data[idx + 1] = g; dImg.data[idx + 2] = b; dImg.data[idx + 3] = 255;

      // Vitrified ceramic glaze on convex crowns (roughness ~0.22), rain-patinated troughs (~0.50)
      const rgh = Math.min(255, Math.max(44, Math.round((0.50 - crownGlow * 0.26 + (1 - lapAO) * 0.16) * 255)));
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rgh; rImg.data[idx + 3] = 255;
    }
  }
  const strength = 5.5;
  for (let y = 0; y < S; y++) {
    const ym = (y - 1 + S) % S, yp = (y + 1) % S;
    for (let x = 0; x < S; x++) {
      const xm = (x - 1 + S) % S, xp = (x + 1) % S;
      const dx = (hBuf[y * S + xp] - hBuf[y * S + xm]) * strength;
      const dy = (hBuf[yp * S + x] - hBuf[ym * S + x]) * strength;
      const inv = 1 / Math.hypot(-dx, -dy, 1.0);
      const idx = (y * S + x) * 4;
      nImg.data[idx]     = Math.round(((-dx * inv) * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round(((-dy * inv) * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round(((1.0 * inv) * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  dCtx.putImageData(dImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const mk = (cv, srgb) => {
    const t = new THREE.CanvasTexture(cv);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = maxAniso;
    return t;
  };
  return { diff: mk(diffCv, true), nor: mk(norCv, false), rough: mk(rghCv, false) };
}

const bluestoneMaps = makeBluestoneMaps();
const stoneDiff = bluestoneMaps.diff;
const stoneNor = bluestoneMaps.nor;
const stoneRough = bluestoneMaps.rough;
const tileMaps = makeGlazedTileMaps('peacock');
const emeraldTileMaps = makeGlazedTileMaps('emerald');

const woodDiff = loadTex('/pbr/wood_table_worn_diff.jpg', true, 1, 1);
woodDiff.wrapS = woodDiff.wrapT = THREE.RepeatWrapping;
const woodNor = loadTex('/pbr/wood_table_worn_nor.jpg', false, 1, 1);
woodNor.wrapS = woodNor.wrapT = THREE.RepeatWrapping;
const woodRough = loadTex('/pbr/wood_table_worn_rough.jpg', false, 1, 1);
woodRough.wrapS = woodRough.wrapT = THREE.RepeatWrapping;

// Pack all active real palace windows (padded to 8, eliminating 6 wasted per-fragment loop iterations!)
const MAX_SPOTS = 8;
const spotPosArr = [];
const spotSizeArr = [];
const spotLiftArr = new Float32Array(MAX_SPOTS);
for (let i = 0; i < MAX_SPOTS; i++) {
  const w = WINDOWS[i];
  if (w) {
    spotPosArr.push(new THREE.Vector4(w.pos[0], w.pos[1], w.pos[2], w.rotY));
    spotSizeArr.push(new THREE.Vector4(w.w * 0.52, w.h * 0.52, Math.cos(w.rotY), Math.sin(w.rotY)));
  } else {
    spotPosArr.push(new THREE.Vector4(0, -999, 0, 0));
    spotSizeArr.push(new THREE.Vector4(0, 0, 0, 0));
  }
}

const curSunDir = new THREE.Vector3(-0.56, 0.58, 0.34).normalize();
const curSunColor = new THREE.Color(1.06, 0.94, 0.78);

function makeArchitecturalMat({ baseColorHex, texMap, norMap, roughMap, uvScale = 0.24, bumpGain = 0.42, isWall = 1.0, spotGain = 1.0, cloudSink = false }) {
  return new THREE.ShaderMaterial({
    lights: true,
    transparent: Boolean(cloudSink),
    depthWrite: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      uMap: { value: texMap },
      uNorMap: { value: norMap },
      uRoughMap: { value: roughMap },
      uBaseColor: { value: new THREE.Color(baseColorHex) },
      uUvScale: { value: uvScale },
      uBumpGain: { value: bumpGain },
      uIsWall: { value: isWall },
      uSpotGain: { value: spotGain },
      uSpotPos: { value: spotPosArr },
      uSpotSize: { value: spotSizeArr },
      uSpotLift: { value: spotLiftArr },
      uSunDir: { value: curSunDir.clone() },
      uSunColor: { value: curSunColor.clone() },
      uFogColor: { value: fogAct1.clone() },
      uFogDensity: { value: 0.0108 },
      uMorningMix: { value: 0.0 },
      uDawnMix: { value: 0.0 },
      uCloudSink: { value: cloudSink ? 1.0 : 0.0 },
      uCloudTime: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <shadowmap_pars_vertex>
      varying vec3 vW;
      varying vec3 vN;
      void main() {
        mat4 wm = modelMatrix;
        #ifdef USE_INSTANCING
          wm = modelMatrix * instanceMatrix;
        #endif
        vec4 wp = wm * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(transpose(inverse(mat3(wm))) * normal);
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
          #pragma unroll_loop_start
          for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
            vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * ( wp + vec4( vN * directionalLightShadows[ i ].shadowNormalBias, 0.0 ) );
          }
          #pragma unroll_loop_end
        #endif
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <packing>
      #include <shadowmap_pars_fragment>
      uniform sampler2D uMap;
      uniform sampler2D uNorMap;
      uniform sampler2D uRoughMap;
      uniform vec3 uBaseColor;
      uniform float uUvScale;
      uniform float uBumpGain;
      uniform float uIsWall;
      uniform float uSpotGain;
      uniform vec4 uSpotPos[${MAX_SPOTS}];
      uniform vec4 uSpotSize[${MAX_SPOTS}];
      uniform float uSpotLift[${MAX_SPOTS}];
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uMorningMix;
      uniform float uDawnMix;
      uniform float uCloudSink;
      uniform float uCloudTime;
      varying vec3 vW;
      varying vec3 vN;

      void main() {
        vec3 N0 = normalize(vN);
        vec3 an = abs(N0);

        // Smooth triplanar blending weights (eliminates UV tearing & seam pops on curved/angled walls!)
        vec3 tw = pow(an, vec3(5.0));
        tw /= max(tw.x + tw.y + tw.z, 0.0001);

        vec2 uvX = vW.zy * uUvScale, uvY = vW.xz * uUvScale, uvZ = vW.xy * uUvScale;
        vec3 tx = vec3(0.0), txFar = vec3(0.0), txUltra = vec3(0.0), worldPerturb = vec3(0.0);
        float roughAcc = 0.0, wSum = 0.0;
        if (tw.x > 0.01) {
          tx += texture2D(uMap, uvX).rgb * tw.x;
          txFar += texture2D(uMap, uvX * 0.27 + vec2(0.31, 0.17)).rgb * tw.x; txUltra += texture2D(uMap, uvX * 0.085 + vec2(0.61, 0.43)).rgb * tw.x;
          vec3 nX = texture2D(uNorMap, uvX).rgb * 2.0 - 1.0;
          worldPerturb += vec3(0.0, nX.y, nX.x) * tw.x;
          roughAcc += texture2D(uRoughMap, uvX).r * tw.x; wSum += tw.x;
        }
        if (tw.y > 0.01) {
          tx += texture2D(uMap, uvY).rgb * tw.y;
          txFar += texture2D(uMap, uvY * 0.27 + vec2(0.31, 0.17)).rgb * tw.y; txUltra += texture2D(uMap, uvY * 0.085 + vec2(0.61, 0.43)).rgb * tw.y;
          vec3 nY = texture2D(uNorMap, uvY).rgb * 2.0 - 1.0;
          worldPerturb += vec3(nY.x, 0.0, nY.y) * tw.y;
          roughAcc += texture2D(uRoughMap, uvY).r * tw.y; wSum += tw.y;
        }
        if (tw.z > 0.01) {
          tx += texture2D(uMap, uvZ).rgb * tw.z;
          txFar += texture2D(uMap, uvZ * 0.27 + vec2(0.31, 0.17)).rgb * tw.z; txUltra += texture2D(uMap, uvZ * 0.085 + vec2(0.61, 0.43)).rgb * tw.z;
          vec3 nZ = texture2D(uNorMap, uvZ).rgb * 2.0 - 1.0;
          worldPerturb += vec3(nZ.x, nZ.y, 0.0) * tw.z;
          roughAcc += texture2D(uRoughMap, uvZ).r * tw.z; wSum += tw.z;
        }
        float invW = 1.0 / max(wSum, 0.0001);
        tx *= invW; txFar *= invW; txUltra *= invW; worldPerturb *= invW; roughAcc *= invW;
        float rough = clamp(roughAcc, 0.26, 0.96);
        vec3 N = normalize(N0 + worldPerturb * uBumpGain);

        // 600-year weathered mineral & aged lime-plaster patina (breaks sterile flat wall uniformity!)
        float lumaFine = dot(tx, vec3(0.299, 0.587, 0.114));
        float lumaMacro = dot(txFar, vec3(0.299, 0.587, 0.114));
        float lumaUltra = dot(txUltra, vec3(0.299, 0.587, 0.114));
        vec3 txChroma = clamp(tx / max(lumaFine, 0.14), vec3(0.76), vec3(1.22));
        vec3 texTint = mix(vec3(1.0), txChroma, 0.52)
                     * (0.64 + 0.54 * lumaFine)
                     * (0.84 + 0.28 * lumaMacro)
                     * (0.90 + 0.20 * lumaUltra);

        // Chiseled stone slab joints & subtle aged Ming plaster seams (broken up by weathering!)
        float joint = 1.0;
        if (an.y > 0.72) {
          float jz = smoothstep(0.010, 0.038, abs(fract(vW.z * 0.55) - 0.5));
          float jx = smoothstep(0.010, 0.038, abs(fract(vW.x * 0.55) - 0.5));
          joint = mix(0.68, 1.0, jz * jx);
        } else if (uIsWall > 0.5) {
          float along = an.x > an.z ? vW.z : vW.x;
          float seamV = smoothstep(0.006, 0.022, abs(fract(along / 3.25) - 0.5));
          float courseH = smoothstep(0.006, 0.024, abs(fract(vW.y * 0.78) - 0.5));
          float seamFade = 0.52 + 0.48 * lumaMacro;
          joint = mix(1.0 - 0.12 * seamFade, 1.0, seamV) * mix(1.0 - 0.06 * seamFade, 1.0, courseH);
        }

        // Continuous monotonic slope-interpolated floorY across ALL stairways & flat Zixiao sanctuary hall + rear courtyard!
        float nz = -vW.z;
        float floorY = 0.0;
        floorY = mix(floorY, 3.6,  clamp((nz - 50.2) / 16.0, 0.0, 1.0));
        floorY = mix(floorY, 5.32, clamp((nz - 85.2) / 9.65, 0.0, 1.0));
        floorY = mix(floorY, 9.2,  clamp((nz - 108.8) / 12.4, 0.0, 1.0));
        floorY = mix(floorY, 16.0, clamp((nz - 162.0) / 22.0, 0.0, 1.0));
        float onStair = clamp(
          smoothstep(49.6, 50.4, nz) * (1.0 - smoothstep(66.1, 66.9, nz)) +
          smoothstep(84.8, 85.4, nz) * (1.0 - smoothstep(94.6, 95.3, nz)) +
          smoothstep(108.4, 109.1, nz) * (1.0 - smoothstep(121.0, 121.8, nz)) +
          smoothstep(161.4, 162.2, nz) * (1.0 - smoothstep(183.8, 184.8, nz)),
          0.0, 1.0
        );
        float signedY = vW.y - floorY;
        float relY = max(signedY, 0.0);
        // Retaining masonry strictly below terrace floor (signedY < -0.15) stays crisp dry stone, NOT soaked black!
        float aboveFloorMask = smoothstep(-0.35, 0.04, signedY);
        float poolWetMask = (1.0 - onStair * 0.85) * aboveFloorMask;
        float aoBase = mix(mix(0.56, 0.84, onStair), 1.0, smoothstep(0.0, 0.92, relY));
        aoBase = mix(0.84, aoBase, aboveFloorMask);
        float wetBand = (1.0 - smoothstep(0.0, 0.62, relY)) * poolWetMask;
        float isZixiaoArch = smoothstep(65.4, 65.9, nz) * (1.0 - smoothstep(67.1, 67.6, nz));
        float eaveH = mix(nz > 173.0 ? 6.20 : (nz > 112.0 ? 5.60 : (nz > 62.0 ? 5.45 : 4.65)), 6.32, isZixiaoArch);
        float eaveDist = max(eaveH - relY, 0.0);
        float aoTop = uIsWall > 0.5 ? mix(0.46, 1.0, smoothstep(0.0, 0.96, eaveDist)) : 1.0;
        // Subtle organic rain-drip patina staining under Ming eaves + damp mineral moss whisper near pool base
        float dripMask = uIsWall > 0.5 ? (1.0 - smoothstep(0.0, 1.35, eaveDist)) * smoothstep(0.42, 0.78, lumaMacro) : 0.0;
        float mossMask = uIsWall > 0.5 ? wetBand * smoothstep(0.36, 0.74, lumaUltra) : 0.0;

        // Real Three.js PCF directional shadow sampling (unlocks authentic colonnade pillar & eave shadows on red walls!)
        float dirShadow = 1.0;
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
          dirShadow = getShadow(
            directionalShadowMap[ 0 ],
            directionalLightShadows[ 0 ].shadowMapSize,
            directionalLightShadows[ 0 ].shadowIntensity,
            directionalLightShadows[ 0 ].shadowBias,
            directionalLightShadows[ 0 ].shadowRadius,
            vDirectionalShadowCoord[ 0 ]
          );
        #endif
        float shadowFactor = mix(0.30, 1.0, dirShadow);

        // Energy-conserving GGX PBR specular + dynamic 5-act sun direction synced with dirLight!
        vec3 L = normalize(uSunDir);
        vec3 V = normalize(cameraPosition - vW);
        vec3 lv = L + V;
        vec3 H = dot(lv, lv) > 1e-6 ? normalize(lv) : N;
        float ndl = max(dot(N, L), 0.0);
        float ndv = max(dot(N, V), 0.001);
        float ndh = max(dot(N, H), 0.0);
        float vdh = clamp(dot(V, H), 0.0, 1.0);

        float effRough = clamp(rough * (1.0 - wetBand * 0.36) + (1.0 - uIsWall) * 0.06, 0.18, 0.96);
        float a2 = effRough * effRough * effRough * effRough;
        float denom = (ndh * ndh) * (a2 - 1.0) + 1.0;
        float D = a2 / max(3.14159265 * denom * denom, 0.0005);
        float k = ((effRough + 1.0) * (effRough + 1.0)) * 0.125;
        float G = (ndv / (ndv * (1.0 - k) + k)) * (ndl / (ndl * (1.0 - k) + k));
        float F0 = mix(0.035, 0.075, wetBand);
        float omv = max(1.0 - vdh, 0.0), omv2 = omv * omv;
        float F = F0 + (1.0 - F0) * (omv2 * omv2 * omv);
        vec3 specBRDF = uSunColor * ((D * G * F) / max(4.0 * ndv * ndl + 0.001, 0.001)) * ndl * 0.72 * shadowFactor;

        float skyWash = mix(0.40, 0.50, uMorningMix) * (0.48 + 0.52 * max(N.y, 0.0));
        float sunDiff = ndl * mix(0.84, 1.02, max(uMorningMix, uDawnMix)) * shadowFactor;
        float bounceFill = (1.0 - smoothstep(0.0, 2.8, relY)) * (1.0 - an.y) * 0.20 * poolWetMask;

        vec3 albedo = uBaseColor * texTint * joint * aoBase * aoTop;
        albedo = mix(albedo, albedo * vec3(0.80, 0.83, 0.85), dripMask * 0.32);
        albedo = mix(albedo, albedo * vec3(0.66, 0.78, 0.72), mossMask * 0.38);
        albedo = mix(albedo, albedo * vec3(0.76, 0.82, 0.85), wetBand * 0.44);

        vec3 skyCol = mix(vec3(0.70, 0.81, 0.92), vec3(0.95, 0.84, 0.68), uDawnMix * 0.70);
        // Subtle cool celadon sky-fill inside cast shadows keeps Song-painting atmospheric richness
        vec3 shadowFill = skyCol * 0.075 * (1.0 - dirShadow);
        vec3 lightAcc = skyCol * skyWash
                      + uSunColor * sunDiff
                      + vec3(0.72, 0.84, 0.93) * bounceFill
                      + shadowFill;

        // Warm museum picture-lamp highlight + rotY-aligned & lift-softened 2D Box SDF contact shadows!
        float fShadow = 1.0;
        for (int i = 0; i < ${MAX_SPOTS}; i++) {
          vec3 sp = uSpotPos[i].xyz;
          vec2 hs = uSpotSize[i].xy;
          vec3 dv = vW - sp;
          if (dot(dv, dv) > 132.0) continue;

          float cR = uSpotSize[i].z;
          float sR = uSpotSize[i].w;
          // Transform world delta into painting's exact local frame (localX along width, localZ along normal)
          float lx = dv.x * cR - dv.z * sR;
          float lz = dv.x * sR + dv.z * cR;
          float ly = dv.y;

          float cone = exp(-((lx * lx) * 0.16 + (lz * lz) * 0.22 + ((ly - 0.34) * (ly - 0.34)) * 0.22));
          lightAcc += vec3(1.0, 0.88, 0.66) * cone * 0.46 * uSpotGain;

          if (uIsWall > 0.5 && abs(lz) < 0.48) {
            float lift = uSpotLift[i];
            vec2 q = abs(vec2(lx, ly + 0.06 + lift * 0.05)) - (hs - vec2(0.04, 0.03));
            float sdf = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
            float blur = 0.16 + lift * 0.32;
            float dark = mix(0.48, 0.82, lift);
            fShadow *= mix(dark, 1.0, smoothstep(-0.08, blur, sdf));
          }
        }

        vec3 col = albedo * lightAcc * fShadow + specBRDF;
        if (an.y > 0.65) {
          float rf = max(1.0 - clamp(V.y, 0.0, 1.0), 0.0001);
          col += mix(vec3(0.70, 0.80, 0.88), vec3(0.96, 0.84, 0.66), uDawnMix * 0.6) * (rf * rf * rf) * (0.14 + wetBand * 0.18);
        }

        float dist = length(cameraPosition - vW);
        float heightMist = mix(0.42, 1.0, exp(-max(relY - 0.5, 0.0) * 0.24));
        float fd = uFogDensity * dist * heightMist;
        float fogF = 1.0 - exp(-(fd * fd));
        col = mix(col, uFogColor, clamp(fogF * 0.85, 0.0, 0.85));
        float outAlpha = 1.0;
        if (uCloudSink > 0.5) {
          float mistWave = 0.26 * sin(vW.x * 0.42 + uCloudTime * 0.22)
                         + 0.22 * cos(vW.z * 0.34 - uCloudTime * 0.17)
                         + 0.14 * sin((vW.x - vW.z) * 0.72 + uCloudTime * 0.14);
          float effY = vW.y + mistWave;
          float veilMix = 1.0 - smoothstep(-3.10, 0.25, effY);
          veilMix = veilMix * veilMix * (3.0 - 2.0 * veilMix);
          vec3 cloudCol = mix(uFogColor * 0.96, vec3(0.95, 0.97, 0.99), 0.54);
          col = mix(col, cloudCol, veilMix * 0.96);
          outAlpha = smoothstep(-5.20, -1.95, effY);
          if (outAlpha < 0.02) discard;
        }
        gl_FragColor = vec4(col, outAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

const redWallMat = makeArchitecturalMat({ baseColorHex: 0x822c23, texMap: plasterDiff, norMap: plasterNor, roughMap: plasterRough, uvScale: 0.28, bumpGain: 0.48, isWall: 1.0, spotGain: 1.0 });
const slateWallMat = makeArchitecturalMat({ baseColorHex: 0x707e8a, texMap: stoneDiff, norMap: stoneNor, roughMap: stoneRough, uvScale: 0.32, bumpGain: 0.50, isWall: 1.0, spotGain: 0.95 });
const basaltWallMat = makeArchitecturalMat({ baseColorHex: 0x3e4b57, texMap: stoneDiff, norMap: stoneNor, roughMap: stoneRough, uvScale: 0.34, bumpGain: 0.56, isWall: 1.0, spotGain: 0.35 });
const stoneMat = makeArchitecturalMat({ baseColorHex: 0x5c6975, texMap: stoneDiff, norMap: stoneNor, roughMap: stoneRough, uvScale: 0.42, bumpGain: 0.58, isWall: 0.0, spotGain: 0.82 });
const bridgePierMistMat = makeArchitecturalMat({ baseColorHex: 0x707e8a, texMap: stoneDiff, norMap: stoneNor, roughMap: stoneRough, uvScale: 0.32, bumpGain: 0.50, isWall: 1.0, spotGain: 0.45, cloudSink: true });
const archMats = [redWallMat, slateWallMat, basaltWallMat, stoneMat, bridgePierMistMat];

const copingMat = new THREE.MeshStandardMaterial({ map: stoneDiff, normalMap: stoneNor, normalScale: new THREE.Vector2(0.85, 0.85), roughnessMap: stoneRough, color: 0x677582, roughness: 0.66, metalness: 0.06, envMapIntensity: 0.9 });
const glazedTileMat = new THREE.MeshPhysicalMaterial({
  map: tileMaps.diff,
  normalMap: tileMaps.nor,
  normalScale: new THREE.Vector2(1.45, 1.45),
  roughnessMap: tileMaps.rough,
  color: 0xffffff,
  roughness: 0.28,
  metalness: 0.06,
  clearcoat: 0.78,
  clearcoatRoughness: 0.16,
  envMapIntensity: 1.05
});
// Authentic dark cedar-lacquer Ming eaves soffit & rafter board (望板椽木 — matte warm wood underside!)
const eaveSoffitMat = new THREE.MeshStandardMaterial({
  map: woodDiff,
  normalMap: woodNor,
  normalScale: new THREE.Vector2(0.75, 0.75),
  roughnessMap: woodRough,
  color: 0x4b2f1f,
  roughness: 0.74,
  metalness: 0.02,
  envMapIntensity: 0.45
});
const glazedEaveMats = [glazedTileMat, eaveSoffitMat];
// Authentic Taizipo (Fuzhen Guan) emerald-green glazed barrel tiles (九曲黄河墙翠绿琉璃瓦)
const emeraldTileMat = new THREE.MeshPhysicalMaterial({
  map: emeraldTileMaps.diff,
  normalMap: emeraldTileMaps.nor,
  normalScale: new THREE.Vector2(1.45, 1.45),
  roughnessMap: emeraldTileMaps.rough,
  color: 0xffffff,
  roughness: 0.28,
  metalness: 0.06,
  clearcoat: 0.78,
  clearcoatRoughness: 0.16,
  envMapIntensity: 1.05
});
const emeraldEaveMats = [emeraldTileMat, eaveSoffitMat];
const bronzeMat = new THREE.MeshStandardMaterial({
  color: 0xd4ae62,
  roughness: 0.27,
  metalness: 0.88,
  envMapIntensity: 1.42
});
const timberMat = new THREE.MeshStandardMaterial({
  map: woodDiff,
  normalMap: woodNor,
  normalScale: new THREE.Vector2(0.8, 0.8),
  roughnessMap: woodRough,
  color: 0x9b683e,
  roughness: 0.56,
  metalness: 0.04,
  envMapIntensity: 0.85
});
const redPillarMat = new THREE.MeshPhysicalMaterial({
  map: woodDiff,
  normalMap: woodNor,
  normalScale: new THREE.Vector2(0.58, 0.58),
  roughnessMap: woodRough,
  color: 0x7a231a,
  roughness: 0.44,
  metalness: 0.02,
  clearcoat: 0.36,
  clearcoatRoughness: 0.34,
  envMapIntensity: 0.78
});
const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff3d8 });

// Fresh Song-painting morning hemisphere + dynamic soft-shadow directional sunlight!
const hemiLight = new THREE.HemisphereLight(0xeaf3fb, 0x7a8998, 1.08);
scene.add(hemiLight);
const dirLight = new THREE.DirectionalLight(0xffefd0, 2.25);
dirLight.position.set(-18, 24, 10);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
dirLight.shadow.camera.near = 2;
dirLight.shadow.camera.far = 96;
dirLight.shadow.camera.left = -30;
dirLight.shadow.camera.right = 30;
dirLight.shadow.camera.top = 30;
dirLight.shadow.camera.bottom = -30;
dirLight.shadow.bias = -0.0005;
dirLight.shadow.normalBias = 0.036;
dirLight.shadow.radius = 2.6;
scene.add(dirLight);
scene.add(dirLight.target);
const artifactSpot = new THREE.SpotLight(0xffe9c2, 24, 18, Math.PI / 4, 0.65, 1.4);
artifactSpot.position.set(-1.5, 3.8, -41.6);
artifactSpot.target.position.set(-2.35, 1.45, -43.2);
artifactSpot.castShadow = true;
artifactSpot.shadow.mapSize.set(512, 512);
artifactSpot.shadow.bias = -0.0012;
scene.add(artifactSpot, artifactSpot.target);

// Real CC0 Poly Haven Pure Skies 360° Photographic Cloud Domes (Morning Cerulean Clouds <-> Golden Summit Dawn Clouds!)
const skyMorningTex = loadTex('/real_v7/skies/sky_morning_clouds.webp', true);
skyMorningTex.wrapS = THREE.RepeatWrapping;
skyMorningTex.wrapT = THREE.ClampToEdgeWrapping;
const skyDawnTex = loadTex('/real_v7/skies/sky_summit_dawn.webp', true);
skyDawnTex.wrapS = THREE.RepeatWrapping;
skyDawnTex.wrapT = THREE.ClampToEdgeWrapping;
const cloudPuffTexs = [1, 2, 3, 4].map((i) => loadTex(`/real_v7/skies/cloud_puff_${i}.webp`, true));
const cloudSeaRealTex = loadTex('/real_v7/skies/cloud_sea_real.webp', true, 1, 1);
cloudSeaRealTex.wrapS = cloudSeaRealTex.wrapT = THREE.RepeatWrapping;

const skyDomeMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    uSkyMorning: { value: skyMorningTex },
    uSkyDawn: { value: skyDawnTex },
    uTime: { value: 0.0 },
    uMorningMix: { value: 0.0 },
    uDawnMix: { value: 0.0 },
    uRimWarm: { value: 0.0 }, uColdMist: { value: 0.0 }, uFogColor: { value: fogAct1.clone() }
  },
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
    uniform sampler2D uSkyDawn;
    uniform float uTime;
    uniform float uMorningMix;
    uniform float uDawnMix;
    uniform float uRimWarm, uColdMist; uniform vec3 uFogColor;
    varying vec2 vUv;
    varying vec3 vDir;
    void main() {
      // Azimuth-tuned real-sky cloud drift: places crisp cerulean sky + backlit alto-cumulus clouds ahead (-Z) & overhead!
      vec2 suvMorn = vec2(fract(vUv.x - 0.17 + uTime * 0.0014), clamp(vUv.y, 0.01, 0.99));
      vec2 suvDawn = vec2(fract(vUv.x + uTime * 0.0012), clamp(vUv.y, 0.01, 0.99));
      vec3 cMorn = texture2D(uSkyMorning, suvMorn).rgb;
      vec3 cDawn = texture2D(uSkyDawn, suvDawn).rgb;

      // Crisp Song-celadon sky clarity in linear RGB (zero milky additive smog!)
      float h = clamp(vDir.y, 0.0, 1.0);
      // Warm peach-amber dawn grade matching Act 4 Golden Hall sunrise photo seamlessly
      cMorn = pow(max(cMorn, vec3(0.0001)), vec3(1.12, 1.03, 0.94)) * vec3(0.96, 1.01, 1.07);
      cDawn = pow(max(cDawn, vec3(0.0001)), vec3(0.92, 0.99, 1.08)) * vec3(1.12, 1.01, 0.87);
      vec3 col = mix(cMorn, cDawn, uDawnMix);

      // Eliminate equirectangular zenith-pole pinch & dark concentric bullseye ring in mirror-water reflections!
      float poleFade = smoothstep(0.76, 0.97, abs(vDir.y));
      vec3 zenithCol = mix(vec3(0.28, 0.44, 0.62), vec3(0.54, 0.49, 0.48), uDawnMix);
      col = mix(col, zenithCol, poleFade);

      // Tight low horizon haze: warms forward cloud seam first (uRimWarm), keeping shadow sky cool slate
      float horArg = vDir.y / 0.16;
      float horBand = exp(-(horArg * horArg));
      float sunAhead = max(-vDir.z, 0.0);
      float seamArg = (vDir.y - 0.14) / 0.11;
      float seamMask = sunAhead * sunAhead * sunAhead * exp(-(seamArg * seamArg));
      vec3 horMist = mix(vec3(0.46, 0.58, 0.69), vec3(0.84, 0.64, 0.42), max(uDawnMix, uRimWarm * sunAhead * 0.72));
      col = mix(col, horMist, horBand * mix(0.26, 0.42, max(uDawnMix, uRimWarm * 0.45)));
      col = mix(col, uFogColor, uColdMist * (0.86 - 0.24 * smoothstep(0.10, 0.65, h)));

      // Stage 2–4 golden horizon seam -> full dawn sun-bloom straight ahead behind Golden Hall
      float rimSeam = seamMask * uRimWarm * (1.0 - uDawnMix * 0.65);
      float dawnBloom = sunAhead * sunAhead * (1.0 - smoothstep(0.0, 0.52, h)) * uDawnMix;
      col += vec3(0.36, 0.21, 0.06) * rimSeam + vec3(0.26, 0.15, 0.05) * dawnBloom;

      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(240, 32, 20), skyDomeMat);
skyDome.position.set(0, 6, -45);
scene.add(skyDome);

/* ============================================================================
   5A. CURVED MING GLAZED EAVE & SEAMLESS ARCHITECTURAL GEOMETRY BUILDERS
       Authentic concave Ming roof sweep (反宇举折) + upturned flying-eave lip
       + UV-aligned cylindrical barrel-tile flutes running perpendicular to ridge!
   ============================================================================ */
// Builds a single-slope concave curved Ming glazed eave oriented along Z (length = lenZ)
// Slopes downward from x = 0 (ridge, y = rise) to x = dirX * span (eave tip, y = upkick)
function makeMingCurvedEaveGeo(lenZ, span, rise = 0.52, upkick = 0.055, thick = 0.09, dirX = 1) {
  const segS = 8;
  const halfL = lenZ * 0.5;
  const positions = [];
  const uvs = [];
  const indices = [];

  const evalProfile = (s) => {
    // Concave Ming catenary-like sweep + delicate upward flying-eave lip kick at outer 25%
    const x = dirX * s * span;
    const baseCurve = Math.pow(1.0 - s, 1.85) * rise;
    const lipT = Math.max(0, (s - 0.72) / 0.28);
    const y = baseCurve + lipT * lipT * upkick;
    return [x, y];
  };

  // Top glazed-tile surface (UV.x = along Z for barrel-tile flutes; UV.y = along slope for drip courses)
  const addQuad = (p0, p1, p2, p3, u0, v0, u1, v1, flip = false) => {
    const base = positions.length / 3;
    positions.push(...p0, ...p1, ...p2, ...p3);
    uvs.push(u0, v0, u1, v0, u1, v1, u0, v1);
    if (!flip) indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  };

  const uRep = lenZ * 0.72;
  const vRep = Math.max(0.45, span * 0.52);

  // Material group 0: Top Peacock-Blue Glazed Barrel Tiles + Outer Drip-Tile Lip (瓦当滴水)
  const tileStartIdx = indices.length;
  for (let i = 0; i < segS; i++) {
    const s0 = i / segS, s1 = (i + 1) / segS;
    const [x0, y0] = evalProfile(s0);
    const [x1, y1] = evalProfile(s1);
    const flipTop = dirX < 0;
    addQuad(
      [x0, y0, -halfL], [x0, y0, halfL], [x1, y1, halfL], [x1, y1, -halfL],
      0, s0 * vRep, uRep, s1 * vRep, flipTop
    );
  }
  const [xe, ye] = evalProfile(1.0);
  addQuad(
    [xe, ye, -halfL], [xe, ye, halfL], [xe, ye - thick, halfL], [xe, ye - thick, -halfL],
    0, 0, uRep, 0.16, dirX < 0
  );
  const tileCount = indices.length - tileStartIdx;

  // Material group 1: Warm Dark Ming Cedar Timber Underside Soffit & Gable Ends (望板檐底木!)
  const soffitStartIdx = indices.length;
  for (let i = 0; i < segS; i++) {
    const s0 = i / segS, s1 = (i + 1) / segS;
    const [x0, y0] = evalProfile(s0);
    const [x1, y1] = evalProfile(s1);
    const flipTop = dirX < 0;
    addQuad(
      [x0, y0 - thick, -halfL], [x0, y0 - thick, halfL], [x1, y1 - thick, halfL], [x1, y1 - thick, -halfL],
      0, s0 * 1.4, lenZ * 0.45, s1 * 1.4, !flipTop
    );
    addQuad([x0, y0, halfL], [x0, y0 - thick, halfL], [x1, y1 - thick, halfL], [x1, y1, halfL], s0, 1, s1, 0, dirX < 0);
    addQuad([x0, y0, -halfL], [x0, y0 - thick, -halfL], [x1, y1 - thick, -halfL], [x1, y1, -halfL], s0, 1, s1, 0, dirX > 0);
  }
  const soffitCount = indices.length - soffitStartIdx;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.addGroup(tileStartIdx, tileCount, 0);
  geo.addGroup(soffitStartIdx, soffitCount, 1);
  geo.computeVertexNormals();
  return geo;
}

// Builds a grand symmetrical double-slope curved Ming gateway / palace roof (spanning along X, slopes ±Z)
function addCurvedArchRoof(parent, {
  width = 14.0,
  halfSpanZ = 1.05,
  rise = 0.72,
  yBase = 6.2,
  zCenter = 0.0,
  castShadow = true
} = {}) {
  const grp = new THREE.Group();
  grp.position.set(0, yBase, zCenter);

  // Carved timber bracket eave cornice beam + rhythmic exposed rafter tails (斗拱托木与椽头)
  const timberBeam = new THREE.Mesh(new THREE.BoxGeometry(width - 0.55, 0.20, halfSpanZ * 1.15), timberMat);
  timberBeam.position.y = -0.06;
  timberBeam.castShadow = castShadow;
  timberBeam.receiveShadow = true;
  grp.add(timberBeam);

  const rafterCount = Math.max(8, Math.floor(width * 1.6));
  const rGeo = new THREE.BoxGeometry(0.065, 0.065, halfSpanZ * 1.88);
  for (let i = 0; i <= rafterCount; i++) {
    const rx = -width * 0.46 + (i / rafterCount) * (width * 0.92);
    const raf = new THREE.Mesh(rGeo, timberMat);
    raf.position.set(rx, 0.01, 0);
    grp.add(raf);
  }

  // Front (+Z) & Back (-Z) sweeping concave peacock-blue glazed tile slopes (warm dark cedar soffit underneath!)
  const slopeFGeo = makeMingCurvedEaveGeo(width, halfSpanZ, rise, 0.085, 0.095, 1);
  const slopeF = new THREE.Mesh(slopeFGeo, glazedEaveMats);
  slopeF.rotation.y = -Math.PI / 2; // local +X -> world +Z, local Z -> world X
  slopeF.castShadow = castShadow;
  slopeF.receiveShadow = true;
  grp.add(slopeF);

  const slopeBGeo = makeMingCurvedEaveGeo(width, halfSpanZ, rise, 0.085, 0.095, -1);
  const slopeB = new THREE.Mesh(slopeBGeo, glazedEaveMats);
  slopeB.rotation.y = -Math.PI / 2; // local -X -> world -Z
  slopeB.castShadow = castShadow;
  slopeB.receiveShadow = true;
  grp.add(slopeB);

  // Upturned gilded bronze main ridge (正脊) + twin sculpted Chiwen ridge finials (鸱吻翘尾)!
  const ridgeMain = new THREE.Mesh(new THREE.BoxGeometry(width + 0.16, 0.15, 0.18), glazedTileMat);
  ridgeMain.position.y = rise + 0.05;
  const ridgeGold = new THREE.Mesh(new THREE.BoxGeometry(width + 0.24, 0.07, 0.12), bronzeMat);
  ridgeGold.position.y = rise + 0.15;
  grp.add(ridgeMain, ridgeGold);

  for (const sd of [-1, 1]) {
    const chiwen = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.16), bronzeMat);
    chiwen.position.set(sd * (width * 0.5 + 0.02), rise + 0.24, 0);
    chiwen.rotation.z = sd * -0.26;
    grp.add(chiwen);
  }

  parent.add(grp);
  return grp;
}

// Shared Song-Gold Taiji-Bagua CanvasTexture (used by Terrace 1-2 Cloud Bridge & Mirror Water click ripples)
function makeTaijiArrayTexture() {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 512;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);
  ctx.translate(256, 256);

  ctx.strokeStyle = 'rgba(198, 158, 88, 0.72)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, 0, 232, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(198, 158, 88, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(0, 0, 178, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 118, 0, Math.PI * 2); ctx.stroke();

  // Authentic Xian-Tian Bagua (先天八卦), clockwise from Top (乾南 -> 巽西南 -> 坎西 -> 艮西北 -> 坤北 -> 震东北 -> 离东 -> 兑东南)
  // row = 0 draws on inner ring (初爻/bottom line), row = 2 draws on outer ring (上爻/top line), matching the SVG cursor
  const trigrams = [
    [1,1,1], // 0°   乾 ☰
    [0,1,1], // 45°  巽 ☴ (初阴中上阳)
    [0,1,0], // 90°  坎 ☵
    [0,0,1], // 135° 艮 ☶ (初二阴上阳)
    [0,0,0], // 180° 坤 ☷
    [1,0,0], // 225° 震 ☳ (初阳二上阴)
    [1,0,1], // 270° 离 ☲
    [1,1,0]  // 315° 兑 ☱ (初二阳上阴)
  ];
  ctx.strokeStyle = 'rgba(165, 118, 52, 0.85)';
  ctx.lineCap = 'round';
  ctx.lineWidth = 5.5;
  trigrams.forEach((bars, idx) => {
    ctx.save();
    ctx.rotate((idx * Math.PI) / 4);
    bars.forEach((solid, row) => {
      const y = -194 - row * 12;
      if (solid) {
        ctx.beginPath(); ctx.moveTo(-22, y); ctx.lineTo(22, y); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.moveTo(-22, y); ctx.lineTo(-4, y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(4, y); ctx.lineTo(22, y); ctx.stroke();
      }
    });
    ctx.restore();
  });

  ctx.strokeStyle = 'rgba(198, 158, 88, 0.88)';
  ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.arc(0, 0, 86, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -43, 43, -Math.PI / 2, Math.PI / 2);
  ctx.arc(0, 43, 43, -Math.PI / 2, Math.PI / 2, true);
  ctx.stroke();
  ctx.fillStyle = 'rgba(198, 158, 88, 0.75)';
  ctx.beginPath(); ctx.arc(0, -43, 9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 43, 9, 0, Math.PI * 2); ctx.fill();

  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const taijiArrayTex = makeTaijiArrayTexture();

  return {
    plasterDiff, plasterNor, plasterRough,
    bluestoneMaps, stoneDiff, stoneNor, stoneRough,
    tileMaps, woodDiff, woodNor, woodRough,
    taijiArrayTex,
    MAX_SPOTS, spotPosArr, spotSizeArr, spotLiftArr,
    curSunDir, curSunColor,
    makeArchitecturalMat,
    redWallMat, slateWallMat, basaltWallMat, stoneMat, bridgePierMistMat, archMats,
    copingMat, glazedTileMat, emeraldTileMat, eaveSoffitMat, glazedEaveMats, emeraldEaveMats,
    bronzeMat, timberMat, redPillarMat, lampGlowMat,
    hemiLight, dirLight, artifactSpot,
    skyMorningTex, skyDawnTex, cloudPuffTexs, cloudSeaRealTex,
    skyDomeMat, skyDome,
    makeMingCurvedEaveGeo, addCurvedArchRoof
  };
}
