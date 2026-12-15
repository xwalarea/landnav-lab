import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Search,
  MapPin,
  Crosshair,
  Compass,
  Grid,
  X,
  Loader2,
  Navigation,
  Plus,
} from 'lucide-react';
import {
  parseUniversalSearchInput,
  searchNominatimPlaces,
  NominatimSearchResultItem,
  UniversalSearchDestinationTarget,
  UNIVERSAL_SEARCH_DEFAULT_FLY_TO_ZOOM,
  formatDDMMSS,
} from '../utils/geo';

export interface UniversalSearchBarProps {
  onSelectDestination: (target: UniversalSearchDestinationTarget) => void;
  activeDestination?: UniversalSearchDestinationTarget | null;
  onClearDestination?: () => void;
  onSaveDestinationAsWaypoint?: (target: UniversalSearchDestinationTarget) => void;
  defaultZone?: number;
  defaultHemisphere?: 'N' | 'S';
  datum?: 'WGS84' | 'DGN95';
  className?: string;
}

export const UniversalSearchBar: React.FC<UniversalSearchBarProps> = ({
  onSelectDestination,
  activeDestination = null,
  onClearDestination,
  onSaveDestinationAsWaypoint,
  defaultZone = 49,
  defaultHemisphere = 'S',
  datum = 'WGS84',
  className = '',
}) => {
  const [query, setQuery] = useState<string>('');
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [nominatimResults, setNominatimResults] = useState<NominatimSearchResultItem[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Live classification & coordinate parsing
  const parsedInput = useMemo(
    () => parseUniversalSearchInput(query, defaultZone, defaultHemisphere, datum),
    [query, defaultZone, defaultHemisphere, datum]
  );

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside, true);
    return () => document.removeEventListener('mousedown', handleClickOutside, true);
  }, []);

  // Debounced Nominatim place search when input is standard text ('place_name')
  useEffect(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    if (parsedInput.type !== 'place_name' || parsedInput.trimmedQuery.length < 2) {
      setNominatimResults([]);
      setIsLoading(false);
      setSearchError(null);
      return;
    }

    const timer = setTimeout(async () => {
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsLoading(true);
      setSearchError(null);
      try {
        const items = await searchNominatimPlaces(parsedInput.trimmedQuery, {
          signal: controller.signal,
          datum,
        });
        if (!controller.signal.aborted) {
          setNominatimResults(items);
          setIsLoading(false);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setNominatimResults([]);
          setIsLoading(false);
          setSearchError(
            err instanceof Error ? err.message : 'Gagal memuat hasil pencarian lokasi.'
          );
        }
      }
    }, 320);

    return () => {
      clearTimeout(timer);
    };
  }, [parsedInput.type, parsedInput.trimmedQuery, datum]);

  const handleSelectCoordinateMatch = useCallback(() => {
    if (!parsedInput.coordinate) return;
    const coord = parsedInput.coordinate;
    const target: UniversalSearchDestinationTarget = {
      id: `search-coord-${Date.now()}`,
      label: coord.displayLabel,
      subtitle: coord.subtitle,
      sourceType: coord.inputType,
      lat: coord.lat,
      lon: coord.lon,
      utmEasting: coord.utmEasting,
      utmNorthing: coord.utmNorthing,
      utmZone: coord.utmZone,
      hemisphere: coord.hemisphere,
      zoom: UNIVERSAL_SEARCH_DEFAULT_FLY_TO_ZOOM,
      createdAt: Date.now(),
    };
    onSelectDestination(target);
    setIsOpen(false);
  }, [parsedInput.coordinate, onSelectDestination]);

  const handleSelectNominatimPlace = useCallback(
    (item: NominatimSearchResultItem) => {
      const shortTitle = item.display_name.split(',')[0]?.trim() || item.display_name;
      const target: UniversalSearchDestinationTarget = {
        id: `search-place-${item.place_id}-${Date.now()}`,
        label: shortTitle,
        subtitle: item.display_name,
        sourceType: 'nominatim',
        lat: item.lat,
        lon: item.lon,
        utmEasting: item.utmEasting,
        utmNorthing: item.utmNorthing,
        utmZone: item.utmZone,
        hemisphere: item.hemisphere,
        zoom: UNIVERSAL_SEARCH_DEFAULT_FLY_TO_ZOOM,
        createdAt: Date.now(),
      };
      setQuery(shortTitle);
      onSelectDestination(target);
      setIsOpen(false);
    },
    [onSelectDestination]
  );

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsedInput.trimmedQuery) return;

    // 1. Direct coordinate match (UTM, Decimal Degrees, or DMS)
    if (parsedInput.coordinate) {
      handleSelectCoordinateMatch();
      return;
    }

    // 2. If Nominatim results are already loaded, pick the top result
    if (nominatimResults.length > 0) {
      handleSelectNominatimPlace(nominatimResults[0]);
      return;
    }

    // 3. Otherwise perform immediate Nominatim lookup
    setIsLoading(true);
    setSearchError(null);
    setIsOpen(true);
    try {
      const items = await searchNominatimPlaces(parsedInput.trimmedQuery, { datum });
      setNominatimResults(items);
      setIsLoading(false);
      if (items.length === 1) {
        handleSelectNominatimPlace(items[0]);
      }
    } catch (err) {
      setIsLoading(false);
      setSearchError(
        err instanceof Error ? err.message : 'Gagal mencari lokasi dari Nominatim.'
      );
    }
  };

  const positionClass =
    className.includes('absolute') || className.includes('fixed') ? '' : 'relative';

  return (
    <div
      ref={containerRef}
      data-testid="universal-search-container"
      data-interactive-ui="true"
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      className={`${positionClass} pointer-events-auto select-none ${className}`}
    >
      <form
        onSubmit={handleFormSubmit}
        className="flex items-center bg-white/95 border border-slate-300/90 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-500/20 rounded-xl shadow-lg px-2.5 py-1.5 gap-1.5 transition-all"
      >
        <Search className="w-4 h-4 text-slate-500 shrink-0" />
        <input
          type="text"
          data-testid="universal-search-input"
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          placeholder="Cari Tempat, DD, DMS, DDM, MGRS (49M FM 93142 66248), atau UTM..."
          aria-label="Universal Search: Nama Tempat, DD, DMS, DDM, MGRS, atau UTM"
          className="w-full bg-transparent text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none min-w-0"
        />

        {/* Detected Input Format Badge */}
        {parsedInput.coordinate && (
          <span
            data-testid="universal-search-detected-badge"
            className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold shrink-0 ${
              parsedInput.type === 'utm' || parsedInput.type === 'mgrs'
                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                : 'bg-sky-100 text-sky-800 border border-sky-300'
            }`}
          >
            {parsedInput.type === 'utm'
              ? 'UTM'
              : parsedInput.type === 'mgrs'
              ? 'MGRS'
              : parsedInput.type === 'geographic_dms'
              ? 'DMS'
              : parsedInput.type === 'geographic_ddm'
              ? 'DDM'
              : 'DD'}
          </span>
        )}

        {isLoading && <Loader2 className="w-3.5 h-3.5 text-blue-600 animate-spin shrink-0" />}

        {(query || activeDestination) && (
          <button
            type="button"
            data-testid="universal-search-clear-btn"
            onClick={() => {
              setQuery('');
              setNominatimResults([]);
              setSearchError(null);
              if (activeDestination && onClearDestination) {
                onClearDestination();
              }
            }}
            title="Bersihkan pencarian & hapus marker sementara"
            className="p-0.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          type="submit"
          data-testid="universal-search-submit-btn"
          title="Menuju Lokasi (FlyTo Zoom 15)"
          className="px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white text-[11px] font-bold flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
        >
          <Navigation className="w-3 h-3" />
          <span className="hidden sm:inline">Cari</span>
        </button>
      </form>

      {/* Dropdown Panel: Coordinate Match, Nominatim Results, or Quick Examples */}
      {isOpen && (
        <div
          data-testid="universal-search-results-dropdown"
          className="absolute left-0 right-0 mt-1.5 bg-white/95 border border-slate-200 rounded-2xl shadow-2xl overflow-hidden z-50 max-h-72 overflow-y-auto text-xs"
        >
          {/* 1. Direct Coordinate Match (UTM or Geographic DD/DMS) */}
          {parsedInput.coordinate && (
            <div className="p-2">
              <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                <span>Koordinat Terdeteksi</span>
                <span className="font-mono text-emerald-600">Siap FlyTo (Zoom 15)</span>
              </div>
              <button
                type="button"
                data-testid="universal-search-coordinate-match"
                onClick={handleSelectCoordinateMatch}
                className="w-full text-left p-2.5 rounded-xl bg-blue-50/70 hover:bg-blue-100/80 border border-blue-200 transition-colors flex items-start gap-2.5 cursor-pointer"
              >
                <div className="p-1.5 rounded-lg bg-blue-600 text-white shrink-0 mt-0.5">
                  {parsedInput.type === 'utm' ? (
                    <Grid className="w-3.5 h-3.5" />
                  ) : (
                    <Compass className="w-3.5 h-3.5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-slate-900 font-mono text-xs truncate">
                    {parsedInput.coordinate.displayLabel}
                  </div>
                  <div className="text-[11px] text-slate-600 font-mono mt-0.5 break-words">
                    {parsedInput.coordinate.subtitle}
                  </div>
                </div>
                <span className="px-2 py-1 rounded-lg bg-blue-600 text-white text-[10px] font-bold shrink-0 self-center">
                  FlyTo ➔
                </span>
              </button>
            </div>
          )}

          {/* 2. Place Name Geocoding Results (OpenStreetMap Nominatim) */}
          {parsedInput.type === 'place_name' && parsedInput.trimmedQuery.length >= 2 && (
            <div className="p-2">
              <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                <span>Hasil Lokasi (OpenStreetMap Nominatim)</span>
                {isLoading && <span className="text-blue-600">Mencari...</span>}
              </div>

              {searchError && (
                <div className="p-2.5 text-rose-600 bg-rose-50 rounded-xl border border-rose-200 text-[11px]">
                  {searchError}
                </div>
              )}

              {!isLoading && !searchError && nominatimResults.length === 0 && (
                <div className="p-3 text-center text-slate-500 text-[11px]">
                  Tidak ada lokasi yang cocok untuk &ldquo;{parsedInput.trimmedQuery}&rdquo;.
                </div>
              )}

              <div className="space-y-1 mt-1">
                {nominatimResults.map((item) => (
                  <button
                    key={String(item.place_id)}
                    type="button"
                    data-testid="universal-search-nominatim-item"
                    onClick={() => handleSelectNominatimPlace(item)}
                    className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-slate-100 transition-colors flex items-start gap-2.5 border border-transparent hover:border-slate-200 cursor-pointer"
                  >
                    <MapPin className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-slate-800 text-xs truncate">
                        {item.display_name.split(',')[0]}
                      </div>
                      <div className="text-[11px] text-slate-500 line-clamp-2">
                        {item.display_name}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                        Lat/Lon: {item.lat.toFixed(5)}, {item.lon.toFixed(5)} • UTM {item.utmZone}
                        {item.hemisphere}: {item.utmEasting}mE, {item.utmNorthing}mN
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 3. Format Examples when input is empty */}
          {!parsedInput.trimmedQuery && (
            <div className="p-2.5 space-y-2 bg-slate-50/70">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
                Contoh Format Pencarian Universal (Klik untuk Coba)
              </div>
              <div className="grid grid-cols-1 gap-1">
                {[
                  {
                    badge: 'UTM',
                    badgeClass: 'bg-emerald-100 text-emerald-800',
                    example: '49M 677452 9153313',
                    desc: 'Koordinat UTM (Zona + Easting + Northing)',
                  },
                  {
                    badge: 'DD',
                    badgeClass: 'bg-sky-100 text-sky-800',
                    example: '-7.75238, 112.62630',
                    desc: 'Derajat Desimal (Lat, Lon)',
                  },
                  {
                    badge: 'DMS',
                    badgeClass: 'bg-amber-100 text-amber-800',
                    example: '07°45\'08.6"S, 112°37\'34.7"E',
                    desc: 'Derajat Menit Detik (DD°MM\'SS")',
                  },
                  {
                    badge: 'TEMPAT',
                    badgeClass: 'bg-rose-100 text-rose-800',
                    example: 'Gunung Arjuno',
                    desc: 'Pencarian Nama Lokasi (OSM Nominatim)',
                  },
                ].map((ex) => (
                  <button
                    key={ex.example}
                    type="button"
                    onClick={() => {
                      setQuery(ex.example);
                      setIsOpen(true);
                    }}
                    className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-white border border-transparent hover:border-slate-200 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold shrink-0 ${ex.badgeClass}`}
                      >
                        {ex.badge}
                      </span>
                      <span className="font-mono font-semibold text-slate-800 text-[11px] truncate">
                        {ex.example}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400 shrink-0 hidden sm:inline">
                      {ex.desc}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Active Destination Quick Actions */}
          {activeDestination && (
            <div className="px-3 py-2 bg-slate-900 text-white flex items-center justify-between gap-2 border-t border-slate-800">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300 truncate">
                  <Crosshair className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{activeDestination.label}</span>
                </div>
                <div className="text-[10px] font-mono text-slate-300 truncate">
                  {formatDDMMSS(activeDestination.lat, true)},{' '}
                  {formatDDMMSS(activeDestination.lon, false)} • UTM {activeDestination.utmZone}
                  {activeDestination.hemisphere} {activeDestination.utmEasting}mE,{' '}
                  {activeDestination.utmNorthing}mN
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {onSaveDestinationAsWaypoint && (
                  <button
                    type="button"
                    onClick={() => {
                      onSaveDestinationAsWaypoint(activeDestination);
                      setIsOpen(false);
                    }}
                    className="px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[10px] flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>+Waypoint</span>
                  </button>
                )}
                {onClearDestination && (
                  <button
                    type="button"
                    onClick={onClearDestination}
                    className="p-1 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white cursor-pointer"
                    title="Hapus Marker Pencarian"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
