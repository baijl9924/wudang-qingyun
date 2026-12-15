import { describe, expect, it } from 'vitest';
import {
  BEAMS_INFO,
  CAMERA_ROUTE,
  CLEAR,
  CONVERGE,
  DAWN_MARKS,
  DRAGON_INFO,
  FEISHU_INFO,
  GOLDEN_HALL_INFO,
  HIT,
  REALM_CHAPTERS,
  RECALL,
  RED_WALL_HALF_T,
  SEAL,
  STAGES,
  STAIR_HEIGHT,
  STAIR_STEPS,
  STAIR_Z0,
  STAIR_Z1,
  STOP_CATALOG,
  SUMMIT_STATIONS,
  TAIJI_CLOUD_INFO,
  TAIJI_MASTER_INFO,
  TERRACE1_WATER_BOUNDS,
  TERRACE1_Y,
  TERRACE2_Y,
  TERRACE3_Y,
  TERRACE4_Y,
  TWELVE_BEAMS_INFO,
  VIEW,
  WINDOWS,
  XUANWU_INFO,
  ZIXIAO_CENSER_INFO,
  ZIXIAO_HOTSPOTS,
  computeRouteAudioState,
  computeSummitCameraFov,
  computeSummitDawnState,
  createSummitWalk,
  getActiveTerraceIdx,
  getStageForProgress,
  isPointInTerrace1Water,
  redWallCenterX,
  redWallInnerX,
  redWallRotY,
  resolveRedWallBayHalfWidth,
  resolveTerraceChimeTransition,
  sampleRoute,
  selectMemory,
  stations,
  stepSummitEnvSwap,
  type RouteSampleMutable,
  type SummitEnvSwapState,
  type SummitWalkStatePort,
} from '../index';

