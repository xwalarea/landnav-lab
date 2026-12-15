import type L from 'leaflet';
import {
  getTileBlob,
  OfflineTilePackBoundsTuple,
  OfflineTilePackMeta,
} from '../services/offlineTilePackStorage';
import { MapCatalogItem } from '../types/map';
import { computeWebMercatorStitchCropSpec } from './geo';

/**
 * Maximum safe tile count per Offline Tile Pack ("Simpan Cache").
 * Raw 256x256 tile blobs are streamed directly into IndexedDB (`tiles` store)
 * without stitching a giant HTML5 canvas, allowing up to 2,500 tiles per pack safely.
 */
export const OFFLINE_TILE_PACK_MAX_TILES_LIMIT = 2500;

/**
 * Polite batch download concurrency (4 concurrent requests per batch).
 */
export const OFFLINE_TILE_PACK_BATCH_CONCURRENCY = 4;

/**
 * Polite delay (ms) between tile download batches.
 */
export const OFFLINE_TILE_PACK_BATCH_DELAY_MS = 60;

/**
 * Maximum overzoom level supported by OfflineIndexedDbTileLayer.
 */
export const OFFLINE_TILE_PACK_MAX_OVERZOOM = 18;

/**
 * 1x1 transparent PNG data URI used when a requested tile coordinate is not present in the pack.
 */
export const TRANSPARENT_EMPTY_TILE_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

export interface OfflineIndexedDbTileLayerOptions extends L.TileLayerOptions {
  packId: string;
  packName?: string;
  basemapId?: string;
  packBounds?: OfflineTilePackBoundsTuple;
  minZoom?: number;
  maxNativeZoom: number;
  maxZoom?: number;
}

export interface OfflineTileElementWithObjectUrl extends HTMLImageElement {
  _offlineObjectUrl?: string;
  _offlineTileKey?: string;
}

export type OfflineIndexedDbTileLayerInstance = Omit<L.TileLayer, 'createTile'> & {
  readonly packId: string;
  readonly packName: string;
  readonly basemapId: string;
  readonly packBounds?: OfflineTilePackBoundsTuple;
  readonly maxNativeZoomLevel: number;
  readonly maxOverzoomLevel: number;
  createTile(coords: L.Coords, done: L.DoneCallback): HTMLElement;
  revokeTileObjectUrl(tile: HTMLElement | null | undefined): boolean;
  revokeAllActiveObjectUrls(): number;
  getActiveObjectUrlCount(): number;
};

type LeafletNamespace = typeof L;

let cachedLeafletNs: LeafletNamespace | null = null;

function resolveLeafletNamespaceSync(): LeafletNamespace | null {
  if (cachedLeafletNs) return cachedLeafletNs;
  const g = globalThis as unknown as { L?: LeafletNamespace; window?: { L?: LeafletNamespace } };
  const candidate = g.L ?? g.window?.L ?? null;
  if (candidate && typeof candidate.TileLayer === 'function') {
    cachedLeafletNs = candidate;
    return cachedLeafletNs;
  }
  return null;
}

/**
 * Lazily ensures Leaflet is loaded in browser environments without crashing Node/SSR imports.
 */
export async function ensureLeafletNamespaceLoaded(): Promise<LeafletNamespace | null> {
  const existing = resolveLeafletNamespaceSync();
  if (existing) return existing;
  if (typeof window === 'undefined') return null;
  try {
    const mod = await import('leaflet');
    const resolved = ((mod as unknown as { default?: LeafletNamespace }).default ??
      (mod as unknown as LeafletNamespace)) as LeafletNamespace;
    if (resolved && typeof resolved.TileLayer === 'function') {
      cachedLeafletNs = resolved;
      (globalThis as unknown as { L?: LeafletNamespace }).L = resolved;
      return resolved;
    }
  } catch {
    // ignore in non-DOM test environments
  }
  return null;
}

// Eagerly resolve Leaflet in browser runtime
if (typeof window !== 'undefined') {
  void ensureLeafletNamespaceLoaded();
}

