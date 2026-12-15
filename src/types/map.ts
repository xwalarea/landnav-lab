export type ActiveTool =
  | 'pan'
  | 'ruler'
  | 'romer_place'
  | 'add_waypoint'
  | 'draw_route'
  | 'route_cut'
  | 'route_split'
  | 'route_divide'
  | 'draw_area'
  | 'erase_feature';

export type MapOrientationMode = 'north_up' | 'heading_up';

export interface TacticalPoint {
  x: number; // scene / pixel x
  y: number; // scene / pixel y
  easting: number;
  northing: number;
  lat: number;
  lon: number;
}

export interface MapWaypoint {
  id: string;
  name: string;
  category: 'summit' | 'waterfall' | 'post' | 'camp' | 'resort';
  utmEasting: number;
  utmNorthing: number;
  elevationMeters?: number | null;
  description?: string;
  color?: string;
  size?: number;
  isCustom?: boolean;
  visible?: boolean;
  createdAt?: string;
}

export interface RouteVertex {
  id: string;
  easting: number;
  northing: number;
  lat?: number;
  lon?: number;
  label?: string;
  elevationMeters?: number | null;
  /** Track segment index (0-based or 1-based) for multi-segment GPX tracks, drawn route segments, or divided intervals */
  segmentIndex?: number;
  /** Marks an internal segment boundary/node along the line for Split/Divide without rendering as a dot/waypoint */
  isSegmentNode?: boolean;
  /** True when this vertex is a user-tapped anchor point (start/intermediate/end waypoint), false for intermediate snapped trail/road vertices */
  isAnchorNode?: boolean;
  /** Routing mode used to generate the segment leading to this vertex ('trail' | 'road' | 'straight') */
  routingMode?: 'trail' | 'road' | 'straight';
  /** Whether the segment leading to this vertex fell back to straight line due to offline/timeout/>150m */
  isFallback?: boolean;
  /** Optional fallback reason string when isFallback is true */
  fallbackReason?: string;
}

export interface RouteDivisionMarker {
  easting: number;
  northing: number;
  distanceFromStartMeters: number;
  segmentIndex: number;
  azimuthDeg: number;
  label: string;
}

export type TacticalLineType = 'route' | 'track' | 'tracklog' | 'line';

export type DrawnRouteSlopeSeverity = 'safe' | 'medium' | 'danger' | 'unknown';

export interface DrawnRouteSlopeSegment {
  index: number;
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  startEasting: number;
  startNorthing: number;
  endEasting: number;
  endNorthing: number;
  startElevationMeters: number | null;
  endElevationMeters: number | null;
  segmentDistanceMeters: number;
  slopeAngleDeg: number | null;
  pathSlopeDeg?: number | null;
  terrainSlopeDeg?: number | null;
  effectiveHazardSlope?: number | null;
  isSteepCrossSlope?: boolean;
  severity: DrawnRouteSlopeSeverity;
  colorHex: string;
  /** Parent user-drawn segment index (1-based) */
  parentSegmentIndex?: number;
  /** Routing mode used for this segment ('trail' | 'road' | 'straight') */
  routingMode?: 'trail' | 'road' | 'straight';
  /** True if this segment was a fallback to straight line (rendered as a dashed line on the map) */
  isFallback?: boolean;
}

export interface DrawnRouteSlopeSummary {
  totalDistanceMeters: number;
  totalDistance3DMeters?: number;
  totalDistance2DMeters?: number;
  elevationGainMeters?: number;
  elevationLossMeters?: number;
  minElevationMeters?: number | null;
  maxElevationMeters?: number | null;
  maxSlopeAngleDeg: number | null;
  maxPathSlopeDeg?: number | null;
  maxTerrainSlopeDeg?: number | null;
  hasDangerSlope: boolean;
  hasMediumSlope: boolean;
  hasSteepCrossSlope?: boolean;
  hasElevationData: boolean;
  safeSegmentCount: number;
  mediumSegmentCount: number;
  dangerSegmentCount: number;
  warningText: string | null;
}