describe('topography route, constants & spatial bounds', () => {
  it('exports canonical terrace, stair, and red-wall geometry constants', () => {
    expect(TERRACE1_Y).toBe(0.0);
    expect(TERRACE2_Y).toBe(3.6);
    expect(TERRACE3_Y).toBe(9.2);
    expect(TERRACE4_Y).toBe(16.0);
    expect(STAIR_Z0).toBe(-50.2);
    expect(STAIR_Z1).toBe(-66.2);
    expect(STAIR_HEIGHT).toBeCloseTo(3.6, 10);
    expect(STAIR_STEPS).toBe(14);
    expect(RED_WALL_HALF_T).toBe(0.31);
    expect(resolveRedWallBayHalfWidth(3.4)).toBeCloseTo(3.4 * 0.5 + 0.28, 10);
  });

  it('computes Terrace 1 Nine-Bend Red Wall curve equations consistently', () => {
    expect(redWallInnerX(0)).toBeCloseTo(redWallCenterX(0) - 0.33, 12);
    expect(redWallCenterX(4.0)).toBeCloseTo(5.85, 12);
    expect(redWallCenterX(10.0)).toBeCloseTo(redWallCenterX(4.0), 12);
    expect(redWallCenterX(-51.0)).toBeCloseTo(5.85 + Math.sin(Math.PI * 1.8) * 0.34, 12);
    expect(redWallCenterX(-80.0)).toBeCloseTo(redWallCenterX(-51.0), 12);

    const taizipoWall = WINDOWS[0]!;
    expect(taizipoWall.id).toBe('taizipo_wall');
    expect(taizipoWall.pos[0]).toBeCloseTo(redWallInnerX(-17.5) - 0.09, 12);
    expect(taizipoWall.rotY).toBeCloseTo(redWallRotY(-17.5), 12);
  });

  it('samples route endpoints, monotonic altitude, Hermite midpoints, and zero-alloc mutable target', () => {
    const start = sampleRoute(0);
    expect(start.alt).toBe(180);
    expect(start.pos).toEqual([0.0, 1.42, 5.4]);
    expect(start.look).toEqual([0.0, 1.72, -26.0]);

    const end = sampleRoute(1);
    expect(end.alt).toBe(1612);
    expect(end.pos).toEqual([0.0, 19.65, -214.0]);
    expect(end.look).toEqual([0.0, 20.35, -229.2]);

    // Clamping & NaN fallback
    expect(sampleRoute(-0.5)).toEqual(start);
    expect(sampleRoute(1.5)).toEqual(end);
    expect(sampleRoute(Number.NaN)).toEqual(start);

    // Exact match at every CAMERA_ROUTE keyframe & monotonic non-decreasing altitude
    let prevAlt = 0;
    for (const stop of CAMERA_ROUTE) {
      const sample = sampleRoute(stop.p);
      expect(sample.alt).toBe(stop.alt);
      expect(sample.alt).toBeGreaterThanOrEqual(prevAlt);
      prevAlt = sample.alt;
      expect(sample.pos[0]).toBeCloseTo(stop.pos[0], 10);
      expect(sample.pos[1]).toBeCloseTo(stop.pos[1], 10);
      expect(sample.pos[2]).toBeCloseTo(stop.pos[2], 10);
    }

    // Hermite midpoint between stop 0 (p=0.0, alt=180) and stop 1 (p=0.06, alt=390)
    const mid = sampleRoute(0.03);
    expect(mid.alt).toBe(Math.round((180 + 390) * 0.5));
    expect(mid.pos[2]).toBeCloseTo((5.4 + -2.0) * 0.5, 10);

    // Zero-allocation caller-supplied target
    const mutableOut: RouteSampleMutable = { pos: [0, 0, 0], look: [0, 0, 0], alt: 0 };
    const returned = sampleRoute(0.88, mutableOut);
    expect(returned).toBe(mutableOut);
    expect(mutableOut.alt).toBe(1612);
    expect(mutableOut.pos[2]).toBeLessThan(-195);
  });

  it('resolves Terrace 1 water bounds strictly on open interior', () => {
    expect(TERRACE1_WATER_BOUNDS).toEqual({
      minX: -4.2,
      maxX: 5.4,
      minZ: -50.0,
      maxZ: 5.5,
    });
    expect(isPointInTerrace1Water(0, -2.6)).toBe(true);
    expect(isPointInTerrace1Water(-4.19, -49.99)).toBe(true);
    expect(isPointInTerrace1Water(-4.2, -2.6)).toBe(false);
    expect(isPointInTerrace1Water(5.4, -2.6)).toBe(false);
    expect(isPointInTerrace1Water(0, -50.0)).toBe(false);
    expect(isPointInTerrace1Water(0, 5.5)).toBe(false);
    expect(isPointInTerrace1Water(Number.NaN, -2.6)).toBe(false);
    expect(isPointInTerrace1Water(0, Infinity)).toBe(false);
  });

  it('resolves stage progression and active terrace index boundaries', () => {
    expect(STAGES).toHaveLength(8);
    expect(STAGES[0]?.maxP).toBe(0.085);
    expect(getStageForProgress(0.0).idx).toBe(0);
    expect(getStageForProgress(0.085).idx).toBe(0);
    expect(getStageForProgress(0.086).idx).toBe(1);
    expect(getStageForProgress(0.45).idx).toBe(3);
    expect(getStageForProgress(0.92).idx).toBe(6);
    expect(getStageForProgress(0.99).idx).toBe(7);
    expect(getStageForProgress(0.99, { inEpilogue: false }).idx).toBe(6);
    expect(getStageForProgress(0.99, { inEpilogue: true }).idx).toBe(7);
    expect(getStageForProgress(Number.NaN).idx).toBe(0);

    expect(getActiveTerraceIdx(5.4)).toBe(0);
    expect(getActiveTerraceIdx(-59.4)).toBe(0);
    expect(getActiveTerraceIdx(-59.5)).toBe(1);
    expect(getActiveTerraceIdx(-97.9)).toBe(1);
    expect(getActiveTerraceIdx(-98.0)).toBe(2);
    expect(getActiveTerraceIdx(-169.9)).toBe(2);
    expect(getActiveTerraceIdx(-170.0)).toBe(3);
    expect(getActiveTerraceIdx(-214.0)).toBe(3);
    expect(getActiveTerraceIdx(Number.NaN)).toBe(0);
  });

  it('preserves canonical windows, hotspots, info copy, stop catalog, and realm chapters without legacy 时辰帖', () => {
    expect(WINDOWS).toHaveLength(7);
    expect(ZIXIAO_HOTSPOTS).toHaveLength(3);
    expect(BEAMS_INFO).toBe(TWELVE_BEAMS_INFO);
    expect(TAIJI_MASTER_INFO.id).toBe('taiji_master');
    expect(TAIJI_MASTER_INFO.motifId).toBe('taizipo_redwall');
    expect(TAIJI_CLOUD_INFO.id).toBe('taiji_cloud');
    expect(ZIXIAO_CENSER_INFO.id).toBe('zixiao_censer');
    expect(DRAGON_INFO.id).toBe('dragon_incense');
    expect(FEISHU_INFO.id).toBe('feishu_nanyan');
    expect(GOLDEN_HALL_INFO.id).toBe('golden_hall_3d');
    expect(XUANWU_INFO.id).toBe('xuanwu_summit');

    expect(STOP_CATALOG).toHaveLength(18);
    expect(STOP_CATALOG.map((s) => s.id)).toEqual([
      'taizipo_wall',
      'taizipo_steps',
      'fuzhen_gate',
      'twelve_beams',
      'taiji_master',
      'taiji_cloud',
      'zixiao_plaque',
      'zixiao_dougong',
      'zixiao_tiles',
      'zixiao_censer',
      'nanyan_dragon',
      'nanyan_overview',
      'feishu_nanyan',
      'nanyan_ancient_path',
      'wudang_mists_cliff',
      'dragon_incense',
      'golden_hall_3d',
      'xuanwu_summit',
    ]);
    expect(REALM_CHAPTERS.map((c) => [c.id, c.altFallback])).toEqual([
      ['gate', 180],
      ['redwall', 600],
      ['zixiao', 780],
      ['nanyan', 1050],
      ['jinding', 1612],
    ]);

    const serialized = JSON.stringify({
      WINDOWS,
      ZIXIAO_HOTSPOTS,
      BEAMS_INFO,
      ZIXIAO_CENSER_INFO,
      TAIJI_MASTER_INFO,
      TAIJI_CLOUD_INFO,
      DRAGON_INFO,
      FEISHU_INFO,
      GOLDEN_HALL_INFO,
      XUANWU_INFO,
      STAGES,
      STOP_CATALOG,
      REALM_CHAPTERS,
    });
    expect(serialized).not.toContain('时辰帖');
    expect(serialized).toContain('时辰笺');
  });
});