/**
 * Builds a real Leaflet `L.TileLayer` subclass (`OfflineIndexedDbTileLayer`) that renders
 * Gaia-style `Z/X/Y` Offline Tile Packs directly from IndexedDB (`getTileBlob(activePackId, z, x, y)`):
 * - Overrides `createTile(coords, done)` to load raw 256x256 tile blobs from IndexedDB.
 * - Converts each fetched `Blob` into an object URL (`URL.createObjectURL(blob)`).
 * - Automatically revokes object URLs (`URL.revokeObjectURL`) on `tileunload` and layer `remove`
 *   to prevent RAM leaks on Android WebView.
 * - Configures `maxNativeZoom: pack.maxZoom` and `maxZoom: 18` for smooth overzooming.
 */
export function buildOfflineIndexedDbTileLayerClass(
  leafletNs: LeafletNamespace
): new (options: OfflineIndexedDbTileLayerOptions) => OfflineIndexedDbTileLayerInstance {
  return class OfflineIndexedDbTileLayer
    extends leafletNs.TileLayer
    implements OfflineIndexedDbTileLayerInstance
  {
    public readonly packId: string;
    public readonly packName: string;
    public readonly basemapId: string;
    public readonly packBounds?: OfflineTilePackBoundsTuple;
    public readonly maxNativeZoomLevel: number;
    public readonly maxOverzoomLevel: number;
    private readonly activeObjectUrls = new Set<string>();

    constructor(options: OfflineIndexedDbTileLayerOptions) {
      const maxNativeZoom = Math.max(0, Math.min(18, Math.trunc(options.maxNativeZoom)));
      const maxZoom = Math.max(
        maxNativeZoom,
        Math.trunc(options.maxZoom ?? OFFLINE_TILE_PACK_MAX_OVERZOOM)
      );
      const minZoom = Math.max(0, Math.min(maxNativeZoom, Math.trunc(options.minZoom ?? 0)));

      const boundsExpr =
        options.bounds ??
        (options.packBounds
          ? leafletNs.latLngBounds(
              [options.packBounds[0][0], options.packBounds[0][1]],
              [options.packBounds[1][0], options.packBounds[1][1]]
            )
          : undefined);

      super('', {
        ...options,
        minZoom,
        maxNativeZoom,
        maxZoom,
        bounds: boundsExpr,
        tileSize: options.tileSize ?? 256,
      });

      this.packId = String(options.packId).trim();
      this.packName = options.packName || this.packId;
      this.basemapId = options.basemapId || 'opentopomap';
      this.packBounds = options.packBounds;
      this.maxNativeZoomLevel = maxNativeZoom;
      this.maxOverzoomLevel = maxZoom;

      this.on('tileunload', this.handleTileUnload, this);
      this.on('remove', this.revokeAllActiveObjectUrls, this);
    }

    public override createTile(coords: L.Coords, done: L.DoneCallback): HTMLElement {
      const tile: OfflineTileElementWithObjectUrl =
        typeof document !== 'undefined' && typeof document.createElement === 'function'
          ? (document.createElement('img') as OfflineTileElementWithObjectUrl)
          : ({
              src: '',
              alt: '',
              setAttribute: () => {},
            } as unknown as OfflineTileElementWithObjectUrl);

      tile.alt = '';
      if (typeof tile.setAttribute === 'function') {
        tile.setAttribute('role', 'presentation');
        tile.setAttribute('data-pack-id', this.packId);
      }

      const requestedZ = Math.trunc(coords.z);
      const lookupZ = Math.min(requestedZ, this.maxNativeZoomLevel);
      const zoomDiff = Math.max(0, requestedZ - lookupZ);
      const scaleFactor = Math.pow(2, zoomDiff);
      const lookupX = Math.floor(Math.trunc(coords.x) / scaleFactor);
      const lookupY = Math.floor(Math.trunc(coords.y) / scaleFactor);

      tile._offlineTileKey = `${this.packId}/${lookupZ}/${lookupX}/${lookupY}`;

      void getTileBlob(this.packId, lookupZ, lookupX, lookupY)
        .then((blob) => {
          if (!blob) {
            tile.src = TRANSPARENT_EMPTY_TILE_DATA_URI;
            done(undefined, tile);
            return;
          }

          const objectUrl = URL.createObjectURL(blob);
          tile._offlineObjectUrl = objectUrl;
          this.activeObjectUrls.add(objectUrl);

          tile.onload = () => {
            done(undefined, tile);
          };
          tile.onerror = (err) => {
            this.revokeTileObjectUrl(tile);
            tile.src = TRANSPARENT_EMPTY_TILE_DATA_URI;
            done(err instanceof Error ? err : undefined, tile);
          };
          tile.src = objectUrl;

          if (typeof HTMLImageElement === 'undefined') {
            done(undefined, tile);
          }
        })
        .catch(() => {
          tile.src = TRANSPARENT_EMPTY_TILE_DATA_URI;
          done(undefined, tile);
        });

      return tile;
    }

    public revokeTileObjectUrl(tile: HTMLElement | null | undefined): boolean {
      if (!tile) return false;
      const imgTile = tile as OfflineTileElementWithObjectUrl;
      const objectUrl = imgTile._offlineObjectUrl;
      if (!objectUrl) return false;

      imgTile._offlineObjectUrl = undefined;
      this.activeObjectUrls.delete(objectUrl);
      if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        try {
          URL.revokeObjectURL(objectUrl);
          return true;
        } catch {
          return false;
        }
      }
      return false;
    }

    private handleTileUnload(e: L.TileEvent): void {
      this.revokeTileObjectUrl(e.tile);
    }

    public revokeAllActiveObjectUrls(): number {
      let count = 0;
      for (const url of Array.from(this.activeObjectUrls)) {
        this.activeObjectUrls.delete(url);
        if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
          try {
            URL.revokeObjectURL(url);
            count++;
          } catch {
            // ignore
          }
        }
      }
      return count;
    }

    public getActiveObjectUrlCount(): number {
      return this.activeObjectUrls.size;
    }
  };
}

