import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  X,
  MapPin,
  Route,
  Pentagon,
  Trash2,
  Plus,
  Eye,
  EyeOff,
  Crosshair,
  Check,
  Download,
  Upload,
  MoreHorizontal,
  Navigation,
  Sparkles,
  Database,
  FileCode2,
  Edit3,
  Camera,
} from 'lucide-react';
import { WaypointPhotoGallery } from './WaypointPhotoGallery';
import {
  PendingWaypointPhotoDraft,
  saveWaypointPhoto,
  getWaypointPhotoCountsMap,
  WAYPOINT_PHOTOS_CHANGED_EVENT,
} from '../services/waypointPhotoStorage';
import {
  ActiveTool,
  MapWaypoint,
  TacticalRoute,
  TacticalArea,
  GeodeticDatum,
} from '../types/map';
import {
  MapCalibration,
  utmToLatLon,
  latLonToUtm,
  formatDMS,
  parseDmsString,
  DEFAULT_WAYPOINT_SIZE,
  fetchDemElevationMeters,
  parseManualElevationInput,
  GAIA_DATA_FILTER_OPTIONS,
  GaiaDataFilterCategory,
  GaiaDataChronologicalItem,
  buildGaiaChronologicalDataGroups,
} from '../utils/geo';
import {
  importGpxKmlKmzFile,
  exportTacticalDataToGpx,
  exportTacticalDataToKml,
  exportTacticalDataToKmzBlob,
  exportTacticalDataToGeoJson,
  triggerDownloadFile,
} from '../utils/kmlParser';
import { Capacitor } from '@capacitor/core';
import {
  saveMapToUnifiedCatalog,
  formatCatalogSizeBytes,
  buildDefaultCatalogThumbnailDataUrl,
} from '../utils/mapStorage';
import { exportFileNative } from '../services/fileExportService';

export type FeatureManagerTab = 'waypoints' | 'routes' | 'areas';

export interface NavigateToItemPayload {
  id: string;
  name: string;
  easting: number;
  northing: number;
  elevationMeters?: number | null;
}

interface TacticalFeatureManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: FeatureManagerTab;
  activeTool: ActiveTool;
  setActiveTool: (tool: ActiveTool) => void;
  calibration: MapCalibration;
  currentDatum: GeodeticDatum;
  cursorUtm: [number, number] | null;
  gpsLocation?: { lat: number; lon: number } | null;
  pendingWaypointUtm: [number, number] | null;
  pendingWaypointId?: string | null;
  onClearPendingWaypointUtm: () => void;
  // Waypoints & Landmarks
  builtinWaypoints: MapWaypoint[];
  customWaypoints: MapWaypoint[];
  onAddCustomWaypoint: (wp: MapWaypoint) => void;
  onUpdateCustomWaypoint: (wp: MapWaypoint) => void;
  onDeleteCustomWaypoint: (id: string) => void;
  onAddLandmark?: (wp: MapWaypoint) => void;
  onUpdateLandmark?: (wp: MapWaypoint) => void;
  onDeleteLandmark?: (id: string) => void;
  onResetDefaultLandmarks?: () => void;
  onJumpToWaypoint: (wp: MapWaypoint) => void;
  onNavigateToItem?: (target: NavigateToItemPayload) => void;
  // Routes / Tracklogs
  routes: TacticalRoute[];
  selectedRouteId: string | null;
  onSelectRoute: (id: string | null) => void;
  onAddRoute: (route: TacticalRoute) => void;
  onUpdateRoute: (route: TacticalRoute) => void;
  onReplaceRouteWithMultiple: (originalId: string, newRoutes: TacticalRoute[]) => void;
  onDeleteRoute: (id: string) => void;
  onJumpToUtm: (easting: number, northing: number) => void;
  // Areas / Polygons
  areas: TacticalArea[];
  selectedAreaId: string | null;
  onSelectArea: (id: string | null) => void;
  onAddArea: (area: TacticalArea) => void;
  onUpdateArea: (area: TacticalArea) => void;
  onDeleteArea: (id: string) => void;
  onCatalogUpdated?: (message?: string) => void;
}

type ExportScope =
  | 'all'
  | 'waypoints'
  | 'routes'
  | 'areas'
  | { singleRoute: TacticalRoute }
  | { singleArea: TacticalArea }
  | { singleWaypoint: MapWaypoint };