export interface TacticalRoute {
  id: string;
  name: string;
  lineType?: TacticalLineType;
  color: string;
  size?: number;
  weight?: number;
  visible: boolean;
  points: RouteVertex[];
  /** Continuous array of [lat, lon] coordinate pairs (Leaflet standard) */
  latLonCoordinates?: [number, number][];
  totalDistanceMeters: number;
  divisionMarkers?: RouteDivisionMarker[];
  description?: string;
  createdAt: string;
  /** When true (default for GPX/KML tracks/tracklogs & routes), render purely as a line without vertex dots or segment labels */
  hideSegmentDotsAndLabels?: boolean;
  /** Slope color-coded segments (Green 0-20°, Yellow 21-35°, Red >35°) computed via elevationService.ts */
  slopeSegments?: DrawnRouteSlopeSegment[];
  /** Summary of terrain slope severity along the route (Total Distance, Max Slope °, and Red >35° warning) */
  slopeSummary?: DrawnRouteSlopeSummary | null;
}

export interface TacticalArea {
  id: string;
  name: string;
  color: string;
  fillColor?: string;
  fillOpacity?: number;
  size?: number;
  weight?: number;
  visible: boolean;
  points: RouteVertex[];
  /** Flat array of [Lat, Lng] coordinate pairs (Leaflet <Polygon> format) */
  latLonCoordinates?: [number, number][];
  areaSqMeters: number;
  areaHectares: number;
  areaSqKm: number;
  perimeterMeters: number;
  centroidUtm: [number, number];
  description?: string;
  createdAt: string;
}

export interface RulerMeasurement {
  start: TacticalPoint;
  end: TacticalPoint;
  distanceMeters: number;
  distanceKm: number;
  azimuthDeg: number;
  azimuthMils: number;
  backAzimuthDeg: number;
  elevationDiff?: number;
}

export interface ProtractorAngleData {
  centerEasting: number;
  centerNorthing: number;
  targetEasting: number;
  targetNorthing: number;
  azimuthDeg: number;
  azimuthMils: number;
  backAzimuthDeg: number;
  magneticAzimuthDeg: number;
  distanceMeters: number;
  distanceKm: number;
}

export interface RomerState {
  visible: boolean;
  x: number; // center position in map pixel space
  y: number;
  rotationDeg: number; // 0 - 360
  opacity: number; // 0.1 - 1.0
  scaleFactor: number; // 1.0 = standard
  scaleType: '1:25000' | '1:50000' | '1:100000';
  isDragging: boolean;
  isRotating: boolean;
  autoScaleWithZoom: boolean;
  activeFunction: 'dual' | 'angle' | 'utm';
  // Angle hairline target offset in map pixels from center
  targetOffset: { dx: number; dy: number };
  // Karvak (1km Grid Box) calibration & lock functionality
  isLockedToKarvak?: boolean; // When true, scale is locked and follows map zoom 1:1
  showKarvakGuide?: boolean; // When true, renders visual 1000m x 1000m karvak reference box
}

export interface KmlFeature {
  id: string;
  name: string;
  type: 'Point' | 'LineString' | 'Polygon';
  coordinates: [number, number][]; // [lon, lat] GeoJSON format
  latLonCoordinates?: [number, number][]; // [lat, lon] Leaflet format
  color?: string;
  fillColor?: string;
  fillOpacity?: number;
  size?: number;
  weight?: number;
  description?: string;
}

export interface MapLayerConfig {
  showNeatlineGrid: boolean; // Main UTM Grid (Easting/Northing)
  showGraticule: boolean; // Lat/Lon grid
  showWaypoints: boolean;
  showKmlVectors: boolean;
  showGpxLayer?: boolean; // Imported GPX tracks/routes & active/recorded GPS tracklogs (defaults to true)
  showContourOverlay: boolean;
  showRasterMap?: boolean; // Whether the raster map is available/displayed (when true and OpenTopoMap is active, raster overlays OpenTopoMap)
  rasterOverlayOpacity?: number; // Opacity of the raster map when overlaying OpenTopoMap (0.15 - 1.0)
  showOnlineTopoOverlay?: boolean; // Live OpenTopoMap online slippy tile layer (base layer when enabled)
  onlineTopoOpacity?: number; // 0.15 - 1.0
  showTerrainHillshadeOverlay?: boolean;
  showWaymarkedTrailsOverlay?: boolean;
}