describe('#34 summit dawn choreography', () => {
  it('exposes DAWN_MARKS and progresses smoothly from cold mist through twilight starfall to molten dawn at 0.968', () => {
    expect(DAWN_MARKS).toEqual({
      MIST_IN_START: 0.72,
      RIM_GOLD_START: 0.78,
      RIDGE_REVEAL_START: 0.818,
      RECALL_VIEW_P: 0.855,
      HALL_LIT_START: 0.922,
      XUANWU_VIEW_START: 0.926,
      QUIET_VIEW_START: 0.962,
      DAWN_COMPLETE_P: 0.968,
    });

    const pre = computeSummitDawnState(0.5);
    expect(pre.coldMistMix).toBe(0);
    expect(pre.dawnProgress).toBe(0);
    expect(pre.starChargeMix).toBe(0);
    expect(pre.envSlot).toBe('dawn');
    expect(pre.settledAt92).toBe(false);

    const mistPeak = computeSummitDawnState(0.76);
    expect(mistPeak.coldMistMix).toBeCloseTo(1, 6);
    expect(mistPeak.starChargeMix).toBe(0);
    expect(mistPeak.envSlot).toBe('hold');
    expect(mistPeak.envSwapDip).toBeCloseTo(1, 6);
    expect(mistPeak.portalMistCap).toBeCloseTo(0.1, 6);
    expect(mistPeak.coldMistDensity).toBe(0.0235);

    const ridge = computeSummitDawnState(0.84);
    expect(ridge.envSlot).toBe('sunrise');
    expect(ridge.cloudRimMix).toBeCloseTo(0.4, 6);
    expect(ridge.ridgeGlintMix).toBeGreaterThan(0);
    expect(ridge.ridgeGlintMix).toBeLessThanOrEqual(0.48);
    expect(ridge.xuanwuSilhouetteMix).toBeGreaterThan(0);
    expect(ridge.starChargeMix).toBeGreaterThan(0);
    expect(ridge.starChargeMix).toBeLessThan(1);
    expect(ridge.hallBodyMix).toBe(0);
    expect(ridge.xuanwuMix).toBe(0);

    // At recall entry (0.855 -> 0.90): cool twilight prototype holds while Northern 7 Stars reach full charge
    const twilightRecall = computeSummitDawnState(0.88);
    expect(twilightRecall.cloudRimMix).toBeCloseTo(0.4, 6);
    expect(twilightRecall.curtainUpperOpen).toBeCloseTo(0.5, 6);
    expect(twilightRecall.ridgeGlintMix).toBeCloseTo(0.48, 6);
    expect(twilightRecall.xuanwuSilhouetteMix).toBe(1);
    expect(twilightRecall.starChargeMix).toBe(1);
    expect(twilightRecall.curtainLowerOpen).toBeCloseTo(0.14, 6);
    expect(twilightRecall.hallBodyMix).toBe(0);
    expect(twilightRecall.xuanwuMix).toBe(0);
    expect(twilightRecall.dawnProgress).toBeCloseTo(0.4 * 0.14 + 0.48 * 0.22, 6);
    expect(twilightRecall.settledAt92).toBe(false);

    // At DAWN_COMPLETE_P (0.968): molten golden solidification completes
    const solidified = computeSummitDawnState(0.968);
    expect(solidified.settledAt92).toBe(true);
    expect(solidified.coldMistMix).toBe(0);
    expect(solidified.cloudRimMix).toBe(1);
    expect(solidified.curtainUpperOpen).toBe(1);
    expect(solidified.curtainLowerOpen).toBe(1);
    expect(solidified.ridgeGlintMix).toBe(1);
    expect(solidified.hallBodyMix).toBe(1);
    expect(solidified.xuanwuSilhouetteMix).toBe(1);
    expect(solidified.starChargeMix).toBe(1);
    expect(solidified.xuanwuMix).toBe(1);
    expect(solidified.quietSummitMix).toBeGreaterThan(0);

    // By 0.986: quiet majestic Golden Summit viewing frame fully settled
    const settled = computeSummitDawnState(0.986);
    expect(settled.settledAt92).toBe(true);
    expect(settled.quietSummitMix).toBe(1);
    expect(settled.dawnProgress).toBeCloseTo(1, 15);
    expect(settled.windScale).toBeCloseTo(1.0 - 0.22 - 0.17, 6);
  });

  it('honors reducedMotion and lowTier degradation in computeSummitDawnState', () => {
    const reduced = computeSummitDawnState(0.76, { reducedMotion: true });
    expect(reduced.reducedMotion).toBe(true);
    expect(reduced.envSwapDip).toBe(0);
    expect(reduced.portalMistCap).toBe(0);

    const low = computeSummitDawnState(0.76, { lowTier: true });
    expect(low.lowTier).toBe(true);
    expect(low.coldMistDensity).toBe(0.021);
    expect(low.portalMistCap).toBe(0);
  });

  it('computes route-driven audio state decoupled from inspect viewP', () => {
    const zixiao = computeRouteAudioState(0.48);
    expect(zixiao.currentP).toBe(0.48);
    expect(zixiao.morningMix).toBe(1);
    expect(zixiao.nanyanEnter).toBe(0);

    const nanyan = computeRouteAudioState(0.64);
    expect(nanyan.nanyanEnter).toBe(1);
    expect(nanyan.nanyanMix).toBe(1);

    const customDawn = computeSummitDawnState(0.88);
    const summit = computeRouteAudioState(0.88, customDawn);
    expect(summit.summitMix).toBe(customDawn.dawnProgress);
    expect(summit.nanyanMix).toBeCloseTo(1 - customDawn.dawnProgress, 10);
    expect(summit.ridgeGlintMix).toBe(customDawn.ridgeGlintMix);
  });

  it('resolves terrace chime transitions cleanly across forward climb, muted unmute, and jumps (#22 & #34)', () => {
    // Muted climb to summit silently syncs tier to 2, so unmuting later never replays Zixiao or summit chimes
    const mutedAtZixiao = resolveTerraceChimeTransition(0, {
      routeP: 0.48,
      prevRouteP: 0.45,
      morningMix: 1.0,
      audioOn: false,
    });
    expect(mutedAtZixiao).toEqual({ nextTier: 1, cue: null });

    const mutedAtTwilight = resolveTerraceChimeTransition(mutedAtZixiao.nextTier, {
      routeP: 0.88,
      prevRouteP: 0.85,
      morningMix: 1.0,
      ridgeGlintMix: 0.48,
      audioOn: false,
    });
    expect(mutedAtTwilight).toEqual({ nextTier: 1, cue: null });

    const mutedAtSummit = resolveTerraceChimeTransition(mutedAtTwilight.nextTier, {
      routeP: 0.94,
      prevRouteP: 0.9,
      morningMix: 1.0,
      ridgeGlintMix: 0.78,
      audioOn: false,
    });
    expect(mutedAtSummit).toEqual({ nextTier: 2, cue: null });

    const unmutedAfterArrive = resolveTerraceChimeTransition(mutedAtSummit.nextTier, {
      routeP: 0.95,
      prevRouteP: 0.94,
      morningMix: 1.0,
      ridgeGlintMix: 0.95,
      audioOn: true,
    });
    expect(unmutedAfterArrive).toEqual({ nextTier: 2, cue: null });

    // Live audio climb triggers Zixiao chord once, stays silent during twilight recall, then fires summit bell once at >= 0.928
    const enterZixiao = resolveTerraceChimeTransition(0, {
      routeP: 0.46,
      prevRouteP: 0.44,
      morningMix: 0.85,
      audioOn: true,
    });
    expect(enterZixiao).toEqual({ nextTier: 1, cue: 'zixiao' });

    const twilightBeforeBreak = resolveTerraceChimeTransition(1, {
      routeP: 0.88,
      prevRouteP: 0.855,
      morningMix: 1.0,
      ridgeGlintMix: 0.48,
      audioOn: true,
    });
    expect(twilightBeforeBreak).toEqual({ nextTier: 1, cue: null });

    const enterSummit = resolveTerraceChimeTransition(1, {
      routeP: 0.928,
      prevRouteP: 0.92,
      morningMix: 1.0,
      ridgeGlintMix: 0.64,
      audioOn: true,
    });
    expect(enterSummit).toEqual({ nextTier: 2, cue: 'summit' });

    // Back-and-forth scrubbing inside 70%-96% does not re-trigger summit bell
    const back = resolveTerraceChimeTransition(2, {
      routeP: 0.78,
      prevRouteP: 0.93,
      morningMix: 1.0,
      ridgeGlintMix: 0.0,
      audioOn: true,
    });
    expect(back).toEqual({ nextTier: 2, cue: null });

    // Programmatic jump / large delta suppresses cues
    const jump = resolveTerraceChimeTransition(0, {
      routeP: 0.46,
      prevRouteP: 0.1,
      morningMix: 0.9,
      audioOn: true,
    });
    expect(jump).toEqual({ nextTier: 1, cue: null });

    const jumpFlag = resolveTerraceChimeTransition(0, {
      routeP: 0.46,
      prevRouteP: 0.45,
      morningMix: 0.9,
      audioOn: true,
      programmaticJump: true,
    });
    expect(jumpFlag).toEqual({ nextTier: 1, cue: null });

    // Returning below 0.20 resets tier back to 0
    const resetLow = resolveTerraceChimeTransition(2, {
      routeP: 0.15,
      prevRouteP: 0.18,
      audioOn: true,
    });
    expect(resetLow).toEqual({ nextTier: 0, cue: null });
  });

  it('computes summit camera FOV with 9:20 portrait widening capped at 76 degrees', () => {
    expect(computeSummitCameraFov(0.2, { aspect: 16 / 9 })).toBeCloseTo(44.5, 6);
    expect(computeSummitCameraFov(0.92, { aspect: 16 / 9 })).toBeCloseTo(53.5, 6);
    expect(computeSummitCameraFov(0.92, { aspect: 16 / 9, inspecting: true })).toBeCloseTo(38.0, 6);

    const portrait920 = computeSummitCameraFov(0.92, { aspect: 9 / 20 });
    expect(portrait920).toBeGreaterThan(53.5);
    expect(portrait920).toBeLessThanOrEqual(76.0);

    // Extreme narrow aspect still strictly capped <= 76 degrees
    const ultraNarrow = computeSummitCameraFov(0.92, {
      aspect: 0.2,
      vel: 2.0,
      sealChargeCur: 0,
    });
    expect(ultraNarrow).toBe(76.0);

    // Acts 1-3 remain unaffected by portrait widening
    expect(computeSummitCameraFov(0.45, { aspect: 9 / 20 })).toBeCloseTo(44.5, 6);

    // Inspecting in portrait applies partial 0.45 portrait factor
    const inspectPortrait = computeSummitCameraFov(0.92, {
      aspect: 9 / 20,
      inspecting: true,
    });
    expect(inspectPortrait).toBeGreaterThan(38.0);
    expect(inspectPortrait).toBeLessThan(76.0);

    // reducedMotion removes cliff/vel/seal kicks
    expect(
      computeSummitCameraFov(0.64, { aspect: 16 / 9, vel: 1.0, reducedMotion: true }),
    ).toBeCloseTo(44.5, 6);
  });

  it('steps HDRI environment swap smoothly and upgrades fallback once under reducedMotion', () => {
    const reducedState: SummitEnvSwapState = { activeKey: 'fallback', swapMul: 1.0 };
    expect(
      stepSummitEnvSwap(reducedState, {
        envSlot: 'sunrise',
        hasDawn: true,
        hasSunrise: true,
        reducedMotion: true,
      }),
    ).toEqual({ swapTo: 'dawn', swapMul: 1.0 });
    expect(reducedState.activeKey).toBe('dawn');
    expect(
      stepSummitEnvSwap(reducedState, {
        envSlot: 'sunrise',
        hasDawn: true,
        hasSunrise: true,
        reducedMotion: true,
      }),
    ).toEqual({ swapTo: null, swapMul: 1.0 });

    const liveState: SummitEnvSwapState = { activeKey: 'dawn', swapMul: 1.0 };
    let swappedTo: string | null = null;
    for (let i = 0; i < 30; i += 1) {
      const res = stepSummitEnvSwap(liveState, {
        envSlot: 'sunrise',
        hasDawn: true,
        hasSunrise: true,
        dt: 1 / 60,
      });
      if (res.swapTo) swappedTo = res.swapTo;
    }
    expect(swappedTo).toBe('sunrise');
    expect(liveState.activeKey).toBe('sunrise');

    for (let i = 0; i < 120; i += 1) {
      stepSummitEnvSwap(liveState, {
        envSlot: 'sunrise',
        hasDawn: true,
        hasSunrise: true,
        dt: 1 / 60,
      });
    }
    expect(liveState.swapMul).toBe(1.0);
  });
});