export const TacticalFeatureManagerModal: React.FC<TacticalFeatureManagerModalProps> = ({
  isOpen,
  onClose,
  calibration,
  currentDatum,
  cursorUtm,
  gpsLocation = null,
  pendingWaypointUtm,
  pendingWaypointId = null,
  onClearPendingWaypointUtm,
  builtinWaypoints,
  customWaypoints,
  onAddCustomWaypoint,
  onUpdateCustomWaypoint,
  onDeleteCustomWaypoint,
  onAddLandmark,
  onUpdateLandmark,
  onDeleteLandmark,
  onJumpToWaypoint,
  onNavigateToItem,
  routes,
  onSelectRoute,
  onAddRoute,
  onUpdateRoute,
  onDeleteRoute,
  onJumpToUtm,
  areas,
  onSelectArea,
  onAddArea,
  onUpdateArea,
  onDeleteArea,
  onCatalogUpdated,
}) => {
  // 1. Gaia GPS-style Filter State: Semua | Titik | Garis | Area
  const [activeFilter, setActiveFilter] = useState<GaiaDataFilterCategory>('all');
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState<boolean>(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [exportScope, setExportScope] = useState<ExportScope>('all');
  const [isManualCoordModalOpen, setIsManualCoordModalOpen] = useState<boolean>(false);
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [autoSaveToCatalog, setAutoSaveToCatalog] = useState<boolean>(true);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  // Close `•••` dropdown when clicking outside
  useEffect(() => {
    if (!isMoreMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setIsMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isMoreMenuOpen]);

  // Manual Coordinate Input / Edit Waypoint Modal State
  const defaultE = Math.round((calibration.upperLeftX + calibration.lowerRightX) / 2);
  const defaultN = Math.round((calibration.upperLeftY + calibration.lowerRightY) / 2);
  const [coordInputMode, setCoordInputMode] = useState<'UTM' | 'DD' | 'DMS'>('UTM');
  const [editingWaypointId, setEditingWaypointId] = useState<string | null>(null);
  const [editingWaypointIsLandmark, setEditingWaypointIsLandmark] = useState<boolean>(false);
  const [wpName, setWpName] = useState('');
  const [wpCategory, setWpCategory] = useState<MapWaypoint['category']>('summit');
  const [wpElevation, setWpElevation] = useState<string>('');
  const [isFetchingDem, setIsFetchingDem] = useState<boolean>(false);
  const [wpDescription, setWpDescription] = useState('');
  const [utmEInput, setUtmEInput] = useState<string>(String(defaultE));
  const [utmNInput, setUtmNInput] = useState<string>(String(defaultN));
  const [ddLatInput, setDdLatInput] = useState<string>('-7.705000');
  const [ddLonInput, setDdLonInput] = useState<string>('112.568000');
  const [dmsLatInput, setDmsLatInput] = useState<string>('7° 42\' 18.0" S');
  const [dmsLonInput, setDmsLonInput] = useState<string>('112° 34\' 04.8" E');
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [pendingManualWpPhotos, setPendingManualWpPhotos] = useState<PendingWaypointPhotoDraft[]>([]);
  const [waypointPhotoCounts, setWaypointPhotoCounts] = useState<Record<string, number>>({});

  // Load waypoint photo counts for Data list badges when modal opens or photos change
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const refreshCounts = async () => {
      try {
        const counts = await getWaypointPhotoCountsMap();
        if (!cancelled) setWaypointPhotoCounts(counts);
      } catch {
        // Ignore count load failure
      }
    };
    void refreshCounts();
    const handleChanged = () => {
      void refreshCounts();
    };
    window.addEventListener(WAYPOINT_PHOTOS_CHANGED_EVENT, handleChanged);
    return () => {
      cancelled = true;
      window.removeEventListener(WAYPOINT_PHOTOS_CHANGED_EVENT, handleChanged);
    };
  }, [isOpen]);

  const clearPendingManualWpPhotos = (revokeUrls: boolean = true) => {
    setPendingManualWpPhotos((prev) => {
      if (revokeUrls) {
        prev.forEach((d) => {
          if (d.previewUrl && d.previewUrl.startsWith('blob:')) {
            try {
              URL.revokeObjectURL(d.previewUrl);
            } catch {
              // ignore
            }
          }
        });
      }
      return [];
    });
  };

  // Automatically open the compact Manual Coordinate Input modal when user taps map with +WP tool
  useEffect(() => {
    if (pendingWaypointUtm && isOpen) {
      const [e, n] = pendingWaypointUtm;
      const eRound = Math.round(e);
      const nRound = Math.round(n);
      setUtmEInput(String(eRound));
      setUtmNInput(String(nRound));
      const ll = utmToLatLon(e, n, calibration.zone || 49, calibration.hemisphere !== 'N');
      setDdLatInput(ll.lat.toFixed(6));
      setDdLonInput(ll.lon.toFixed(6));
      setDmsLatInput(formatDMS(ll.lat, true));
      setDmsLonInput(formatDMS(ll.lon, false));

      // Check if this pending coordinate corresponds to an existing waypoint just created on the map
      const existingCustom =
        (pendingWaypointId && customWaypoints.find((w) => w.id === pendingWaypointId)) ||
        customWaypoints.find(
          (w) => Math.round(w.utmEasting) === eRound && Math.round(w.utmNorthing) === nRound
        );
      const existingLandmark =
        !existingCustom &&
        ((pendingWaypointId && builtinWaypoints.find((w) => w.id === pendingWaypointId)) ||
          builtinWaypoints.find(
            (w) => Math.round(w.utmEasting) === eRound && Math.round(w.utmNorthing) === nRound
          ));
      const matchedWp = existingCustom || existingLandmark || null;

      if (matchedWp) {
        setEditingWaypointId(matchedWp.id);
        setEditingWaypointIsLandmark(Boolean(existingLandmark && !existingCustom));
        setWpName(matchedWp.name);
        setWpCategory(matchedWp.category || 'post');
        setWpDescription(matchedWp.description || '');
        if (matchedWp.elevationMeters !== null && matchedWp.elevationMeters !== undefined) {
          setWpElevation(String(matchedWp.elevationMeters));
        } else {
          setWpElevation('');
        }
      } else {
        setEditingWaypointId(null);
        setEditingWaypointIsLandmark(false);
        setWpName(`Titik-${customWaypoints.length + builtinWaypoints.length + 1}`);
      }
      setIsManualCoordModalOpen(true);

      let cancelled = false;
      setIsFetchingDem(true);
      void fetchDemElevationMeters(ll.lat, ll.lon).then((demEle) => {
        if (cancelled) return;
        setIsFetchingDem(false);
        if (demEle !== null && Number.isFinite(demEle)) {
          setWpElevation((prev) => (prev.trim() === '' ? String(demEle) : prev));
        }
      });
      return () => {
        cancelled = true;
      };
    }
    // IMPORTANT: Never include `wpName` in dependencies so the user can delete the last character to "" freely!
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingWaypointUtm, pendingWaypointId, isOpen, calibration]);

  // Build chronological groups sorted newest first under Indonesian Month-Year headers
  const chronologicalData = useMemo(() => {
    const centerFallbackUtm: [number, number] = cursorUtm || [defaultE, defaultN];
    return buildGaiaChronologicalDataGroups({
      customWaypoints,
      builtinWaypoints,
      routes,
      areas,
      filter: activeFilter,
      gpsLocation,
      referenceUtm: centerFallbackUtm,
      zone: calibration.zone || 49,
      isSouthHemi: calibration.hemisphere !== 'N',
    });
  }, [
    customWaypoints,
    builtinWaypoints,
    routes,
    areas,
    activeFilter,
    gpsLocation,
    cursorUtm,
    defaultE,
    defaultN,
    calibration.zone,
    calibration.hemisphere,
  ]);

  // Coordinate resolution for Manual Coordinate Input Modal
  const resolveCurrentCoordinateToUtm = (): [number, number] | null => {
    const zone = calibration.zone || 49;
    if (coordInputMode === 'UTM') {
      const e = parseFloat(utmEInput);
      const n = parseFloat(utmNInput);
      if (isNaN(e) || isNaN(n)) return null;
      return [e, n];
    } else if (coordInputMode === 'DD') {
      const lat = parseFloat(ddLatInput);
      const lon = parseFloat(ddLonInput);
      if (isNaN(lat) || isNaN(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        return null;
      }
      return latLonToUtm(lat, lon, zone);
    } else {
      const lat = parseDmsString(dmsLatInput, true);
      const lon = parseDmsString(dmsLonInput, false);
      if (lat === null || lon === null) return null;
      return latLonToUtm(lat, lon, zone);
    }
  };

  const handleFetchDemForCurrentCoord = async () => {
    const utm = resolveCurrentCoordinateToUtm();
    if (!utm) {
      setStatusToast('Masukkan koordinat yang valid terlebih dahulu untuk mengambil elevasi DEM.');
      return;
    }
    setIsFetchingDem(true);
    const ll = utmToLatLon(utm[0], utm[1], calibration.zone || 49, calibration.hemisphere !== 'N');
    const demEle = await fetchDemElevationMeters(ll.lat, ll.lon);
    setIsFetchingDem(false);
    if (demEle !== null && Number.isFinite(demEle)) {
      setWpElevation(String(demEle));
      setStatusToast(`✓ Elevasi DEM: ${demEle} mdpl`);
    } else {
      setStatusToast('Elevasi DEM tidak tersedia saat offline. Anda dapat mengisi elevasi manual.');
    }
  };

  const handleOpenEditWaypointModal = (wp: MapWaypoint, isLandmark: boolean) => {
    setEditingWaypointId(wp.id);
    setEditingWaypointIsLandmark(isLandmark);
    setWpName(wp.name);
    setWpCategory(wp.category || 'post');
    setWpDescription(wp.description || '');
    setWpElevation(
      wp.elevationMeters !== null && wp.elevationMeters !== undefined
        ? String(wp.elevationMeters)
        : ''
    );
    const eRound = Math.round(wp.utmEasting);
    const nRound = Math.round(wp.utmNorthing);
    setUtmEInput(String(eRound));
    setUtmNInput(String(nRound));
    const ll = utmToLatLon(eRound, nRound, calibration.zone || 49, calibration.hemisphere !== 'N');
    setDdLatInput(ll.lat.toFixed(6));
    setDdLonInput(ll.lon.toFixed(6));
    setDmsLatInput(formatDMS(ll.lat, true));
    setDmsLonInput(formatDMS(ll.lon, false));
    setIsManualCoordModalOpen(true);
  };

  const handleSaveManualWaypoint = (e: React.FormEvent) => {
    e.preventDefault();
    const utm = resolveCurrentCoordinateToUtm();
    if (!utm) {
      setStatusToast('Format koordinat tidak valid. Periksa kembali angka UTM / Lat-Lon / DMS.');
      return;
    }
    const [easting, northing] = utm;
    const cleanName = wpName.trim() || 'Waypoint';
    const elev = parseManualElevationInput(wpElevation);
    const nowIso = new Date().toISOString();

    const targetId = editingWaypointId || pendingWaypointId || null;
    const existingCustom = targetId ? customWaypoints.find((w) => w.id === targetId) : undefined;
    const existingLandmark =
      targetId && !existingCustom ? builtinWaypoints.find((w) => w.id === targetId) : undefined;

    if (existingCustom) {
      const updatedWp: MapWaypoint = {
        ...existingCustom,
        id: existingCustom.id,
        name: cleanName,
        category: wpCategory,
        utmEasting: Math.round(easting),
        utmNorthing: Math.round(northing),
        elevationMeters: elev !== null ? elev : existingCustom.elevationMeters,
        description: wpDescription.trim() || existingCustom.description,
      };
      onUpdateCustomWaypoint(updatedWp);
      setStatusToast(
        `✓ Titik "${cleanName}" diperbarui (${Math.round(easting)}mE, ${Math.round(northing)}mN).`
      );
      if (updatedWp.elevationMeters === null) {
        const ll = utmToLatLon(easting, northing, calibration.zone || 49, calibration.hemisphere !== 'N');
        void fetchDemElevationMeters(ll.lat, ll.lon).then((demEle) => {
          if (demEle !== null && Number.isFinite(demEle)) {
            onUpdateCustomWaypoint({ ...updatedWp, elevationMeters: demEle });
          }
        });
      }
    } else if (existingLandmark && onUpdateLandmark) {
      const updatedLm: MapWaypoint = {
        ...existingLandmark,
        id: existingLandmark.id,
        name: cleanName,
        category: wpCategory,
        utmEasting: Math.round(easting),
        utmNorthing: Math.round(northing),
        elevationMeters: elev !== null ? elev : existingLandmark.elevationMeters,
        description: wpDescription.trim() || existingLandmark.description,
      };
      onUpdateLandmark(updatedLm);
      setStatusToast(
        `✓ Landmark "${cleanName}" diperbarui (${Math.round(easting)}mE, ${Math.round(northing)}mN).`
      );
    } else {
      const uniqueId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? `wp-${crypto.randomUUID()}`
          : `wp-custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const newWp: MapWaypoint = {
        id: uniqueId,
        name: cleanName,
        category: wpCategory,
        utmEasting: Math.round(easting),
        utmNorthing: Math.round(northing),
        elevationMeters: elev,
        description: wpDescription.trim() || 'Waypoint Input Koordinat Manual',
        color: '#ef4444',
        size: DEFAULT_WAYPOINT_SIZE,
        isCustom: !editingWaypointIsLandmark,
        visible: true,
        createdAt: nowIso,
      };

      onAddCustomWaypoint(newWp);
      setStatusToast(
        `✓ Titik "${cleanName}" disimpan (${Math.round(easting)}mE, ${Math.round(northing)}mN).`
      );

      if (pendingManualWpPhotos.length > 0) {
        const draftsToPersist = [...pendingManualWpPhotos];
        void Promise.all(
          draftsToPersist.map((draft) =>
            saveWaypointPhoto({
              waypointId: uniqueId,
              blob: draft.blob,
              width: draft.width,
              height: draft.height,
              sizeBytes: draft.sizeBytes,
              originalSizeBytes: draft.originalSizeBytes,
              fileName: draft.fileName,
              source: draft.source,
              capturedAt: draft.capturedAt,
            })
          )
        );
        clearPendingManualWpPhotos(true);
      }

      if (elev === null) {
        const ll = utmToLatLon(easting, northing, calibration.zone || 49, calibration.hemisphere !== 'N');
        void fetchDemElevationMeters(ll.lat, ll.lon).then((demEle) => {
          if (demEle !== null && Number.isFinite(demEle)) {
            onUpdateCustomWaypoint({ ...newWp, elevationMeters: demEle });
          }
        });
      }
    }

    setEditingWaypointId(null);
    setEditingWaypointIsLandmark(false);
    setWpName('');
    setWpElevation('');
    setWpDescription('');
    clearPendingManualWpPhotos(true);
    onClearPendingWaypointUtm();
    setIsManualCoordModalOpen(false);
  };

  // File Import (GPX / KML / KMZ / GeoJSON)
  const gpxKmlFileInputRef = useRef<HTMLInputElement>(null);
  const [isImportingFile, setIsImportingFile] = useState<boolean>(false);

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImportingFile(true);
    setStatusToast(null);
    try {
      const result = await importGpxKmlKmzFile(file, {
        zone: calibration.zone || 49,
        isSouthHemi: calibration.hemisphere !== 'N',
        datum: currentDatum,
        asLandmark: false,
      });

      if (
        result.waypoints.length === 0 &&
        result.routes.length === 0 &&
        result.areas.length === 0
      ) {
        throw new Error(
          `File "${file.name}" tidak memiliki data Waypoint, Track/Rute, atau Area yang valid.`
        );
      }

      const nowIso = new Date().toISOString();
      result.waypoints.forEach((wp) => {
        if (!wp.isCustom && onAddLandmark) {
          onAddLandmark({ ...wp, createdAt: wp.createdAt || nowIso });
        } else {
          onAddCustomWaypoint({ ...wp, isCustom: true, createdAt: wp.createdAt || nowIso });
        }
      });

      result.routes.forEach((rt) => {
        onAddRoute({ ...rt, createdAt: rt.createdAt || nowIso });
      });
      // Do NOT auto-select or auto-open Elevation Profile on GPX/KML import
      onSelectRoute(null);

      result.areas.forEach((ar) => {
        onAddArea({ ...ar, createdAt: ar.createdAt || nowIso });
      });
      // Do NOT auto-select or auto-open Area Bottom Sheet on GPX/KML import
      onSelectArea(null);

      if (result.areas.length > 0) {
        onJumpToUtm(result.areas[0].centroidUtm[0], result.areas[0].centroidUtm[1]);
      } else if (result.routes.length > 0 && result.routes[0].points.length > 0) {
        onJumpToUtm(result.routes[0].points[0].easting, result.routes[0].points[0].northing);
      } else if (result.waypoints.length > 0) {
        onJumpToUtm(result.waypoints[0].utmEasting, result.waypoints[0].utmNorthing);
      }

      const successToast = `✓ ${result.summaryText} (${file.name})`;
      setStatusToast(successToast);
      onCatalogUpdated?.(successToast);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : `Gagal membaca file "${file.name}" (GPX / KML / KMZ / GeoJSON).`;
      const errorToast = `Gagal Impor (${file.name}): ${msg}`;
      setStatusToast(errorToast);
      onCatalogUpdated?.(errorToast);
    } finally {
      setIsImportingFile(false);
      e.target.value = '';
      if (gpxKmlFileInputRef.current) {
        gpxKmlFileInputRef.current.value = '';
      }
    }
  };

  // File Export (GPX / KML / KMZ / GeoJSON) with Auto-Save to Catalog Checkbox
  const buildPayloadForScope = (scope: ExportScope) => {
    const allWaypoints = [...customWaypoints, ...builtinWaypoints];
    const dateSlug = new Date().toISOString().slice(0, 10);
    if (scope === 'all') {
      return {
        payload: { waypoints: allWaypoints, routes, areas },
        baseName: `LandNav_Data_All_${dateSlug}`,
        label: 'Semua Data (Titik, Garis & Area)',
      };
    }
    if (scope === 'waypoints') {
      return {
        payload: { waypoints: allWaypoints, routes: [], areas: [] },
        baseName: `LandNav_Titik_${dateSlug}`,
        label: `Titik Waypoint (${allWaypoints.length} titik)`,
      };
    }
    if (scope === 'routes') {
      return {
        payload: { waypoints: [], routes, areas: [] },
        baseName: `LandNav_Garis_${dateSlug}`,
        label: `Garis Rute/Tracklog (${routes.length} jalur)`,
      };
    }
    if (scope === 'areas') {
      return {
        payload: { waypoints: [], routes: [], areas },
        baseName: `LandNav_Area_${dateSlug}`,
        label: `Area Poligon (${areas.length} area)`,
      };
    }
    if ('singleRoute' in scope) {
      const rt = scope.singleRoute;
      const safe = rt.name.replace(/[^a-zA-Z0-9_-]+/g, '_');
      return {
        payload: { waypoints: [], routes: [rt], areas: [] },
        baseName: `LandNav_${rt.lineType || 'route'}_${safe}`,
        label: `Garis "${rt.name}"`,
      };
    }
    if ('singleArea' in scope) {
      const ar = scope.singleArea;
      const safe = ar.name.replace(/[^a-zA-Z0-9_-]+/g, '_');
      return {
        payload: { waypoints: [], routes: [], areas: [ar] },
        baseName: `LandNav_Area_${safe}`,
        label: `Area "${ar.name}"`,
      };
    }
    const wp = scope.singleWaypoint;
    const safe = wp.name.replace(/[^a-zA-Z0-9_-]+/g, '_');
    return {
      payload: { waypoints: [wp], routes: [], areas: [] },
      baseName: `LandNav_Titik_${safe}`,
      label: `Titik "${wp.name}"`,
    };
  };

  const handleExportFormat = async (
    format: 'gpx' | 'kml' | 'kmz' | 'geojson',
    scope: ExportScope
  ) => {
    const { payload, baseName, label } = buildPayloadForScope(scope);
    const opts = {
      zone: calibration.zone || 49,
      isSouthHemi: calibration.hemisphere !== 'N',
      datum: currentDatum,
      documentTitle: baseName,
    };

    const computeBoundsForPayload = () => {
      const zone = calibration.zone || 49;
      const isSouth = calibration.hemisphere !== 'N';
      const lats: number[] = [];
      const lons: number[] = [];
      payload.waypoints.forEach((w) => {
        const ll = utmToLatLon(w.utmEasting, w.utmNorthing, zone, isSouth);
        lats.push(ll.lat);
        lons.push(ll.lon);
      });
      payload.routes.forEach((r) =>
        r.points.forEach((pt) => {
          const ll = utmToLatLon(pt.easting, pt.northing, zone, isSouth);
          lats.push(ll.lat);
          lons.push(ll.lon);
        })
      );
      payload.areas.forEach((a) =>
        a.points.forEach((pt) => {
          const ll = utmToLatLon(pt.easting, pt.northing, zone, isSouth);
          lats.push(ll.lat);
          lons.push(ll.lon);
        })
      );
      if (lats.length === 0) {
        const ul = utmToLatLon(calibration.upperLeftX, calibration.upperLeftY, zone, isSouth);
        const lr = utmToLatLon(calibration.lowerRightX, calibration.lowerRightY, zone, isSouth);
        return {
          north: Math.max(ul.lat, lr.lat),
          south: Math.min(ul.lat, lr.lat),
          east: Math.max(ul.lon, lr.lon),
          west: Math.min(ul.lon, lr.lon),
        };
      }
      return {
        north: Math.max(...lats) + 0.002,
        south: Math.min(...lats) - 0.002,
        east: Math.max(...lons) + 0.002,
        west: Math.min(...lons) - 0.002,
      };
    };

    const isNativeApk = Capacitor.isNativePlatform();

    try {
      if (format === 'gpx') {
        const xml = exportTacticalDataToGpx(payload, opts);
        if (isNativeApk) {
          const nativeRes = await exportFileNative(
            xml,
            `${baseName}.gpx`,
            'application/gpx+xml;charset=utf-8'
          );
          setStatusToast(`✓ ${nativeRes.message}`);
        } else {
          triggerDownloadFile(xml, `${baseName}.gpx`, 'application/gpx+xml;charset=utf-8');
          setStatusToast(`✓ Diekspor: ${label} → ${baseName}.gpx`);
        }
      } else if (format === 'geojson') {
        const jsonStr = exportTacticalDataToGeoJson(payload, opts);
        if (isNativeApk) {
          const nativeRes = await exportFileNative(
            jsonStr,
            `${baseName}.geojson`,
            'application/geo+json;charset=utf-8'
          );
          setStatusToast(`✓ ${nativeRes.message}`);
        } else {
          triggerDownloadFile(jsonStr, `${baseName}.geojson`, 'application/geo+json;charset=utf-8');
          setStatusToast(`✓ Diekspor: ${label} → ${baseName}.geojson`);
        }
      } else if (format === 'kml') {
        const xml = exportTacticalDataToKml(payload, opts);
        let nativeMessage = '';
        if (isNativeApk) {
          const nativeRes = await exportFileNative(
            xml,
            `${baseName}.kml`,
            'application/vnd.google-earth.kml+xml;charset=utf-8'
          );
          nativeMessage = nativeRes.message;
        } else {
          triggerDownloadFile(
            xml,
            `${baseName}.kml`,
            'application/vnd.google-earth.kml+xml;charset=utf-8'
          );
        }
        let catalogSuffix = '';
        if (autoSaveToCatalog) {
          const kmlBytes = new TextEncoder().encode(xml);
          const bounds = computeBoundsForPayload();
          await saveMapToUnifiedCatalog({
            name: `${baseName} (KML)`,
            type: 'kml',
            bounds,
            sizeBytes: kmlBytes.byteLength,
            thumbnailDataUrl: buildDefaultCatalogThumbnailDataUrl('kml', baseName),
            binaryData: kmlBytes,
            fileName: `${baseName}.kml`,
            mimeType: 'application/vnd.google-earth.kml+xml',
            autoSaveToCatalog: true,
          });
          const sizeLabel = formatCatalogSizeBytes(kmlBytes.byteLength);
          catalogSuffix = ` & disimpan ke Katalog Peta (${sizeLabel})`;
          onCatalogUpdated?.(`✓ KML "${baseName}" (${sizeLabel}) disimpan ke Manajemen & Katalog Peta.`);
        }
        setStatusToast(
          isNativeApk
            ? `✓ ${nativeMessage}${catalogSuffix}`
            : `✓ Diekspor: ${label} → ${baseName}.kml${catalogSuffix}`
        );
      } else {
        const blob = await exportTacticalDataToKmzBlob(payload, opts);
        let nativeMessage = '';
        if (isNativeApk) {
          const nativeRes = await exportFileNative(
            blob,
            `${baseName}.kmz`,
            'application/vnd.google-earth.kmz'
          );
          nativeMessage = nativeRes.message;
        } else {
          triggerDownloadFile(blob, `${baseName}.kmz`, 'application/vnd.google-earth.kmz');
        }
        let catalogSuffix = '';
        if (autoSaveToCatalog) {
          const bounds = computeBoundsForPayload();
          await saveMapToUnifiedCatalog({
            name: `${baseName} (KMZ)`,
            type: 'kmz',
            bounds,
            sizeBytes: blob.size,
            thumbnailDataUrl: buildDefaultCatalogThumbnailDataUrl('kmz', baseName),
            binaryData: blob,
            fileName: `${baseName}.kmz`,
            mimeType: 'application/vnd.google-earth.kmz',
            autoSaveToCatalog: true,
          });
          const sizeLabel = formatCatalogSizeBytes(blob.size);
          catalogSuffix = ` & disimpan ke Katalog Peta (${sizeLabel})`;
          onCatalogUpdated?.(`✓ KMZ "${baseName}" (${sizeLabel}) disimpan ke Manajemen & Katalog Peta.`);
        }
        setStatusToast(
          isNativeApk
            ? `✓ ${nativeMessage}${catalogSuffix}`
            : `✓ Diekspor: ${label} → ${baseName}.kmz${catalogSuffix}`
        );
      }
      setIsExportModalOpen(false);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err || 'Error tidak diketahui');
      setStatusToast(`⚠ Gagal mengekspor ${format.toUpperCase()}: ${errMsg}`);
    }
  };

  // Visibility Toggle per Item
  const handleToggleItemVisibility = (
    item: GaiaDataChronologicalItem<MapWaypoint, TacticalRoute, TacticalArea>
  ) => {
    if (item.kind === 'point' && item.waypoint) {
      const updated: MapWaypoint = {
        ...item.waypoint,
        visible: item.waypoint.visible === false ? true : false,
      };
      if (item.isLandmark && onUpdateLandmark) {
        onUpdateLandmark(updated);
      } else {
        onUpdateCustomWaypoint(updated);
      }
    } else if (item.kind === 'line' && item.route) {
      onUpdateRoute({
        ...item.route,
        visible: !item.route.visible,
      });
    } else if (item.kind === 'area' && item.area) {
      onUpdateArea({
        ...item.area,
        visible: !item.area.visible,
      });
    }
  };

  // Focus on Map
  const handleFocusItemOnMap = (
    item: GaiaDataChronologicalItem<MapWaypoint, TacticalRoute, TacticalArea>
  ) => {
    if (item.kind === 'point' && item.waypoint) {
      onJumpToWaypoint(item.waypoint);
      onClose();
    } else if (item.kind === 'line' && item.route) {
      onSelectRoute(item.route.id);
      if (item.route.points.length > 0) {
        onJumpToUtm(item.route.points[0].easting, item.route.points[0].northing);
      }
      onClose();
    } else if (item.kind === 'area' && item.area) {
      onSelectArea(item.area.id);
      onJumpToUtm(item.area.centroidUtm[0], item.area.centroidUtm[1]);
      onClose();
    }
  };

  // Navigate To Item
  const handleNavigateToRowItem = (
    item: GaiaDataChronologicalItem<MapWaypoint, TacticalRoute, TacticalArea>
  ) => {
    if (item.kind === 'point' && item.waypoint) {
      if (onNavigateToItem) {
        onNavigateToItem({
          id: item.waypoint.id,
          name: item.waypoint.name,
          easting: item.waypoint.utmEasting,
          northing: item.waypoint.utmNorthing,
          elevationMeters: item.waypoint.elevationMeters ?? null,
        });
      } else {
        onJumpToWaypoint(item.waypoint);
        onClose();
      }
    } else if (item.kind === 'line' && item.route && item.route.points.length > 0) {
      const pt = item.route.points[0];
      if (onNavigateToItem) {
        onNavigateToItem({
          id: item.route.id,
          name: item.route.name,
          easting: pt.easting,
          northing: pt.northing,
          elevationMeters: pt.elevationMeters ?? null,
        });
      } else {
        onJumpToUtm(pt.easting, pt.northing);
        onClose();
      }
    } else if (item.kind === 'area' && item.area) {
      const [ce, cn] = item.area.centroidUtm;
      if (onNavigateToItem) {
        onNavigateToItem({
          id: item.area.id,
          name: item.area.name,
          easting: ce,
          northing: cn,
          elevationMeters: null,
        });
      } else {
        onJumpToUtm(ce, cn);
        onClose();
      }
    }
  };

  // Export Single Row Item
  const handleOpenExportForRowItem = (
    item: GaiaDataChronologicalItem<MapWaypoint, TacticalRoute, TacticalArea>
  ) => {
    if (item.kind === 'point' && item.waypoint) {
      setExportScope({ singleWaypoint: item.waypoint });
    } else if (item.kind === 'line' && item.route) {
      setExportScope({ singleRoute: item.route });
    } else if (item.kind === 'area' && item.area) {
      setExportScope({ singleArea: item.area });
    }
    setIsExportModalOpen(true);
  };

  // Delete Row Item
  const handleDeleteRowItem = (
    item: GaiaDataChronologicalItem<MapWaypoint, TacticalRoute, TacticalArea>
  ) => {
    if (item.kind === 'point' && item.waypoint) {
      if (item.isLandmark && onDeleteLandmark) {
        onDeleteLandmark(item.waypoint.id);
      } else {
        onDeleteCustomWaypoint(item.waypoint.id);
      }
    } else if (item.kind === 'line' && item.route) {
      onDeleteRoute(item.route.id);
    } else if (item.kind === 'area' && item.area) {
      onDeleteArea(item.area.id);
    }
    setExpandedRowId(null);
    setStatusToast(`🗑️ "${item.name}" telah dihapus.`);
  };

  return (
    <>
      {/* Persistent Hidden Universal File Input for GPX / KML / KMZ / GeoJSON (Outside conditional dropdown & modal so it NEVER unmounts on Android WebView) */}
      <input
        ref={gpxKmlFileInputRef}
        type="file"
        accept="*/*"
        onChange={handleImportFileChange}
        className="hidden"
        data-testid="gaia-data-file-input"
      />
      {isOpen && (
        <div
          data-testid="gaia-data-saved-modal"
          className="fixed inset-0 z-[1300] bg-black/60 flex items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
        >
          <div className="bg-neutral-900 text-white border border-neutral-800 sm:rounded-2xl shadow-2xl w-full max-w-2xl h-full sm:h-[85vh] flex flex-col overflow-hidden">

        {/* 1. MINIMALIST DARK TOP HEADER (Gaia GPS "Saved" Screen Layout) */}
        <div className="px-3 sm:px-4 py-3 bg-neutral-900 border-b border-neutral-800 flex items-center justify-between gap-1.5 sm:gap-2 shrink-0">
          {/* Left: Title "Data" */}
          <div className="flex items-center gap-1.5 shrink-0">
            <Database className="w-4 h-4 text-emerald-400 shrink-0" />
            <h2
              data-testid="gaia-data-header-title"
              className="text-sm sm:text-lg font-bold tracking-tight text-white whitespace-nowrap"
            >
              Data
            </h2>
            <span className="hidden sm:inline text-xs font-mono text-neutral-400">
              ({chronologicalData.filteredItems.length})
            </span>
          </div>

          {/* Right: Filter Selector Pill (Semua / Titik / Garis / Area), ••• More Actions Button, and Close (X) Button */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Filter Selector Pill */}
            <div
              data-testid="gaia-data-filter-selector"
              role="group"
              aria-label="Filter Tipe Data"
              className="flex items-center bg-neutral-800/90 border border-neutral-700/80 rounded-full p-0.5"
            >
              {GAIA_DATA_FILTER_OPTIONS.map((opt) => {
                const isSelected = activeFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`gaia-data-filter-pill-${opt.id}`}
                    aria-pressed={isSelected}
                    onClick={() => setActiveFilter(opt.id)}
                    className={`px-2 sm:px-2.5 py-1 rounded-full text-[10.5px] sm:text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-neutral-300 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* ••• More Actions Dropdown Trigger & Menu */}
            <div ref={moreMenuRef} className="relative">
              <button
                type="button"
                data-testid="gaia-data-more-actions-btn"
                aria-expanded={isMoreMenuOpen}
                aria-label="Menu Aksi Data Lainnya (Impor, Ekspor, Input Koordinat Manual)"
                title="Aksi Data Lainnya (Impor File, Ekspor Data, Input Koordinat Manual)"
                onClick={() => setIsMoreMenuOpen((prev) => !prev)}
                className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                  isMoreMenuOpen
                    ? 'bg-neutral-700 text-white border-neutral-600'
                    : 'bg-neutral-800 hover:bg-neutral-700 text-neutral-200 border-neutral-700'
                }`}
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {isMoreMenuOpen && (
                <div
                  data-testid="gaia-data-more-actions-menu"
                  className="absolute right-0 mt-2 w-72 bg-neutral-800 border border-neutral-700 rounded-xl shadow-2xl py-1.5 z-50 text-xs text-neutral-100 animate-in fade-in zoom-in-95 duration-100"
                >
                  <button
                    type="button"
                    data-testid="gaia-data-action-import-file"
                    disabled={isImportingFile}
                    onClick={() => {
                      if (gpxKmlFileInputRef.current) {
                        gpxKmlFileInputRef.current.value = '';
                        gpxKmlFileInputRef.current.click();
                      }
                      setIsMoreMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-neutral-700/80 flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="font-medium">
                      Impor File (GPX / KML / KMZ / GeoJSON)
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="gaia-data-action-open-export-modal"
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      setExportScope('all');
                      setIsExportModalOpen(true);
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-neutral-700/80 flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-sky-400 shrink-0" />
                    <span className="font-medium">
                      Ekspor Data (GPX / KML / KMZ / GeoJSON)
                    </span>
                  </button>

                  <div className="my-1 border-t border-neutral-700/80" />

                  <button
                    type="button"
                    data-testid="gaia-data-action-open-manual-coord-modal"
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      setEditingWaypointId(null);
                      setEditingWaypointIsLandmark(false);
                      setWpName(`WP-${customWaypoints.length + 1}`);
                      setWpElevation('');
                      setWpDescription('');
                      setIsManualCoordModalOpen(true);
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-neutral-700/80 flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="font-medium">
                      + Input Koordinat Manual (UTM / DMS / Lat-Lon)
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Close (X) Button */}
            <button
              type="button"
              data-testid="gaia-data-close-btn"
              aria-label="Tutup Panel Data"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white border border-neutral-700 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Status Toast Banner (when an import/export/save action completes) */}
        {statusToast && (
          <div
            data-testid="gaia-data-status-toast"
            className="px-4 py-2 bg-emerald-950/90 border-b border-emerald-800/80 text-emerald-200 text-xs flex items-center justify-between gap-2 shrink-0"
          >
            <span className="truncate">{statusToast}</span>
            <button
              type="button"
              onClick={() => setStatusToast(null)}
              className="text-emerald-400 hover:text-white text-[11px] font-bold shrink-0 cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}

        {/* 3. CHRONOLOGICAL LIST GROUPED BY MONTH & YEAR */}
        <div
          data-testid="gaia-data-chronological-list"
          className="flex-1 overflow-y-auto divide-y divide-neutral-800/80"
        >
          {chronologicalData.groups.length === 0 ? (
            <div
              data-testid="gaia-data-empty-state"
              className="h-64 flex flex-col items-center justify-center text-center px-6"
            >
              <Database className="w-9 h-9 text-neutral-600 mb-2" />
              <p className="text-sm font-semibold text-neutral-300">
                Belum ada data tersimpan pada kategori ini
              </p>
              <p className="text-xs text-neutral-500 mt-1 max-w-sm">
                Gunakan tombol <strong className="text-neutral-300">+</strong> di kanan peta untuk menggambar titik/jalur/area, atau klik menu{' '}
                <strong className="text-neutral-300">•••</strong> di kanan atas untuk mengimpor file GPX / KML / KMZ / GeoJSON.
              </p>
            </div>
          ) : (
            chronologicalData.groups.map((group) => (
              <section
                key={group.monthYearKey}
                data-testid={`gaia-data-month-group-${group.monthYearKey}`}
                className="bg-neutral-900"
              >
                {/* Sticky Month-Year Header (e.g., Desember 2026, November 2026) */}
                <div
                  data-testid="gaia-data-month-group-header"
                  className="sticky top-0 z-10 px-4 py-1.5 bg-neutral-950/95 border-b border-neutral-800/90 flex items-center justify-between"
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                    {group.monthYearLabel}
                  </span>
                  <span className="text-[10px] font-mono text-neutral-500">
                    {group.items.length} item
                  </span>
                </div>

                {/* Items in this Month-Year Group */}
                <div className="divide-y divide-neutral-800/60">
                  {group.items.map((item) => {
                    const isExpanded = expandedRowId === item.id;
                    const rt = item.route;

                    return (
                      <div
                        key={item.id}
                        data-testid="gaia-data-item-row"
                        data-item-id={item.id}
                        data-item-kind={item.kind}
                        className="transition-colors hover:bg-neutral-800/50"
                      >
                        {/* 4. CLEAN ITEM ROW WITH VISIBILITY TOGGLE */}
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() =>
                            setExpandedRowId((prev) => (prev === item.id ? null : item.id))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setExpandedRowId((prev) => (prev === item.id ? null : item.id));
                            }
                          }}
                          className="px-4 py-3 flex items-center justify-between gap-3 cursor-pointer select-none"
                        >
                          {/* Left: Distinct Colored Vector Icon */}
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                              item.kind === 'point'
                                ? 'bg-red-500/15 border-red-500/30 text-red-500'
                                : item.kind === 'line'
                                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                                : 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                            }`}
                          >
                            {item.kind === 'point' ? (
                              <MapPin className="w-4 h-4 stroke-[2.25]" />
                            ) : item.kind === 'line' ? (
                              <Route className="w-4 h-4 stroke-[2.25]" />
                            ) : (
                              <Pentagon className="w-4 h-4 stroke-[2.25]" />
                            )}
                          </div>

                          {/* Center: Bold Item Name + Subtle Metadata Line */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-sm font-bold truncate ${
                                  item.visible ? 'text-white' : 'text-neutral-500 line-through'
                                }`}
                              >
                                {item.name}
                              </span>
                              {item.kind === 'point' &&
                                item.waypoint &&
                                (waypointPhotoCounts[item.waypoint.id] || 0) > 0 && (
                                  <span
                                    data-testid={`gaia-data-waypoint-photo-badge-${item.waypoint.id}`}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 text-sky-300 text-[10px] font-bold shrink-0"
                                  >
                                    <Camera className="w-2.5 h-2.5" />
                                    <span>{waypointPhotoCounts[item.waypoint.id]}</span>
                                  </span>
                                )}
                            </div>
                            <p
                              data-testid={`gaia-data-item-metadata-${item.id}`}
                              className="text-xs text-neutral-400 truncate mt-0.5 font-mono"
                            >
                              {item.metadataText}
                            </p>

                            {/* Route Slope Summary Badges (when route has DEM slope analysis) */}
                            {item.kind === 'line' && rt && (
                              <div
                                data-testid="saved-route-panel-slope-summary"
                                className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-mono"
                              >
                                <span
                                  data-testid="saved-route-panel-total-distance"
                                  className="px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-300 border border-neutral-700"
                                >
                                  {(
                                    (rt.slopeSummary?.totalDistance3DMeters ??
                                      rt.totalDistanceMeters) / 1000
                                  ).toFixed(2)}{' '}
                                  km (3D)
                                </span>
                                {rt.slopeSummary?.maxSlopeAngleDeg !== undefined &&
                                  rt.slopeSummary?.maxSlopeAngleDeg !== null && (
                                    <span
                                      data-testid="saved-route-panel-max-slope"
                                      className={`px-1.5 py-0.5 rounded border ${
                                        rt.slopeSummary.hasDangerSlope
                                          ? 'bg-red-950/80 text-red-300 border-red-800'
                                          : rt.slopeSummary.hasMediumSlope
                                          ? 'bg-amber-950/80 text-amber-300 border-amber-800'
                                          : 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                                      }`}
                                    >
                                      Kemiringan Maks {rt.slopeSummary.maxSlopeAngleDeg.toFixed(1)}°
                                    </span>
                                  )}
                                {rt.slopeSummary?.hasDangerSlope && (
                                  <span
                                    data-testid="saved-route-panel-danger-warning"
                                    className="px-1.5 py-0.5 rounded bg-red-600/20 text-red-300 border border-red-500/40 font-bold"
                                  >
                                    ⚠️ Curam &gt;35°
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Right: Crisp Eye Icon Button to Toggle Visibility on Map */}
                          <button
                            type="button"
                            data-testid={`gaia-data-visibility-toggle-${item.id}`}
                            data-visible={item.visible ? 'true' : 'false'}
                            aria-pressed={item.visible}
                            aria-label={
                              item.visible
                                ? `Sembunyikan "${item.name}" di Peta`
                                : `Tampilkan "${item.name}" di Peta`
                            }
                            title={
                              item.visible
                                ? 'Terlihat di Peta — Klik untuk menyembunyikan tanpa menghapus'
                                : 'Tersembunyi di Peta — Klik untuk menampilkan kembali'
                            }
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleItemVisibility(item);
                            }}
                            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                              item.visible
                                ? 'text-neutral-200 hover:bg-neutral-700 hover:text-white'
                                : 'text-neutral-600 hover:bg-neutral-800 hover:text-neutral-400'
                            }`}
                          >
                            {item.visible ? (
                              <Eye className="w-4 h-4" />
                            ) : (
                              <EyeOff className="w-4 h-4" />
                            )}
                          </button>
                        </div>

                        {/* Compact Row Action Sheet when Row is Tapped */}
                        {isExpanded && (
                          <div
                            data-testid="gaia-data-row-action-sheet"
                            className="px-4 pb-3 pt-1 bg-neutral-950/60 flex flex-wrap items-center gap-2 animate-in fade-in duration-100"
                          >
                            <button
                              type="button"
                              data-testid="gaia-data-row-action-focus"
                              onClick={() => handleFocusItemOnMap(item)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <Crosshair className="w-3.5 h-3.5" />
                              <span>Fokus di Peta</span>
                            </button>

                            {item.kind === 'line' && item.route && (
                              <button
                                type="button"
                                data-testid="gaia-data-row-action-view-profile"
                                onClick={() => handleFocusItemOnMap(item)}
                                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                              >
                                <Route className="w-3.5 h-3.5" />
                                <span>Lihat Detail / Profil</span>
                              </button>
                            )}

                            <button
                              type="button"
                              data-testid="gaia-data-row-action-navigate"
                              onClick={() => handleNavigateToRowItem(item)}
                              className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <Navigation className="w-3.5 h-3.5" />
                              <span>Navigasi ke Sini</span>
                            </button>

                            {item.kind === 'point' && item.waypoint && (
                              <>
                                <button
                                  type="button"
                                  data-testid="gaia-data-row-action-edit"
                                  onClick={() =>
                                    handleOpenEditWaypointModal(item.waypoint!, Boolean(item.isLandmark))
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-amber-600/90 hover:bg-amber-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>Ubah Nama / Edit</span>
                                </button>
                                <button
                                  type="button"
                                  data-testid="gaia-data-row-action-photos"
                                  onClick={() =>
                                    handleOpenEditWaypointModal(item.waypoint!, Boolean(item.isLandmark))
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-sky-700/80 hover:bg-sky-600 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                                >
                                  <Camera className="w-3.5 h-3.5" />
                                  <span>
                                    Foto
                                    {(waypointPhotoCounts[item.waypoint.id] || 0) > 0
                                      ? ` (${waypointPhotoCounts[item.waypoint.id]})`
                                      : ''}
                                  </span>
                                </button>
                              </>
                            )}

                            <button
                              type="button"
                              data-testid="gaia-data-row-action-export"
                              onClick={() => handleOpenExportForRowItem(item)}
                              className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 border border-neutral-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Ekspor</span>
                            </button>

                            <button
                              type="button"
                              data-testid="gaia-data-row-action-delete"
                              onClick={() => handleDeleteRowItem(item)}
                              className="px-3 py-1.5 rounded-lg bg-rose-950/80 hover:bg-rose-900 text-rose-300 border border-rose-800/80 text-xs font-semibold flex items-center gap-1.5 transition-colors ml-auto cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>

        {/* COMPACT EXPORT MODAL (Opened via ••• -> Ekspor Data or Row -> Ekspor) */}
        {isExportModalOpen && (
          <div
            data-testid="gaia-data-export-modal"
            className="fixed inset-0 z-[1400] bg-black/60 flex items-center justify-center p-4"
          >
            <div className="bg-neutral-900 border border-neutral-700 rounded-2xl shadow-2xl w-full max-w-md p-4 space-y-4 text-white">
              <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                <div className="flex items-center gap-2">
                  <Download className="w-4 h-4 text-sky-400" />
                  <h3 className="text-sm font-bold">
                    Ekspor Data (GPX / KML / KMZ / GeoJSON)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsExportModalOpen(false)}
                  className="w-7 h-7 rounded-full bg-neutral-800 hover:bg-neutral-700 flex items-center justify-center text-neutral-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scope selector when exporting general collection */}
              {typeof exportScope === 'string' && (
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                    Cakupan Data Ekspor
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'all', label: 'Semua Data' },
                        { id: 'waypoints', label: 'Hanya Titik' },
                        { id: 'routes', label: 'Hanya Garis' },
                        { id: 'areas', label: 'Hanya Area' },
                      ] as const
                    ).map((sc) => (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => setExportScope(sc.id)}
                        className={`px-3 py-2 rounded-xl text-xs font-semibold border text-left transition-all cursor-pointer ${
                          exportScope === sc.id
                            ? 'bg-sky-600/25 border-sky-500 text-white'
                            : 'bg-neutral-800 border-neutral-700 text-neutral-300 hover:bg-neutral-750'
                        }`}
                      >
                        {sc.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Auto-Save to Unified Map Catalog Checkbox */}
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-neutral-800/80 border border-neutral-700/80 cursor-pointer select-none">
                <input
                  type="checkbox"
                  data-testid="data-export-auto-save-catalog-checkbox"
                  checked={autoSaveToCatalog}
                  onChange={(e) => setAutoSaveToCatalog(e.target.checked)}
                  className="mt-0.5 rounded border-neutral-600 text-emerald-500 focus:ring-emerald-500"
                />
                <span className="text-xs text-neutral-200 leading-snug">
                  Simpan otomatis ke Manajemen &amp; Katalog Peta
                </span>
              </label>

              {/* Format Buttons: GPX, KML, KMZ, GeoJSON */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="gaia-data-export-format-gpx"
                  onClick={() => void handleExportFormat('gpx', exportScope)}
                  className="px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Ekspor GPX</span>
                </button>

                <button
                  type="button"
                  data-testid="gaia-data-export-format-kml"
                  onClick={() => void handleExportFormat('kml', exportScope)}
                  className="px-3 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Ekspor KML</span>
                </button>

                <button
                  type="button"
                  data-testid="gaia-data-export-format-kmz"
                  onClick={() => void handleExportFormat('kmz', exportScope)}
                  className="px-3 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Ekspor KMZ</span>
                </button>

                <button
                  type="button"
                  data-testid="gaia-data-export-format-geojson"
                  onClick={() => void handleExportFormat('geojson', exportScope)}
                  className="px-3 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <FileCode2 className="w-3.5 h-3.5" />
                  <span>Ekspor GeoJSON</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* COMPACT MANUAL COORDINATE INPUT MODAL (Opened via ••• -> + Input Koordinat Manual) */}
        {isManualCoordModalOpen && (
          <div
            data-testid="gaia-data-manual-coord-modal"
            className="fixed inset-0 z-[1400] bg-black/60 flex items-center justify-center p-4"
          >
            <form
              onSubmit={handleSaveManualWaypoint}
              className="bg-neutral-900 border border-neutral-700 rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto p-4 space-y-3.5 text-white"
            >
              <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-red-500" />
                  <h3 className="text-sm font-bold">
                    {editingWaypointId || pendingWaypointId
                      ? 'Ubah Nama & Koordinat Waypoint'
                      : 'Input Koordinat Manual (UTM / DMS / Lat-Lon)'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingWaypointId(null);
                    setEditingWaypointIsLandmark(false);
                    clearPendingManualWpPhotos(true);
                    onClearPendingWaypointUtm();
                    setIsManualCoordModalOpen(false);
                  }}
                  className="w-7 h-7 rounded-full bg-neutral-800 hover:bg-neutral-700 flex items-center justify-center text-neutral-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Format Switcher: UTM / DD (Lat-Lon) / DMS */}
              <div className="flex items-center gap-1 bg-neutral-800 p-1 rounded-xl">
                {(['UTM', 'DD', 'DMS'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    data-testid={`manual-coord-mode-${mode}`}
                    onClick={() => setCoordInputMode(mode)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      coordInputMode === mode
                        ? 'bg-emerald-600 text-white'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    {mode === 'DD' ? 'Lat-Lon (DD)' : mode}
                  </button>
                ))}
              </div>

              {/* Name & Category */}
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-[11px] text-neutral-400 mb-1">
                    Nama Titik / Waypoint
                  </label>
                  <input
                    type="text"
                    data-testid="manual-coord-name-input"
                    value={wpName}
                    onChange={(e) => setWpName(e.target.value)}
                    placeholder="Contoh: Pos Pantau 1"
                    className="w-full px-3 py-2 rounded-xl bg-neutral-800 border border-neutral-700 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-neutral-400 mb-1">
                    Kategori
                  </label>
                  <select
                    value={wpCategory}
                    onChange={(e) => setWpCategory(e.target.value as MapWaypoint['category'])}
                    className="w-full px-2.5 py-2 rounded-xl bg-neutral-800 border border-neutral-700 text-xs text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="summit">Puncak</option>
                    <option value="post">Pos</option>
                    <option value="camp">Camp</option>
                    <option value="waterfall">Sumber Air</option>
                    <option value="resort">Basecamp</option>
                  </select>
                </div>
              </div>

              {/* Coordinate Inputs by Mode */}
              {coordInputMode === 'UTM' ? (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-neutral-400 mb-1">
                      UTM Easting (mE)
                    </label>
                    <input
                      type="text"
                      data-testid="manual-coord-utm-easting"
                      value={utmEInput}
                      onChange={(e) => setUtmEInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-neutral-800 border border-neutral-700 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-neutral-400 mb-1">
                      UTM Northing (mN)
                    </label>
                    <input
                      type="text"
                      data-testid="manual-coord-utm-northing"
                      value={utmNInput}
                      onChange={(e) => setUtmNInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-neutral-800 border border-neutral-700 text-xs font-mono text-white"
                    />
                  </div>
                </div>
              ) : coordInputMode === 'DD' ? (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-neutral-400 mb-1">
                      Latitude (DD)
                    </label>
                    <input
                      type="text"
                      data-testid="manual-coord-dd-lat"
                      value={ddLatInput}
                      onChange={(e) => setDdLatInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-neutral-800 border border-neutral-700 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-neutral-400 mb-1">
                      Longitude (DD)
                    </label>
                    <input
                      type="text"
                      data-testid="manual-coord-dd-lon"
                      value={ddLonInput}
                      onChange={(e) => setDdLonInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-neutral-800 border border-neutral-700 text-xs font-mono text-white"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-neutral-400 mb-1">
                      Latitude (DMS)
                    </label>
                    <input
                      type="text"
                      data-testid="manual-coord-dms-lat"
                      value={dmsLatInput}
                      onChange={(e) => setDmsLatInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-neutral-800 border border-neutral-700 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-neutral-400 mb-1">
                      Longitude (DMS)
                    </label>
                    <input
                      type="text"
                      data-testid="manual-coord-dms-lon"
                      value={dmsLonInput}
                      onChange={(e) => setDmsLonInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-neutral-800 border border-neutral-700 text-xs font-mono text-white"
                    />
                  </div>
                </div>
              )}

              {/* Optional Elevation + DEM Fetch */}
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-[11px] text-neutral-400 mb-1">
                    Elevasi (mdpl)
                  </label>
                  <input
                    type="text"
                    value={wpElevation}
                    onChange={(e) => setWpElevation(e.target.value)}
                    placeholder="Otomatis via DEM / Manual"
                    className="w-full px-3 py-2 rounded-xl bg-neutral-800 border border-neutral-700 text-xs font-mono text-white"
                  />
                </div>
                <button
                  type="button"
                  disabled={isFetchingDem}
                  onClick={() => void handleFetchDemForCurrentCoord()}
                  className="px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-xs font-semibold text-emerald-400 flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isFetchingDem ? 'DEM...' : 'Ambil DEM'}</span>
                </button>
              </div>

              {/* Dokumentasi Foto Lapangan Waypoint (Kamera / File Lokal, HD, Offline) */}
              <div
                data-testid="manual-waypoint-photo-section"
                className="rounded-xl bg-neutral-950/60 border border-neutral-800 p-3"
              >
                <WaypointPhotoGallery
                  waypointId={editingWaypointId || pendingWaypointId || null}
                  waypointLabel={wpName.trim() || undefined}
                  pendingDrafts={pendingManualWpPhotos}
                  onAddPendingDraft={(draft) =>
                    setPendingManualWpPhotos((prev) => [...prev, draft])
                  }
                  onRemovePendingDraft={(tempId) =>
                    setPendingManualWpPhotos((prev) => {
                      const target = prev.find((d) => d.tempId === tempId);
                      if (target?.previewUrl?.startsWith('blob:')) {
                        try {
                          URL.revokeObjectURL(target.previewUrl);
                        } catch {
                          // ignore
                        }
                      }
                      return prev.filter((d) => d.tempId !== tempId);
                    })
                  }
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-800">
                <button
                  type="button"
                  onClick={() => {
                    setEditingWaypointId(null);
                    setEditingWaypointIsLandmark(false);
                    clearPendingManualWpPhotos(true);
                    onClearPendingWaypointUtm();
                    setIsManualCoordModalOpen(false);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  data-testid="manual-coord-save-btn"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Simpan Titik</span>
                </button>
              </div>
            </form>
          </div>
        )}
          </div>
        </div>
      )}
    </>
  );
};