/**
 * Lightweight standalone handle used if Leaflet has not finished hydrating yet.
 */
class FallbackOfflineTileLayerHandle {
  public readonly packId: string;
  public readonly packName: string;
  public readonly basemapId: string;
  public readonly packBounds?: OfflineTilePackBoundsTuple;
  public readonly maxNativeZoomLevel: number;
  public readonly maxOverzoomLevel: number;
  public readonly options: OfflineIndexedDbTileLayerOptions;
  private readonly activeObjectUrls = new Set<string>();
  private readonly listeners = new Map<string, Array<(e: any) => void>>();

  constructor(options: OfflineIndexedDbTileLayerOptions) {
    const maxNativeZoom = Math.max(0, Math.min(18, Math.trunc(options.maxNativeZoom)));
    const maxZoom = Math.max(
      maxNativeZoom,
      Math.trunc(options.maxZoom ?? OFFLINE_TILE_PACK_MAX_OVERZOOM)
    );
    this.packId = String(options.packId).trim();
    this.packName = options.packName || this.packId;
    this.basemapId = options.basemapId || 'opentopomap';
    this.packBounds = options.packBounds;
    this.maxNativeZoomLevel = maxNativeZoom;
    this.maxOverzoomLevel = maxZoom;
    this.options = {
      ...options,
      maxNativeZoom,
      maxZoom,
      tileSize: options.tileSize ?? 256,
    };
    this.on('tileunload', (e: { tile?: HTMLElement }) => this.revokeTileObjectUrl(e?.tile));
    this.on('remove', () => this.revokeAllActiveObjectUrls());
  }

  public on(event: string, fn: (e: any) => void): this {
    const arr = this.listeners.get(event) || [];
    arr.push(fn);
    this.listeners.set(event, arr);
    return this;
  }

  public fire(event: string, payload?: any): this {
    const arr = this.listeners.get(event) || [];
    for (const fn of arr) {
      fn(payload);
    }
    return this;
  }

