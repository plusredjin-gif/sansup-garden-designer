import TileLayer from "ol/layer/Tile";
import XYZ from "ol/source/XYZ";
import { satelliteTileUrlTemplate } from "../lib/vworld";
import {
  createVworldTileFallbackState,
  ESRI_WORLD_IMAGERY_URL,
  noteVworldTileLoad,
  shouldSwitchToEsriAfterTileError,
} from "./vworldTileFallback";

export { ESRI_WORLD_IMAGERY_URL } from "./vworldTileFallback";

export function basemapInfo(useVworld: boolean) {
  return useVworld
    ? { provider: "vworld-satellite" as const, attribution: "브이월드(국토교통부)" }
    : { provider: "mock-esri" as const, attribution: "목업 바탕: Esri World Imagery (Esri, Maxar, Earthstar Geographics)" };
}

export function applyEsriWorldImagery(source: XYZ): void {
  const info = basemapInfo(false);
  source.setUrl(ESRI_WORLD_IMAGERY_URL);
  source.setAttributions(info.attribution);
  source.refresh();
}

export function createSatelliteLayer(useVworld: boolean, onFallbackToEsri?: () => void): TileLayer<XYZ> {
  const info = basemapInfo(useVworld);
  const source = new XYZ({
    url: useVworld
      ? satelliteTileUrlTemplate()
      : ESRI_WORLD_IMAGERY_URL,
    attributions: info.attribution,
    maxZoom: 19,
    minZoom: 6,
    crossOrigin: "anonymous",
  });
  if (useVworld) {
    const state = createVworldTileFallbackState();
    source.on("tileloaderror", () => {
      if (!shouldSwitchToEsriAfterTileError(state)) return;
      applyEsriWorldImagery(source);
      onFallbackToEsri?.();
    });
    source.on("tileloadend", () => {
      noteVworldTileLoad(state);
    });
  }
  return new TileLayer({ source, properties: { id: "satellite" } });
}
