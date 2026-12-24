/** VWorld satellite tile failure → Esri World Imagery (once, no flicker). */

export const ESRI_WORLD_IMAGERY_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

/** Consecutive errors with no successful VWorld tile yet (expired/invalid key, first paint). */
export const VWORLD_FIRST_LOAD_ERROR_THRESHOLD = 3;

/** Consecutive errors after at least one VWorld tile loaded (mid-session outage; higher to avoid coverage-gap flicker). */
export const VWORLD_CONSECUTIVE_ERROR_THRESHOLD = 6;

export type VworldTileFallbackState = {
  switched: boolean;
  consecutiveErrors: number;
  hadSuccess: boolean;
};

export function createVworldTileFallbackState(): VworldTileFallbackState {
  return { switched: false, consecutiveErrors: 0, hadSuccess: false };
}

/** Record a VWorld tile error. Returns true when the layer should switch to Esri now (once). */
export function shouldSwitchToEsriAfterTileError(
  state: VworldTileFallbackState,
  firstLoadThreshold = VWORLD_FIRST_LOAD_ERROR_THRESHOLD,
  afterSuccessThreshold = VWORLD_CONSECUTIVE_ERROR_THRESHOLD,
): boolean {
  if (state.switched) return false;
  state.consecutiveErrors += 1;
  const threshold = state.hadSuccess ? afterSuccessThreshold : firstLoadThreshold;
  if (state.consecutiveErrors >= threshold) {
    state.switched = true;
    return true;
  }
  return false;
}

export function noteVworldTileLoad(state: VworldTileFallbackState): void {
  if (state.switched) return;
  state.hadSuccess = true;
  state.consecutiveErrors = 0;
}