  public createTile(coords: L.Coords, done: L.DoneCallback): HTMLElement {
    const tile: OfflineTileElementWithObjectUrl =
      typeof document !== 'undefined' && typeof document.createElement === 'function'
        ? (document.createElement('img') as OfflineTileElementWithObjectUrl)
        : ({
            src: '',
            alt: '',
            setAttribute: () => {},
          } as unknown as OfflineTileElementWithObjectUrl);

    const requestedZ = Math.trunc(coords.z);
    const lookupZ = Math.min(requestedZ, this.maxNativeZoomLevel);
    const zoomDiff = Math.max(0, requestedZ - lookupZ);
    const scaleFactor = Math.pow(2, zoomDiff);
    const lookupX = Math.floor(Math.trunc(coords.x) / scaleFactor);
    const lookupY = Math.floor(Math.trunc(coords.y) / scaleFactor);

    tile._offlineTileKey = `${this.packId}/${lookupZ}/${lookupX}/${lookupY}`;

    void getTileBlob(this.packId, lookupZ, lookupX, lookupY)
      .then((blob) => {
        if (!blob) {
          tile.src = TRANSPARENT_EMPTY_TILE_DATA_URI;
          done(undefined, tile);
          return;
        }
        const objectUrl = URL.createObjectURL(blob);
        tile._offlineObjectUrl = objectUrl;
        this.activeObjectUrls.add(objectUrl);
        tile.onload = () => done(undefined, tile);
        tile.onerror = (err) => {
          this.revokeTileObjectUrl(tile);
          tile.src = TRANSPARENT_EMPTY_TILE_DATA_URI;
          done(err instanceof Error ? err : undefined, tile);
        };
        tile.src = objectUrl;
        if (typeof HTMLImageElement === 'undefined') {
          done(undefined, tile);
        }
      })
      .catch(() => {
        tile.src = TRANSPARENT_EMPTY_TILE_DATA_URI;
        done(undefined, tile);
      });

    return tile;
  }