export type GeodeticDatum = 'WGS84' | 'DGN95';

export type CoordinateFormat = 'UTM' | 'DMS' | 'DD';

export interface GroundControlPoint {
  id: string;
  pixelX: number;
  pixelY: number;
  utmEasting?: number;
  utmNorthing?: number;
  lat?: number;
  lon?: number;
  label?: string;
  residualMeters?: number;
  active: boolean;
  /** True when the GCP placed on Layar 1 has been confirmed/validated by click or touch on Layar 2 */
  validatedOnScreen2?: boolean;
  /** True when the GCP was placed or validated using magnetic graticule snapping */
  snappedToGraticule?: boolean;
}

export interface GeoreferenceResult {
  affine: [number, number, number, number, number, number]; // [a, b, c, d, e, f] where X = a*px + b*py + c, Y = d*px + e*py + f
  rmseMeters: number;
  upperLeftX: number;
  upperLeftY: number;
  lowerRightX: number;
  lowerRightY: number;
  zone: number;
  hemisphere: 'N' | 'S';
  datum: GeodeticDatum;
  pointsUsed: number;
  pixelsPerKm: number;
}

export interface CropPrintSettings {
  paperSize: 'A4';
  orientation: 'portrait' | 'landscape';
  scaleRatio: number; // e.g. 25000 for 1:25.000, 50000 for 1:50.000, 10000 for 1:10.000
  customScale?: number;
  title: string;
  subtitle: string;
  sheetNumber: string;
  includeGridUtm: boolean;
  includeGraticuleDms: boolean;
  includeLegend: boolean;
  includeNorthArrow: boolean;
  includeBarScale: boolean;
  includeDeclination: boolean;
  datum: GeodeticDatum;
  dpi: number;
  cropCenterUtm: [number, number];
}

export interface MapCatalogItem {
  id: string;
  title: string;
  subtitle: string;
  category: 'topographic' | 'military' | 'custom';
  scaleLabel: string;
  scaleRatio: number;
  contourIntervalMeters: number;
  declinationText: string;
  declinationDeg: number;
  zoneText: string;
  areaRegion: string;
  imageSrc: string;
  pdfSrc?: string;
  thumbnailSrc: string;
  fileSizeLabel: string;
  dimensions: { w: number; h: number };
  calibration: import('../utils/geo').MapCalibration;
  landmarks: MapWaypoint[];
  isDefault?: boolean;
  isCustom?: boolean;
  isOnlineTopo?: boolean;
  onlineTileProvider?: 'opentopomap' | 'esri_world_imagery' | 'terrain_hillshade' | 'rbi_big';
  initialCenterLat?: number;
  initialCenterLon?: number;
  initialZoom?: number;
  uploadedAt?: string;
  datum?: GeodeticDatum;
  attribution?: string;
  attributionHtml?: string;
  /** Original unwarped source raster image (Blob URL, Base64 data URI, or asset path) for Edit / Re-Rectify */
  sourceImageSrc?: string;
  /** Original unwarped source raster pixel dimensions for Edit / Re-Rectify */
  sourceDimensions?: { w: number; h: number };
  /** Saved Ground Control Points (GCPs) with pixel & real-world coordinates for Edit / Re-Rectify */
  gcpPoints?: import('../utils/geo').RectifyGcpItem[];
  /** True when this entry is a Gaia-style Z/X/Y Offline Tile Pack stored in IndexedDB (`tile_packs` + `tiles`) */
  isOfflineTilePack?: boolean;
  /** ID of the Offline Tile Pack in IndexedDB (`tile_packs` store) */
  offlineTilePackId?: string;
  /** Minimum native zoom level of the Offline Tile Pack */
  minNativeZoom?: number;
  /** Maximum native zoom level of the Offline Tile Pack (supports overzooming up to maxZoom: 18) */
  maxNativeZoom?: number;
}


