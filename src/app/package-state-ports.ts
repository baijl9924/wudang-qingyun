import type { OpeningAudioStatePort } from '../packages/audio';
import type { WindowsAndBeamsState, ZixiaoDioramaState } from '../packages/sanctuary';
import type { RecallStatePort } from '../packages/sanctuary/recall';
import type { WaterMirrorRuntimeState } from '../packages/water';
import type { AppStore } from './store';

export interface PackageStatePorts {
  readonly waterState: WaterMirrorRuntimeState;
  readonly audioState: OpeningAudioStatePort;
  readonly winBeamsState: WindowsAndBeamsState;
  readonly zixiaoState: ZixiaoDioramaState;
  readonly recallState: RecallStatePort;
}

/**
 * Projects the sealed `AppStore` into narrow, zero-copy live property ports
 * consumed by the water, audio, sanctuary, and summit-recall packages.
 */
export function createPackageStatePorts(store: AppStore): PackageStatePorts {
  const { state } = store;

  const waterState: WaterMirrorRuntimeState = {
    get entered() {
      return state.runtime.entered;
    },
    get interludeActive() {
      return state.runtime.interludeActive;
    },
    get inEpilogue() {
      return state.runtime.inEpilogue;
    },
    get glPaused() {
      return state.runtime.glPaused;
    },
    get portalZooming() {
      return state.route.portalZooming;
    },
    get inspecting() {
      return state.interaction.inspecting;
    },
    get simTime() {
      return state.camera.simTime;
    },
  };

  const audioState: OpeningAudioStatePort = {
    get audioOn() {
      return state.runtime.audioOn;
    },
    set audioOn(v: boolean) {
      state.runtime.audioOn = v;
    },
    get preferredSound() {
      return state.runtime.preferredSound;
    },
    set preferredSound(v: boolean) {
      state.runtime.preferredSound = v;
    },
    get interludeActive() {
      return state.runtime.interludeActive;
    },
    get currentP() {
      return state.route.currentP;
    },
    get targetP() {
      return state.route.targetP;
    },
    get inEpilogue() {
      return state.runtime.inEpilogue;
    },
  };

  const winBeamsState: WindowsAndBeamsState = {
    get entered() {
      return state.runtime.entered;
    },
    get portalZooming() {
      return state.route.portalZooming;
    },
    get inspecting() {
      return state.interaction.inspecting;
    },
    get mouseNdc() {
      return state.interaction.mouseNdc;
    },
    get mouseSmooth() {
      return state.interaction.mouseSmooth;
    },
    get hoveredObj() {
      return state.interaction.hoveredObj;
    },
    get beamsExploded() {
      return state.interaction.beamsExploded;
    },
    get beamsExplodeVal() {
      return state.interaction.beamsExplodeVal;
    },
    set beamsExplodeVal(v: number) {
      state.interaction.beamsExplodeVal = v;
    },
  };

  const zixiaoState: ZixiaoDioramaState = {
    get inspecting() {
      return state.interaction.inspecting;
    },
    get act2CurtainVis() {
      return state.interaction.act2CurtainVis;
    },
    get hoveredObj() {
      return state.interaction.hoveredObj;
    },
  };

  const recallState: RecallStatePort = {
    get masterSeen() {
      return state.interaction.masterSeen;
    },
    get beamsOpened() {
      return state.interaction.beamsOpened;
    },
    get beamsExploded() {
      return state.interaction.beamsExploded;
    },
    get currentP() {
      return state.route.currentP;
    },
    get inspecting() {
      return state.interaction.inspecting;
    },
    get inEpilogue() {
      return state.runtime.inEpilogue;
    },
    get interludeActive() {
      return state.runtime.interludeActive;
    },
    get portalZooming() {
      return state.route.portalZooming;
    },
    get entered() {
      return state.runtime.entered;
    },
    get audioOn() {
      return state.runtime.audioOn;
    },
  };

  return { waterState, audioState, winBeamsState, zixiaoState, recallState };
}
