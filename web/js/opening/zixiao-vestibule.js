import * as THREE from 'three';

/**
 * True 3D Ming Imperial Palace Sanctuary Hall & Open Rear Portico for Act 2 (紫霄正殿平地过堂 · 紫霄后轩):
 *   1. Recessed Aged-Cinnabar Outer Corner Columns & Side Gable Walls (x = ±9.86m) seated
 *      cleanly UP into the dark overhanging lower eave soffit (y = 12.78m) — ZERO floating cap
 *      gap and ZERO exposed flat photo edges from any camera angle!
 *   2. Deep, Completely LEVEL Ming Sanctuary Hall (z = -95.42 -> -103.50, flat floor y = 5.32m):
 *      - Widened dark-lacquered doorway reveal jambs tucked strictly behind the real open lattice doors
 *      - 6 towering interior cinnabar 金柱 pillars, carved cedar coffered ceiling & gilded tie-beams
 *      - 4 suspended hexagonal Ming silk palace lanterns casting serene warm amber light
 *      - Open Ming rear timber portico (紫霄后轩) with curved peacock-blue glazed rear eave
 *      - Luminous parting morning-mist sanctuary veil (出殿云幕) at z = -103.25:
 *          * From the front plaza: screens distant Act 3 stairs behind serene warm morning mist
 *            so peering into 紫霄大殿 shows a pure, deep Ming temple hall (ZERO door-in-door,
 *            ZERO stairs inside the doorway!).
 *          * Walking through the level hall: the mist parts smoothly as you step out onto the
 *            open rear mountain overlook terrace (y = 5.32m) and ascend monotonically to 南岩绝壁 (9.20m)!
 */