describe('#32 summit walk kinematics & memory selection', () => {
  function fixture(p: number, reduced = false) {
    const s: SummitWalkStatePort = { currentP: p, targetP: p, inspecting: null };
    const c = createSummitWalk(s, reduced);
    function settle(): number {
      for (let i = 0; i < 360; i += 1) c.tick(1 / 60);
      return s.currentP;
    }
    return { s, c, settle };
  }

  it('maintains frame-rate invariance across 10, 15, 20, 30, 60, and 120 fps', () => {
    expect([VIEW, HIT, RECALL, CONVERGE, CLEAR, SEAL]).toEqual([
      0.855, 0.882, 0.904, 0.922, 0.966, 0.99,
    ]);
    for (const fps of [10, 15, 20, 30, 60, 120]) {
      const { c, s } = fixture(VIEW);
      const times: number[] = [];
      for (let i = 0; i < fps * 10 && s.currentP < SEAL; i += 1) {
        expect(c.wheel(800, (1000 * i) / fps)).toBe(false);
        expect(s.targetP).toBeLessThanOrEqual(s.currentP + 0.00586);
        const prev = s.currentP;
        expect(c.tick(1 / fps)).toBe(true);
        expect(s.currentP).toBeGreaterThanOrEqual(prev);
        expect(s.currentP).toBeLessThanOrEqual(SEAL);
        for (const n of [HIT, RECALL, CLEAR, SEAL]) {
          if (prev < n && s.currentP >= n) times.push((i + 1) / fps);
        }
      }
      expect(s.currentP).toBe(SEAL);
      expect(times).toHaveLength(4);
      expect(times[2]! - times[0]!).toBeGreaterThanOrEqual(3.8);
      expect(times[3]!).toBeGreaterThan(5.8);
      expect(times[3]!).toBeLessThan(8.6);
      // At SEAL, normal forward scrolling hands off smoothly into Epilogue with zero pull threshold
      expect(c.wheel(18, 10500)).toBe(true);
    }
  });

  it('preserves pre-summit lead cap, 0.9x Act 4 pace, and zero-threshold Epilogue handoff at SEAL', () => {
    // Pre-summit rapid scrolling stays tightly capped within currentP + 0.024
    const pre = fixture(0.2);
    for (let i = 0; i < 30; i += 1) {
      pre.c.wheel(400, i * 20);
    }
    expect(pre.s.targetP).toBeLessThanOrEqual(0.2 + 0.02401);

    // Act 4 approach (>= 0.808) scales wheel sensitivity to 0.9x compared with Acts 1-3
    const act2 = fixture(0.4);
    const act4Approach = fixture(0.82);
    act2.c.wheel(60, 0);
    act4Approach.c.wheel(60, 0);
    expect((act4Approach.s.targetP - 0.82) / (act2.s.targetP - 0.4)).toBeCloseTo(0.9, 6);

    // At SEAL, normal forward scroll exits immediately without any resistance threshold
    const { c, s } = fixture(SEAL);
    expect(c.wheel(24, 1200)).toBe(true);
    expect(c.drive(0.002, false)).toBe(true);

    // Reverse scroll at SEAL immediately steps back below SEAL into Act 4
    expect(c.wheel(-120, 1400)).toBe(false);
    expect(s.targetP).toBeLessThan(SEAL);
  });

  it('handles asymptotic landing at VIEW=0.855, decaying trackpad noise, and reverse past VIEW', () => {
    const { s, c, settle } = fixture(0.852);
    c.wheel(1800, 0);
    expect(settle()).toBe(VIEW);
    for (let i = 1; i < 36; i += 1) {
      c.wheel(90 * Math.pow(0.85, i), i * 17);
      c.tick(1 / 60);
    }
    expect(s.currentP).toBe(VIEW);
    c.wheel(120, 1000);
    expect(settle()).toBeCloseTo(VIEW + 0.00585, 6);
    c.wheel(120, 1050);
    c.tick(1 / 60);
    const p = s.currentP;
    c.wheel(-120, 1070);
    c.tick(1 / 60);
    expect(s.currentP).toBeLessThan(p);
    expect(settle()).toBe(VIEW);
    c.wheel(-120, 1100);
    expect(s.targetP).toBeLessThan(VIEW);
    expect(c.tick(0.03)).toBe(false);
  });

  it('clears queued station and residual inertia on reset(now)', () => {
    const { s, c, settle } = fixture(0.878);
    for (let i = 0; i < 16; i += 1) {
      c.wheel(100, 17 * i);
      c.tick(1 / 60);
    }
    expect(settle()).toBeGreaterThanOrEqual(HIT);
    expect(s.currentP).toBeLessThan(CONVERGE);
    const at = s.currentP;
    c.key(1, true, false);
    c.reset(2000);
    c.wheel(500, 2010);
    expect(settle()).toBe(at);
    c.wheel(500, 3000);
    c.tick(100);
    expect(s.currentP - at).toBeLessThanOrEqual(0.003);
  });

  it('steps through keyboard stations [0.855, 0.882, 0.904, 0.966, 0.99] in both normal and reduced motion', () => {
    expect(stations).toBe(SUMMIT_STATIONS);
    expect(SUMMIT_STATIONS).toEqual([0.855, 0.882, 0.904, 0.966, 0.99]);
    for (const reduced of [false, true]) {
      const { c, s, settle } = fixture(VIEW, reduced);
      for (const p of [HIT, RECALL, CLEAR, SEAL]) {
        expect(c.key(1, true, false)).toBe(false);
        expect(settle()).toBe(p);
        expect(c.key(1, true, true)).toBe(false);
        expect(settle()).toBe(p);
      }
      expect(c.key(1, true, false)).toBe(true);
      for (const p of [CLEAR, RECALL, HIT, VIEW]) {
        c.key(-1, true, false);
        expect(settle()).toBe(p);
      }
      c.key(-1, true, false);
      expect(s.targetP).toBeLessThan(VIEW);
    }
  });

  it('steps through stations via drive() under reduced motion', () => {
    const { c, settle } = fixture(VIEW, true);
    for (const p of [HIT, RECALL, CLEAR, SEAL]) {
      c.drive(0.01, true);
      expect(settle()).toBe(p);
      expect(c.drive(0.03, false)).toBe(false);
      expect(settle()).toBe(p);
    }
    expect(c.drive(0.01, true)).toBe(true);
  });

  it('selects summit memory motif and squirrel flag deterministically', () => {
    const stops = [
      { id: 'taizipo_wall', motifId: 'taizipo_redwall' },
      { id: 'zixiao_plaque', motifId: 'zixiao_music' },
      { id: 'golden_hall', motifId: 'jinding_dawn' },
    ];
    const pick = (
      dwellByWindow: Record<string, number>,
      flags: { masterSeen?: boolean; beamsOpened?: boolean; beamsExploded?: boolean } = {},
      unlockedWonders: string[] = [],
    ) => selectMemory({ stops, dwellByWindow, unlockedWonders }, flags);

    expect(pick({ golden_hall: 999 })).toEqual({ kind: 'steps', squirrel: false });
    expect(pick({}, {}, ['feishu_nanyan'])).toEqual({ kind: 'steps', squirrel: true });
    expect(pick({ taizipo_wall: 5, zixiao_plaque: 4 }).kind).toBe('wall');
    expect(pick({ taizipo_wall: 3, zixiao_plaque: 13 }).kind).toBe('roof');
    expect(
      pick({ twelve_beams: 6, zixiao_plaque: 30 }, { beamsOpened: true, beamsExploded: false })
        .kind,
    ).toBe('beams');
    expect(pick({}, {}, ['taiji_cloud']).kind).toBe('cloud');
    expect(
      pick({ taiji_master: 10, twelve_beams: 3 }, { masterSeen: true, beamsOpened: true }).kind,
    ).toBe('sleeve');
  });

  it('supports zero-allocation out-parameter reuse for dawn, audio, chime, and env-swap helpers', () => {
    const dawnScratch = { ...computeSummitDawnState(0) };
    const audioScratch = { ...computeRouteAudioState(0) };
    const chimeScratch = { ...resolveTerraceChimeTransition(0) };
    const envOutScratch = { swapTo: null as 'fallback' | 'dawn' | 'sunrise' | null, swapMul: 1 };

    for (const p of [0, 0.45, 0.76, 0.88, 0.94, 0.986]) {
      const refDawn = computeSummitDawnState(p, { reducedMotion: false, lowTier: false });
      const resDawn = computeSummitDawnState(
        p,
        { reducedMotion: false, lowTier: false },
        dawnScratch,
      );
      expect(resDawn).toBe(dawnScratch);
      expect(resDawn).toEqual(refDawn);

      const refAudio = computeRouteAudioState(p, refDawn);
      const resAudio = computeRouteAudioState(p, resDawn, audioScratch);
      expect(resAudio).toBe(audioScratch);
      expect(resAudio).toEqual(refAudio);

      const chimeOpts = {
        routeP: p,
        prevRouteP: Math.max(0, p - 0.02),
        morningMix: refAudio.morningMix,
        ridgeGlintMix: refAudio.ridgeGlintMix,
        audioOn: true,
      };
      const refChime = resolveTerraceChimeTransition(0, chimeOpts);
      const resChime = resolveTerraceChimeTransition(0, chimeOpts, chimeScratch);
      expect(resChime).toBe(chimeScratch);
      expect(resChime).toEqual(refChime);
    }

    const envStateA = { activeKey: 'dawn' as const, swapMul: 1 };
    const envStateB = { activeKey: 'dawn' as const, swapMul: 1 };
    const envOpts = { envSlot: 'sunrise' as const, hasSunrise: true, hasDawn: true, dt: 0.05 };
    const refSwap = stepSummitEnvSwap(envStateA, envOpts);
    const resSwap = stepSummitEnvSwap(envStateB, envOpts, envOutScratch);
    expect(resSwap).toBe(envOutScratch);
    expect(resSwap).toEqual(refSwap);
  });
});
