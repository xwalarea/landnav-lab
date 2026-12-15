import L from 'leaflet';

export interface ElevationScrubMapMarkerState {
  lat: number;
  lng: number;
  dist3D: number;
  elev: number | null;
  slopeDeg: number | null;
  colorHex: string;
}

/**
 * Syncs a temporary live `L.circleMarker` highlight dot onto any mounted Leaflet map instance
 * inside `.leaflet-container` while the user scrubs along the Elevation Profile SVG chart.
 * Returns a cleanup callback that removes the temporary highlight marker when scrubbing ends.
 */
export function syncLeafletScrubCircleMarker(
  point: ElevationScrubMapMarkerState | null,
  activeMarkerRef: { current: L.CircleMarker | null }
): void {
  if (typeof document === 'undefined') return;

  if (!point || !Number.isFinite(point.lat) || !Number.isFinite(point.lng)) {
    if (activeMarkerRef.current) {
      try {
        activeMarkerRef.current.remove();
      } catch {
        // ignore detached marker
      }
      activeMarkerRef.current = null;
    }
    return;
  }

  try {
    const containers = document.querySelectorAll('.leaflet-container');
    let attachedMap: L.Map | null = null;
    containers.forEach((el) => {
      if (attachedMap) return;
      const candidate = (el as unknown as { _leaflet_map?: L.Map })._leaflet_map;
      if (candidate && typeof candidate.addLayer === 'function') {
        attachedMap = candidate;
      }
    });

    if (!attachedMap) {
      return;
    }

    if (activeMarkerRef.current) {
      activeMarkerRef.current.setLatLng([point.lat, point.lng]);
      activeMarkerRef.current.setStyle({
        fillColor: point.colorHex || '#22c55e',
        color: '#ffffff',
      });
    } else {
      const marker = L.circleMarker([point.lat, point.lng], {
        radius: 7,
        fillColor: point.colorHex || '#22c55e',
        fillOpacity: 1,
        color: '#ffffff',
        weight: 2.5,
        interactive: false,
      });
      marker.addTo(attachedMap);
      activeMarkerRef.current = marker;
    }
  } catch {
    // Graceful fallback: TacticalMapCanvas SVG overlay also renders the synced highlight dot
  }
}