export function buildZixiaoPalaceVestibule({
  root,
  TERRACE2_Y,
  STEP_RISE_TOTAL,
  HALL_Z,
  materials,
  basaltMat,
  darkBronzeMat,
  amberLanternMat
}) {
  const {
    redWallMat, slateWallMat, stoneMat, bronzeMat, timberMat, redPillarMat,
    glazedTileMat, glazedEaveMats, cloudSeaRealTex, makeMingCurvedEaveGeo
  } = materials;

  const group = new THREE.Group();
  group.name = 'ZixiaoPalaceVestibule3D';
  root.add(group);

  const floorTopY = TERRACE2_Y + STEP_RISE_TOTAL; // 5.32m — completely flat palace floor!
  const Z_FRONT = HALL_Z - 0.30;                  // -95.42 (strictly >= 30cm behind HALL_Z = -95.12)
  const Z_BACK = -103.50;                         // open rear portico meeting rear overlook terrace (-103.50..-106.0)
  const VEST_DEPTH = Z_FRONT - Z_BACK;            // 8.08m deep solemn palace hall
  const VEST_MID_Z = (Z_FRONT + Z_BACK) * 0.5;    // -99.46

  const darkCedarMat = new THREE.MeshStandardMaterial({
    color: 0x241510,
    roughness: 0.80,
    metalness: 0.04,
    envMapIntensity: 0.22
  });
  const darkSanctuaryWallMat = new THREE.MeshStandardMaterial({
    color: 0x331410,
    roughness: 0.84,
    metalness: 0.02,
    envMapIntensity: 0.20
  });
  const jambLacquerMat = new THREE.MeshStandardMaterial({
    color: 0x210e0b,
    roughness: 0.78,
    metalness: 0.03,
    envMapIntensity: 0.16
  });
  const cornerColMat = new THREE.MeshStandardMaterial({
    color: 0x471611,
    roughness: 0.74,
    metalness: 0.03,
    envMapIntensity: 0.20
  });

  /* --------------------------------------------------------------------------
     1. 3D MING OUTER PALACE CORNER COLUMNS & RECESSED GABLE WALLS (x = ±9.86m)
        Tucked cleanly behind the photo wall edges and rising flush into the dark
        overhanging lower eave soffit (y = 12.78m) — ZERO floating gap!
     -------------------------------------------------------------------------- */
  for (const sd of [-1, 1]) {
    const cx = sd * 9.86;
    const cz = HALL_Z - 0.24; // -95.36 (behind facade & tucked strictly under lower eave)
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.38, 16), basaltMat);
    plinth.position.set(cx, floorTopY + 0.19, cz);
    const colH = 7.12; // tops out at 5.32 + 0.34 + 7.12 = 12.78m -> embedded cleanly into lower eave soffit!
    const cornerCol = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, colH, 16), cornerColMat);
    cornerCol.position.set(cx, floorTopY + 0.34 + colH * 0.5, cz);
    cornerCol.castShadow = true;

    // Side gable wall extending backward along the entire 8.1m hall depth (strictly z <= -95.42!)
    const gableWall = new THREE.Mesh(new THREE.BoxGeometry(0.48, 6.95, VEST_DEPTH), redWallMat);
    gableWall.position.set(sd * 9.86, floorTopY + 3.475, VEST_MID_Z);
    const gablePlinth = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.92, VEST_DEPTH), slateWallMat);
    gablePlinth.position.set(sd * 9.86, floorTopY + 0.46, VEST_MID_Z);
    group.add(plinth, cornerCol, gableWall, gablePlinth);
  }

  /* --------------------------------------------------------------------------
     2. WIDENED DARK-LACQUER DOORWAY REVEAL JAMBS & LINTEL (strictly behind HALL_Z!)
        Photo open doorway sits at x ∈ [-1.08, +1.19], y ∈ [5.95, 9.57];
        inner jamb faces sit at -1.16 & +1.26 so ZERO flat strip pokes inside doorway!
     -------------------------------------------------------------------------- */
  const DOOR_X_L = -1.16;
  const DOOR_X_R = 1.26;
  const DOOR_X_MID = (DOOR_X_L + DOOR_X_R) * 0.5; // +0.05
  const DOOR_W = DOOR_X_R - DOOR_X_L;             // 2.42m
  const DOOR_TOP_Y = 9.64;
  const jambH = DOOR_TOP_Y - floorTopY;           // 4.32m

  for (const jx of [DOOR_X_L - 0.14, DOOR_X_R + 0.14]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.28, jambH, 0.72), jambLacquerMat);
    jamb.position.set(jx, floorTopY + jambH * 0.5, Z_FRONT - 0.36);
    group.add(jamb);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W + 0.62, 0.38, 0.72), darkCedarMat);
  lintel.position.set(DOOR_X_MID, DOOR_TOP_Y + 0.18, Z_FRONT - 0.36);
  const lintelGold = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W + 0.24, 0.036, 0.045), bronzeMat);
  lintelGold.position.set(DOOR_X_MID, DOOR_TOP_Y + 0.02, Z_FRONT - 0.70);
  group.add(lintel, lintelGold);

  /* --------------------------------------------------------------------------
     3. DEEP, COMPLETELY LEVEL MING SANCTUARY HALL INTERIOR (z = -95.42 -> -103.50)
        Flat honed stone floor (y = 5.32m), 6 red 金柱 pillars, dark cedar ceiling,
        4 warm hexagonal silk palace lanterns, & open rear portico (紫霄后轩)!
     -------------------------------------------------------------------------- */
  const VEST_HALF_W = 5.6;
  const CEIL_Y = 10.30;
  const REAR_OPEN_HALF_W = 2.85; // wide airy rear colonnade opening (5.7m clear!)

  for (const sd of [-1, 1]) {
    // Interior side walls
    const inWall = new THREE.Mesh(new THREE.BoxGeometry(0.36, CEIL_Y - floorTopY + 0.4, VEST_DEPTH), darkSanctuaryWallMat);
    inWall.position.set(sd * VEST_HALF_W, (CEIL_Y + floorTopY) * 0.5, VEST_MID_Z);
    group.add(inWall);

    // Front blind walls sealing left & right of open front doorway
    const maskW = VEST_HALF_W - (sd < 0 ? Math.abs(DOOR_X_L) : DOOR_X_R);
    const maskX = sd < 0 ? (DOOR_X_L - maskW * 0.5 - 0.12) : (DOOR_X_R + maskW * 0.5 + 0.12);
    const frontMask = new THREE.Mesh(new THREE.BoxGeometry(maskW, CEIL_Y - floorTopY + 0.4, 0.22), darkSanctuaryWallMat);
    frontMask.position.set(maskX, (CEIL_Y + floorTopY) * 0.5, Z_FRONT - 0.12);
    group.add(frontMask);

    // Rear portico side return walls flanking the wide open 5.7m rear colonnade (NO brick archway!)
    const rearW = VEST_HALF_W - REAR_OPEN_HALF_W;
    const rearX = sd * (REAR_OPEN_HALF_W + rearW * 0.5);
    const rearReturn = new THREE.Mesh(new THREE.BoxGeometry(rearW, CEIL_Y - floorTopY + 0.3, 0.42), redWallMat);
    rearReturn.position.set(rearX, (CEIL_Y + floorTopY) * 0.5, Z_BACK + 0.21);
    const rearDado = new THREE.Mesh(new THREE.BoxGeometry(rearW + 0.08, 0.86, 0.50), slateWallMat);
    rearDado.position.set(rearX, floorTopY + 0.43, Z_BACK + 0.21);
    group.add(rearReturn, rearDado);

    // Subtle low Ming offering side-credenza & bronze lantern stand against interior walls (x = ±4.55)
    const sideTable = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.88, 2.85), darkCedarMat);
    sideTable.position.set(sd * 4.75, floorTopY + 0.44, -99.2);
    const sideTableTrim = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.04, 2.90), bronzeMat);
    sideTableTrim.position.set(sd * 4.75, floorTopY + 0.88, -99.2);
    group.add(sideTable, sideTableTrim);
  }

  // Dark cedar coffered ceiling & 4 heavy transverse palace tie-beams (大梁 + 金线)
  const ceilSlab = new THREE.Mesh(new THREE.BoxGeometry(VEST_HALF_W * 2 + 0.6, 0.36, VEST_DEPTH + 0.4), darkCedarMat);
  ceilSlab.position.set(0, CEIL_Y + 0.16, VEST_MID_Z);
  group.add(ceilSlab);

  for (const bz of [-96.45, -98.75, -101.05, -103.30]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(VEST_HALF_W * 2 - 0.1, 0.38, 0.36), timberMat);
    beam.position.set(0, CEIL_Y - 0.20, bz);
    const bGold = new THREE.Mesh(new THREE.BoxGeometry(VEST_HALF_W * 2 - 0.3, 0.032, 0.40), bronzeMat);
    bGold.position.set(0, CEIL_Y - 0.39, bz);
    group.add(beam, bGold);
  }

  // Sweeping Curved Ming Peacock-Blue Rear Portico Eave (`紫霄后轩挑檐` overhanging northward into the clouds!)
  if (typeof makeMingCurvedEaveGeo === 'function') {
    const rearEaveGeo = makeMingCurvedEaveGeo(11.8, 1.45, 0.64, 0.08, 0.095, 1);
    const rearEave = new THREE.Mesh(rearEaveGeo, glazedEaveMats || glazedTileMat);
    rearEave.rotation.y = Math.PI * 0.5; // projects outward along -Z from rear portico!
    rearEave.position.set(0, CEIL_Y + 0.12, Z_BACK - 0.05);
    const rearRidge = new THREE.Mesh(new THREE.BoxGeometry(11.9, 0.10, 0.14), bronzeMat);
    rearRidge.position.set(0, CEIL_Y + 0.78, Z_BACK + 0.02);
    group.add(rearEave, rearRidge);
  }

  // 6 Monumental Interior Ming Cinnabar Pillars (三进六柱殿内金柱) rooted cleanly on flat 5.32m floor!
  for (const pz of [-96.75, -99.85, -103.10]) {
    for (const sd of [-1, 1]) {
      const px = sd * 2.75;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.31, 0.42, 16), basaltMat);
      base.position.set(px, floorTopY + 0.21, pz);
      const shaftH = CEIL_Y - (floorTopY + 0.40) - 0.20;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.205, shaftH, 16), redPillarMat || redWallMat);
      shaft.position.set(px, floorTopY + 0.40 + shaftH * 0.5, pz);
      const colRing = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.09, 16), bronzeMat);
      colRing.position.set(px, CEIL_Y - 0.46, pz);
      group.add(base, shaft, colRing);
    }
  }

  // 4 Suspended Hexagonal Ming Silk Palace Lanterns (两进四盏暖光宫灯 — visible right inside the open doorway!)
  const lanternGlowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float r = length((vUv - 0.5) * 2.0);
        if (r > 1.0) discard;
        float flick = 0.88 + 0.12 * sin(uTime * 2.3) * cos(uTime * 1.5 + 0.7);
        float softEdge = 1.0 - smoothstep(0.22, 1.0, r);
        float a = exp(-r * r * 4.2) * softEdge * 0.34 * flick;
        gl_FragColor = vec4(1.0, 0.68, 0.26, a);
      }
    `
  });

  for (const lz of [-97.55, -100.85]) {
    for (const sd of [-1, 1]) {
      const lx = sd * 1.66;
      const ly = 8.48;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, CEIL_Y - ly - 0.35, 6), darkBronzeMat);
      rod.position.set(lx, (CEIL_Y + ly + 0.35) * 0.5, lz);
      const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.10, 6), darkBronzeMat);
      topCap.position.set(lx, ly + 0.32, lz);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.44, 6), amberLanternMat);
      core.position.set(lx, ly + 0.05, lz);
      const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.09, 6), bronzeMat);
      botCap.position.set(lx, ly - 0.21, lz);
      const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.045, 0.26, 6), redWallMat);
      tassel.position.set(lx, ly - 0.38, lz);
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.7), lanternGlowMat);
      halo.position.set(lx, ly + 0.05, lz + 0.02);
      halo.renderOrder = 2;
      group.add(rod, topCap, core, botCap, tassel, halo);
    }
  }

  /* --------------------------------------------------------------------------
     4. COMPLETELY FLAT SANCTUARY FLOOR (金砖青石平地过堂, y = 5.32m, ZERO interior steps!)
     -------------------------------------------------------------------------- */
  const hallFloor = new THREE.Mesh(new THREE.BoxGeometry(VEST_HALF_W * 2 + 0.6, 2.40, VEST_DEPTH + 0.6), stoneMat);
  hallFloor.position.set(0, floorTopY - 1.20, VEST_MID_Z);
  hallFloor.receiveShadow = true;
  group.add(hallFloor);

  // Subtle inlaid antique-bronze imperial runner lines guiding the gaze smoothly down the level hall axis
  for (const sd of [-1, 1]) {
    const runnerTrim = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.016, VEST_DEPTH - 0.3), bronzeMat);
    runnerTrim.position.set(sd * 1.48, floorTopY + 0.008, VEST_MID_Z);
    group.add(runnerTrim);
  }

  // Warm sanctuary candlelight pool gently illuminating the level hall floor inside the open doorway
  const floorGlowMat = new THREE.MeshBasicMaterial({
    color: 0xd89142,
    transparent: true,
    opacity: 0.15,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const floorGlow = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 7.2), floorGlowMat);
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.set(0, floorTopY + 0.016, VEST_MID_Z);
  group.add(floorGlow);

  /* --------------------------------------------------------------------------
     5. LUMINOUS PARTING SANCTUARY CLOUD VEIL (紫霄后轩 · 出殿云幕, z = -103.25)
        - Viewed from the front plaza through the open doors: softly screens the
          distant Act 3 mountain stairway behind luminous warm morning mist so the
          hall interior reads as a pure, serene, deep Ming sanctuary (ZERO outdoor
          stairs or second gate breaking immersion!).
        - As the camera walks through the level hall (-95.5 -> -102.4): the mist
          gently parts outward from the center and dissolves cleanly into mountain air!
     -------------------------------------------------------------------------- */
  const veilMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: cloudSeaRealTex || null },
      uTime: { value: 0 },
      uOpacity: { value: 0.94 },
      uPart: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uPart;
      varying vec2 vUv;
      void main() {
        if (uOpacity < 0.006) discard;
        vec2 uv1 = vUv * vec2(1.4, 1.1) + vec2(uTime * 0.016, -uTime * 0.006);
        vec2 uv2 = vUv * vec2(2.3, 1.7) - vec2(uTime * 0.011,  uTime * 0.008);
        float n = texture2D(uMap, uv1).r * 0.62 + texture2D(uMap, uv2).r * 0.38;

        // Smooth radial iris parting from center as camera walks through hall toward rear portico
        vec2 c = (vUv - vec2(0.5, 0.44)) * vec2(1.25, 1.0);
        float r = length(c) + (n - 0.5) * 0.24;
        float partMask = smoothstep(uPart * 1.15 - 0.22, uPart * 1.15 + 0.16, r);

        // Deep warm incense-amber sanctuary interior from outside -> brightening into mountain mist as you walk through!
        vec3 warmGold = mix(vec3(0.24, 0.16, 0.10), vec3(0.46, 0.34, 0.22), uPart);
        vec3 silkMist = mix(vec3(0.54, 0.56, 0.58), vec3(0.80, 0.84, 0.86), uPart);
        vec3 col = mix(warmGold, silkMist, smoothstep(0.14, 0.88, vUv.y) * 0.68 + n * 0.22);
        float centerSun = exp(-dot(c * vec2(1.5, 1.2), c * vec2(1.5, 1.2)) * 2.2);
        col += vec3(0.28, 0.19, 0.09) * centerSun * (1.0 - uPart * 0.65);

        float alpha = clamp((0.84 + 0.16 * n) * partMask * uOpacity, 0.0, 0.96);
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const veilMesh = new THREE.Mesh(new THREE.PlaneGeometry(REAR_OPEN_HALF_W * 2 + 0.2, CEIL_Y - floorTopY + 0.1), veilMat);
  veilMesh.position.set(0, (CEIL_Y + floorTopY) * 0.5, Z_BACK + 0.25);
  veilMesh.renderOrder = 2;
  group.add(veilMesh);

  return {
    group,
    update(t, visible, camZ = -70.0) {
      group.visible = visible;
      lanternGlowMat.uniforms.uTime.value = t;
      // Smoothly part & dissolve rear sanctuary mist ONLY after entering the palace (-95.4 -> -102.4)!
      const partT = 1.0 - THREE.MathUtils.smoothstep(camZ, -102.4, -95.4);
      veilMat.uniforms.uTime.value = t;
      veilMat.uniforms.uPart.value = partT;
      veilMat.uniforms.uOpacity.value = visible ? (0.94 * (1.0 - THREE.MathUtils.smoothstep(partT, 0.35, 0.98))) : 0.0;
      veilMesh.visible = visible && veilMat.uniforms.uOpacity.value > 0.01;
    }
  };
}
