import * as THREE from 'three';
import type { WindowEntry } from '../packages/sanctuary';
import type { CorridorWindow, ZixiaoHotspot } from '../packages/topography';

/**
 * Strongly typed inspection target descriptor replacing untyped legacy `state.inspecting` payloads.
 */
export interface InspectTarget {
  kind: string;
  id?: string;
  title?: string;
  subtitle?: string;
  tag?: string;
  seal?: string;
  quote?: string;
  meta?: string;
  stopP?: number;
  viewP?: number;
  camPos: THREE.Vector3;
  lookPos: THREE.Vector3;
  orbitCenter?: THREE.Vector3;
  orbitRadius?: number;
  orbitY?: number;
  orbitAmp?: number;
  orbitT0?: number;
  win?: CorridorWindow;
  winIdx?: number;
  winEntry?: WindowEntry;
  spot?: ZixiaoHotspot;
  spotIdx?: number;
  hotspot?: unknown;
  indexLabel?: string;
  indexNum?: string;
  canRepaint?: boolean;
  canExplode?: boolean;
}

export interface AppRouteState {
  targetP: number;
  currentP: number;
  prevP: number;
  atmoP: number;
  jumpTargetP: number | null;
  lastKnownAlt: number;
  wheelExitGuard: number;
  portalZooming: boolean;
  portalProgress: number;
}

export interface AppInteractionState {
  inspecting: InspectTarget | null;
  hoveredObj: THREE.Object3D | null;
  beamsExploded: boolean;
  beamsExplodeVal: number;
  sealCharge: number;
  sealChargeCur: number;
  masterSeen: boolean;
  beamsOpened: boolean;
  bgVisible: boolean;
  mouseNdc: THREE.Vector2;
  mouseSmooth: THREE.Vector2;
  cursorWorld: THREE.Vector3;
  act2CurtainVis: number;
  act4CurtainVis: number;
}

export interface AppCameraState {
  curPos: THREE.Vector3;
  curLook: THREE.Vector3;
  simTime: number;
  entrySettleAt: number;
}

export interface AppRuntimeState {
  heroReady: boolean;
  assetsReady: boolean;
  entered: boolean;
  interludeActive: boolean;
  revealed3DForRun: boolean;
  glPaused: boolean;
  epiloguePaused: boolean;
  inEpilogue: boolean;
  modalOpen: boolean;
  audioOn: boolean;
  preferredSound: boolean;
  pageDisposed: boolean;
}

export interface AppMemoryState {
  dwellByWindow: Record<string, number>;
  dwellByStage: Record<string, number>;
  unlockedWonders: Set<string>;
}

export interface AppState {
  readonly route: AppRouteState;
  readonly interaction: AppInteractionState;
  readonly camera: AppCameraState;
  readonly runtime: AppRuntimeState;
  readonly memory: AppMemoryState;
}

export interface AppMemoryStats {
  dwellByWindow: Record<string, number>;
  dwellByStage: Record<string, number>;
  unlockedWonders: string[];
  lastKnownAlt: number;
}

export interface AppMemoryFlags {
  masterSeen: boolean;
  beamsOpened: boolean;
  beamsExploded: boolean;
}

export interface AppStore {
  readonly state: AppState;
  recordWindowDwell(id: string, dt: number): void;
  recordStageDwell(id: string, dt: number): void;
  unlockWonder(id: string): boolean;
  resetDwell(): void;
  getMemoryStats(): AppMemoryStats;
  getMemoryFlags(): AppMemoryFlags;
}

function isSafeRecordKey(key: string): boolean {
  return Boolean(key) && key !== '__proto__' && key !== 'constructor' && key !== 'prototype';
}

function accumulateDwell(target: Record<string, number>, id: string, dt: number): void {
  if (!isSafeRecordKey(id) || !Number.isFinite(dt) || dt <= 0) return;
  const prev = Object.hasOwn(target, id) ? (target[id] ?? 0) : 0;
  target[id] = prev + dt;
}

function clearRecord(target: Record<string, number>): void {
  for (const key of Object.keys(target)) {
    delete target[key];
  }
}

/**
 * Creates the sealed, partitioned application store replacing legacy untyped globals.
 */
export function createAppStore(): AppStore {
  const route: AppRouteState = Object.seal({
    targetP: 0.0,
    currentP: 0.0,
    prevP: 0.0,
    atmoP: 0.0,
    jumpTargetP: null,
    lastKnownAlt: 180,
    wheelExitGuard: 0,
    portalZooming: false,
    portalProgress: 0.0,
  });

  const interaction: AppInteractionState = Object.seal({
    inspecting: null,
    hoveredObj: null,
    beamsExploded: false,
    beamsExplodeVal: 0.0,
    sealCharge: 0,
    sealChargeCur: 0,
    masterSeen: false,
    beamsOpened: false,
    bgVisible: false,
    mouseNdc: new THREE.Vector2(0, 0),
    mouseSmooth: new THREE.Vector2(0, 0),
    cursorWorld: new THREE.Vector3(999, 0, 999),
    act2CurtainVis: 0,
    act4CurtainVis: 0,
  });

  const camera: AppCameraState = Object.seal({
    curPos: new THREE.Vector3(0, 1.42, 5.4),
    curLook: new THREE.Vector3(0.0, 1.72, -26.0),
    simTime: 0,
    entrySettleAt: -99,
  });

  const runtime: AppRuntimeState = Object.seal({
    heroReady: false,
    assetsReady: false,
    entered: false,
    interludeActive: false,
    revealed3DForRun: false,
    glPaused: false,
    epiloguePaused: false,
    inEpilogue: false,
    modalOpen: false,
    audioOn: false,
    preferredSound: true,
    pageDisposed: false,
  });

  const memory: AppMemoryState = Object.seal({
    dwellByWindow: {},
    dwellByStage: {},
    unlockedWonders: new Set<string>(),
  });

  const state: AppState = Object.seal({
    route,
    interaction,
    camera,
    runtime,
    memory,
  });

  return {
    state,
    recordWindowDwell(id: string, dt: number): void {
      accumulateDwell(memory.dwellByWindow, id, dt);
    },
    recordStageDwell(id: string, dt: number): void {
      accumulateDwell(memory.dwellByStage, id, dt);
    },
    unlockWonder(id: string): boolean {
      if (!isSafeRecordKey(id) || memory.unlockedWonders.has(id)) return false;
      memory.unlockedWonders.add(id);
      return true;
    },
    resetDwell(): void {
      clearRecord(memory.dwellByWindow);
      clearRecord(memory.dwellByStage);
    },
    getMemoryStats(): AppMemoryStats {
      return {
        dwellByWindow: { ...memory.dwellByWindow },
        dwellByStage: { ...memory.dwellByStage },
        unlockedWonders: Array.from(memory.unlockedWonders),
        lastKnownAlt: route.lastKnownAlt,
      };
    },
    getMemoryFlags(): AppMemoryFlags {
      return {
        masterSeen: interaction.masterSeen,
        beamsOpened: interaction.beamsOpened,
        beamsExploded: interaction.beamsExploded,
      };
    },
  };
}