  public revokeTileObjectUrl(tile: HTMLElement | null | undefined): boolean {
    if (!tile) return false;
    const imgTile = tile as OfflineTileElementWithObjectUrl;
    const objectUrl = imgTile._offlineObjectUrl;
    if (!objectUrl) return false;
    imgTile._offlineObjectUrl = undefined;
    this.activeObjectUrls.delete(objectUrl);
    if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      try {
        URL.revokeObjectURL(objectUrl);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  public revokeAllActiveObjectUrls(): number {
    let count = 0;
    for (const url of Array.from(this.activeObjectUrls)) {
      this.activeObjectUrls.delete(url);
      if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        try {
          URL.revokeObjectURL(url);
          count++;
        } catch {
          // ignore
        }
      }
    }
    return count;
  }

  public getActiveObjectUrlCount(): number {
    return this.activeObjectUrls.size;
  }
}

export type OfflineIndexedDbTileLayer = OfflineIndexedDbTileLayerInstance;

/**
 * Factory helper to create an `OfflineIndexedDbTileLayer` (`L.TileLayer` subclass) from an
 * `OfflineTilePackMeta` record with overzooming enabled (`maxNativeZoom: pack.maxZoom`, `maxZoom: 18`).
 */
export function createOfflineIndexedDbTileLayer(
  pack: OfflineTilePackMeta,
  extraOptions?: Partial<OfflineIndexedDbTileLayerOptions> & { leafletNs?: LeafletNamespace }
): OfflineIndexedDbTileLayerInstance {
  const opts: OfflineIndexedDbTileLayerOptions = {
    ...extraOptions,
    packId: pack.id,
    packName: pack.name,
    basemapId: pack.basemapId,
    packBounds: pack.bounds,
    minZoom: extraOptions?.minZoom ?? pack.minZoom,
    maxNativeZoom: extraOptions?.maxNativeZoom ?? pack.maxZoom,
    maxZoom: extraOptions?.maxZoom ?? OFFLINE_TILE_PACK_MAX_OVERZOOM,
  };

  const leafletNs = extraOptions?.leafletNs ?? resolveLeafletNamespaceSync();
  if (leafletNs && typeof leafletNs.TileLayer === 'function') {
    const LayerClass = buildOfflineIndexedDbTileLayerClass(leafletNs);
    return new LayerClass(opts);
  }
  return new FallbackOfflineTileLayerHandle(opts) as unknown as OfflineIndexedDbTileLayerInstance;
}

/**
 * Computes how a requested camera zoom `z` and tile `(x, y)` maps to a pack's native zoom level
 * (`minZoom..maxZoom`) for overzooming up to `maxZoom: 18`.
 * When `z > packMaxZoom`, returns the parent tile `(nativeZ, nativeX, nativeY)` and the sub-quadrant
 * crop rectangle `(sx, sy, sw, sh)` inside the 256x256 native tile.
 */
export function resolveOverzoomedOfflinePackTileLookup(params: {
  requestedZ: number;
  requestedX: number;
  requestedY: number;
  packMinZoom: number;
  packMaxZoom: number;
}): {
  nativeZ: number;
  nativeX: number;
  nativeY: number;
  isOverzoomed: boolean;
  scaleFactor: number;
  subRect: { sx: number; sy: number; sw: number; sh: number };
} {
  const reqZ = Math.trunc(params.requestedZ);
  const reqX = Math.trunc(params.requestedX);
  const reqY = Math.trunc(params.requestedY);
  const maxNativeZ = Math.trunc(params.packMaxZoom);

  if (reqZ <= maxNativeZ) {
    return {
      nativeZ: reqZ,
      nativeX: reqX,
      nativeY: reqY,
      isOverzoomed: false,
      scaleFactor: 1,
      subRect: { sx: 0, sy: 0, sw: 256, sh: 256 },
    };
  }

  const dz = reqZ - maxNativeZ;
  const scaleFactor = Math.pow(2, dz);
  const nativeX = Math.floor(reqX / scaleFactor);
  const nativeY = Math.floor(reqY / scaleFactor);
  const sw = 256 / scaleFactor;
  const sh = 256 / scaleFactor;
  const sx = (((reqX % scaleFactor) + scaleFactor) % scaleFactor) * sw;
  const sy = (((reqY % scaleFactor) + scaleFactor) % scaleFactor) * sh;

  return {
    nativeZ: maxNativeZ,
    nativeX,
    nativeY,
    isOverzoomed: true,
    scaleFactor,
    subRect: { sx, sy, sw, sh },
  };
}

interface CachedOfflineTileImageEntry {
  status: 'loading' | 'loaded' | 'empty';
  img: HTMLImageElement;
  objectUrl: string | null;
  packId: string;
}

const offlinePackTileImageCache = new Map<string, CachedOfflineTileImageEntry>();
const MAX_CACHED_OFFLINE_TILE_IMAGES = 192;

function evictOldestOfflineTileImagesIfNeeded(): void {
  while (offlinePackTileImageCache.size > MAX_CACHED_OFFLINE_TILE_IMAGES) {
    const oldestKey = offlinePackTileImageCache.keys().next().value;
    if (!oldestKey) break;
    const entry = offlinePackTileImageCache.get(oldestKey);
    offlinePackTileImageCache.delete(oldestKey);
    if (entry?.objectUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      try {
        URL.revokeObjectURL(entry.objectUrl);
      } catch {
        // ignore
      }
    }
  }
}

/**
 * Revokes all cached `blob:` URLs for a given `packId` (or all packs if omitted).
 */
export function clearOfflinePackTileImageCache(packId?: string): number {
  let revoked = 0;
  for (const [key, entry] of Array.from(offlinePackTileImageCache.entries())) {
    if (!packId || entry.packId === packId) {
      offlinePackTileImageCache.delete(key);
      if (entry.objectUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        try {
          URL.revokeObjectURL(entry.objectUrl);
          revoked++;
        } catch {
          // ignore
        }
      }
    }
  }
  return revoked;
}

/**
 * Loads a single `Z/X/Y` tile from IndexedDB (`getTileBlob`) into an `HTMLImageElement`
 * using `URL.createObjectURL` with overzooming (`maxNativeZoom: packMaxZoom`, `maxZoom: 18`)
 * and automatic `URL.revokeObjectURL` on unload/eviction.
 */
export function getOrLoadOfflinePackTileImage(
  params: {
    packId: string;
    z: number;
    x: number;
    y: number;
    packMinZoom: number;
    packMaxZoom: number;
  },
  onLoaded: () => void
): {
  status: 'loading' | 'loaded' | 'empty';
  img: HTMLImageElement;
  subRect: { sx: number; sy: number; sw: number; sh: number };
} {
  const lookup = resolveOverzoomedOfflinePackTileLookup({
    requestedZ: params.z,
    requestedX: params.x,
    requestedY: params.y,
    packMinZoom: params.packMinZoom,
    packMaxZoom: params.packMaxZoom,
  });

  const cacheKey = `${params.packId}/${lookup.nativeZ}/${lookup.nativeX}/${lookup.nativeY}`;
  const entry = offlinePackTileImageCache.get(cacheKey);

  if (entry) {
    // Refresh LRU order
    offlinePackTileImageCache.delete(cacheKey);
    offlinePackTileImageCache.set(cacheKey, entry);
    return {
      status: entry.status,
      img: entry.img,
      subRect: lookup.subRect,
    };
  }

  const img =
    typeof Image !== 'undefined'
      ? new Image()
      : ({ src: '', naturalWidth: 0, naturalHeight: 0 } as unknown as HTMLImageElement);

  const newEntry: CachedOfflineTileImageEntry = {
    status: 'loading',
    img,
    objectUrl: null,
    packId: params.packId,
  };
  offlinePackTileImageCache.set(cacheKey, newEntry);
  evictOldestOfflineTileImagesIfNeeded();

  void getTileBlob(params.packId, lookup.nativeZ, lookup.nativeX, lookup.nativeY)
    .then((blob) => {
      if (!blob) {
        newEntry.status = 'empty';
        onLoaded();
        return;
      }
      const objectUrl = URL.createObjectURL(blob);
      newEntry.objectUrl = objectUrl;
      img.onload = () => {
        newEntry.status = 'loaded';
        onLoaded();
      };
      img.onerror = () => {
        if (newEntry.objectUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
          try {
            URL.revokeObjectURL(newEntry.objectUrl);
          } catch {
            // ignore
          }
        }
        newEntry.objectUrl = null;
        newEntry.status = 'empty';
        onLoaded();
      };
      img.src = objectUrl;
    })
    .catch(() => {
      newEntry.status = 'empty';
      onLoaded();
    });

  return {
    status: newEntry.status,
    img: newEntry.img,
    subRect: lookup.subRect,
  };
}

/**
 * Formats the standardized Offline Tile Pack badge label, e.g. `OFFLINE TILES (Z11–Z15)`.
 */
export function formatOfflineTilePackBadge(minZoom?: number, maxZoom?: number): string {
  const zMin = Number.isFinite(minZoom) ? Math.trunc(minZoom as number) : 11;
  const zMax = Number.isFinite(maxZoom) ? Math.trunc(maxZoom as number) : Math.max(zMin, 15);
  return `OFFLINE TILES (Z${zMin}–Z${zMax})`;
}

/**
 * Formats an Offline Tile Pack byte count in MB (e.g. `4.25 MB`).
 */
export function formatOfflineTilePackSizeMb(sizeBytes: number): string {
  const safeBytes = Number.isFinite(sizeBytes) && sizeBytes > 0 ? sizeBytes : 0;
  return `${(safeBytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Builds a lightweight SVG thumbnail data URI for an Offline Tile Pack card without allocating a canvas.
 */
function buildOfflineTilePackSvgThumbnail(pack: OfflineTilePackMeta): string {
  const safeName = (pack.name || 'Offline Tile Pack')
    .replace(/[<>&"']/g, '')
    .slice(0, 26);
  const badge = formatOfflineTilePackBadge(pack.minZoom, pack.maxZoom);
  const sizeMb = formatOfflineTilePackSizeMb(pack.sizeBytes);
  const bg =
    pack.basemapId === 'esri_world_imagery'
      ? '#0f172a'
      : pack.basemapId === 'terrain_hillshade'
      ? '#1e3a2f'
      : pack.basemapId === 'rbi_big'
      ? '#3b0764'
      : '#064e3b';
  const accent =
    pack.basemapId === 'esri_world_imagery'
      ? '#38bdf8'
      : pack.basemapId === 'terrain_hillshade'
      ? '#a3e635'
      : pack.basemapId === 'rbi_big'
      ? '#f59e0b'
      : '#34d399';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160" viewBox="0 0 240 160"><rect width="240" height="160" fill="${bg}"/><path d="M0 40H240M0 80H240M0 120H240M60 0V160M120 0V160M180 0V160" stroke="${accent}" stroke-opacity="0.24" stroke-width="1"/><rect x="12" y="14" width="160" height="22" rx="5" fill="#020617" fill-opacity="0.72" stroke="${accent}" stroke-opacity="0.7"/><text x="20" y="29" fill="${accent}" font-family="monospace" font-size="10" font-weight="bold">${badge}</text><text x="14" y="114" fill="#f8fafc" font-family="sans-serif" font-size="13" font-weight="bold">${safeName}</text><text x="14" y="136" fill="#cbd5e1" font-family="monospace" font-size="11">${pack.tileCount} tiles • ${sizeMb}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Converts an IndexedDB `OfflineTilePackMeta` record into a zero-shift Web Mercator `MapCatalogItem`
 * so it integrates seamlessly into the top map selector dropdown, Map Manager catalog, and `TacticalMapCanvas`.
 */
export function buildMapCatalogItemFromOfflineTilePack(
  pack: OfflineTilePackMeta
): MapCatalogItem {
  const south = Math.min(pack.bounds[0][0], pack.bounds[1][0]);
  const north = Math.max(pack.bounds[0][0], pack.bounds[1][0]);
  const west = Math.min(pack.bounds[0][1], pack.bounds[1][1]);
  const east = Math.max(pack.bounds[0][1], pack.bounds[1][1]);
  const centerLat = (north + south) / 2;
  const centerLon = (east + west) / 2;
  const zone = Math.max(1, Math.min(60, Math.floor((centerLon + 180) / 6) + 1));
  const isSouth = centerLat < 0;

  const cropSpec = computeWebMercatorStitchCropSpec(
    { north, south, east, west },
    pack.maxZoom,
    {
      mode: 'exact_crop',
      maxDimension: 2048,
      name: pack.name,
      description: `Offline Tile Pack Z${pack.minZoom}–Z${pack.maxZoom}`,
    }
  );
  const pixelWidth = Math.max(256, cropSpec.outputWidthPx);
  const pixelHeight = Math.max(256, cropSpec.outputHeightPx);
  const sizeLabel = formatOfflineTilePackSizeMb(pack.sizeBytes);
  const providerLabel =
    pack.basemapId === 'esri_world_imagery'
      ? 'Esri World Imagery'
      : pack.basemapId === 'terrain_hillshade'
      ? 'Terrain Hillshade'
      : pack.basemapId === 'rbi_big'
      ? 'RBI Indonesia (BIG)'
      : 'OpenTopoMap';
  const thumb = buildOfflineTilePackSvgThumbnail(pack);

  return {
    id: pack.id,
    title: pack.name,
    subtitle: `${formatOfflineTilePackBadge(pack.minZoom, pack.maxZoom)} • ${providerLabel} • ${pack.tileCount} Tile (${sizeLabel})`,
    category: 'topographic',
    scaleLabel: `Z${pack.minZoom}–Z${pack.maxZoom}`,
    scaleRatio: 25000,
    contourIntervalMeters: 12.5,
    declinationText: "+0°47' E",
    declinationDeg: 0.7833,
    zoneText: `EPSG:3857 Web Mercator • UTM ${zone}${isSouth ? 'S' : 'N'} WGS84`,
    areaRegion: `${south.toFixed(4)}°..${north.toFixed(4)}°, ${west.toFixed(4)}°..${east.toFixed(4)}°`,
    imageSrc: thumb,
    thumbnailSrc: thumb,
    fileSizeLabel: sizeLabel,
    dimensions: { w: pixelWidth, h: pixelHeight },
    calibration: {
      ...cropSpec.calibration,
      widthPixels: pixelWidth,
      heightPixels: pixelHeight,
      projectionMode: 'EPSG:3857',
      geoBounds: cropSpec.bounds,
      isPreWarped: true,
    },
    landmarks: [],
    isCustom: true,
    isOfflineTilePack: true,
    offlineTilePackId: pack.id,
    minNativeZoom: pack.minZoom,
    maxNativeZoom: pack.maxZoom,
    onlineTileProvider:
      pack.basemapId === 'esri_world_imagery'
        ? 'esri_world_imagery'
        : pack.basemapId === 'terrain_hillshade'
        ? 'terrain_hillshade'
        : pack.basemapId === 'rbi_big'
        ? 'rbi_big'
        : 'opentopomap',
    uploadedAt: new Date(pack.createdAt).toLocaleDateString('id-ID'),
  };
}
