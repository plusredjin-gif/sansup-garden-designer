import { describe, expect, it } from "vitest";
import {
  createVworldTileFallbackState,
  noteVworldTileLoad,
  shouldSwitchToEsriAfterTileError,
  VWORLD_CONSECUTIVE_ERROR_THRESHOLD,
  VWORLD_FIRST_LOAD_ERROR_THRESHOLD,
} from "./vworldTileFallback";

describe("VWorld tile → Esri fallback", () => {
  it("does not switch on a single first-load error", () => {
    const state = createVworldTileFallbackState();
    expect(shouldSwitchToEsriAfterTileError(state)).toBe(false);
    expect(state.switched).toBe(false);
    expect(state.consecutiveErrors).toBe(1);
  });

  it("switches once after the first-load error threshold, then stays switched", () => {
    const state = createVworldTileFallbackState();
    for (let i = 1; i < VWORLD_FIRST_LOAD_ERROR_THRESHOLD; i++) {
      expect(shouldSwitchToEsriAfterTileError(state)).toBe(false);
    }
    expect(shouldSwitchToEsriAfterTileError(state)).toBe(true);
    expect(state.switched).toBe(true);
    expect(shouldSwitchToEsriAfterTileError(state)).toBe(false);
    expect(shouldSwitchToEsriAfterTileError(state)).toBe(false);
    expect(state.consecutiveErrors).toBe(VWORLD_FIRST_LOAD_ERROR_THRESHOLD);
  });

  it("resets the consecutive count after a successful load", () => {
    const state = createVworldTileFallbackState();
    expect(shouldSwitchToEsriAfterTileError(state)).toBe(false);
    expect(shouldSwitchToEsriAfterTileError(state)).toBe(false);
    noteVworldTileLoad(state);
    expect(state.hadSuccess).toBe(true);
    expect(state.consecutiveErrors).toBe(0);
    expect(state.switched).toBe(false);
  });

  it("uses a higher threshold after a successful VWorld tile, then switches once", () => {
    const state = createVworldTileFallbackState();
    noteVworldTileLoad(state);
    for (let i = 1; i < VWORLD_CONSECUTIVE_ERROR_THRESHOLD; i++) {
      expect(shouldSwitchToEsriAfterTileError(state)).toBe(false);
    }
    expect(state.switched).toBe(false);
    expect(shouldSwitchToEsriAfterTileError(state)).toBe(true);
    expect(state.switched).toBe(true);
    expect(shouldSwitchToEsriAfterTileError(state)).toBe(false);
  });

  it("ignores successful loads after the switch so it cannot flicker back", () => {
    const state = createVworldTileFallbackState();
    for (let i = 0; i < VWORLD_FIRST_LOAD_ERROR_THRESHOLD; i++) {
      shouldSwitchToEsriAfterTileError(state);
    }
    expect(state.switched).toBe(true);
    noteVworldTileLoad(state);
    expect(state.switched).toBe(true);
    expect(state.consecutiveErrors).toBe(VWORLD_FIRST_LOAD_ERROR_THRESHOLD);
  });
});
