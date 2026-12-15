import React, { useEffect, useImperativeHandle, useRef } from 'react';

export interface DynamicScaleBarSpec {
  zoomText: string;
  metersPerPixel: number;
  distanceMeters: number;
  label: string;
  barWidthPx: number;
}

export interface MobileFloatingZoomHudHandle {
  notifyZoomStart: (zoom: number, latDeg: number) => void;
  notifyZoom: (zoom: number, latDeg: number) => void;
  notifyZoomEnd: (zoom: number, latDeg: number) => void;
}

export interface MobileFloatingZoomHudProps {
  initialZoom: number;
  initialLatDeg: number;
  fadeTimeoutMs?: number;
  className?: string;
}

const SCALE_CANDIDATE_DISTANCES_METERS = [
  5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000, 20000, 25000, 50000, 100000,
  200000, 500000, 1000000,
];

export const ZOOM_HUD_AUTO_FADE_MS = 1500;
export const ONE_FINGER_ZOOM_DOUBLE_TAP_MAX_MS = 300;
export const ONE_FINGER_ZOOM_DOUBLE_TAP_MAX_DIST_PX = 40;
export const ONE_FINGER_ZOOM_FIRST_TAP_MAX_MOVE_PX = 12;
export const ONE_FINGER_ZOOM_ACTIVATE_DRAG_PX = 8;
export const ONE_FINGER_ZOOM_PIXELS_PER_LEVEL = 100;

/**
 * Formats the zoom level cleanly (e.g., `Z17` when integer or within 0.05 of integer,
 * or 1 decimal place like `Z16.5` when fractional during continuous one-finger/pinch zoom).
 */
export function formatZoomHudLevelText(zoom: number): string {
  const safeZoom = Number.isFinite(zoom) ? Math.max(1, Math.min(22, zoom)) : 14;
  const roundedInt = Math.round(safeZoom);
  if (Math.abs(safeZoom - roundedInt) < 0.05) {
    return `Z${roundedInt}`;
  }
  return `Z${safeZoom.toFixed(1)}`;
}

/**
 * Computes Web Mercator ground resolution in meters per pixel at a given latitude and zoom level:
 * `156543.03392 * Math.cos(lat * Math.PI / 180) / Math.pow(2, zoom)`
 */
export function computeWebMercatorMetersPerPixel(latDeg: number, zoom: number): number {
  const safeLat = Number.isFinite(latDeg) ? Math.max(-85, Math.min(85, latDeg)) : -7.7;
  const safeZoom = Number.isFinite(zoom) ? Math.max(1, Math.min(22, zoom)) : 14;
  const cosLat = Math.cos((safeLat * Math.PI) / 180);
  return Math.max(0.01, (156543.03392 * Math.max(0.05, cosLat)) / Math.pow(2, safeZoom));
}

export function formatScaleDistanceLabel(distanceMeters: number): string {
  if (distanceMeters >= 1000) {
    const km = distanceMeters / 1000;
    return Number.isInteger(km) ? `${km} km` : `${km.toFixed(1)} km`;
  }
  return `${Math.round(distanceMeters)} m`;
}

/**
 * Computes the dynamic mini horizontal scale bar width (strictly between minBarWidthPx=28 and maxBarWidthPx=64)
 * and rounded metric distance label (`25 m`, `50 m`, `100 m`, `250 m`, `500 m`, `1 km`, `2 km`, etc.).
 */
export function computeDynamicScaleBarSpec(
  latDeg: number,
  zoom: number,
  minBarWidthPx: number = 28,
  maxBarWidthPx: number = 64
): DynamicScaleBarSpec {
  const metersPerPixel = computeWebMercatorMetersPerPixel(latDeg, zoom);
  const targetMidPx = (minBarWidthPx + maxBarWidthPx) / 2;

  let chosenDistance = SCALE_CANDIDATE_DISTANCES_METERS[0];
  let bestScore = Number.POSITIVE_INFINITY;

  for (const candidateMeters of SCALE_CANDIDATE_DISTANCES_METERS) {
    const rawPx = candidateMeters / metersPerPixel;
    const isInsideBounds = rawPx >= minBarWidthPx && rawPx <= maxBarWidthPx;
    const penalty = isInsideBounds
      ? 0
      : rawPx < minBarWidthPx
      ? (minBarWidthPx - rawPx) * 10
      : (rawPx - maxBarWidthPx) * 10;
    const score = Math.abs(rawPx - targetMidPx) + penalty;
    if (score < bestScore) {
      bestScore = score;
      chosenDistance = candidateMeters;
    }
  }

  const exactWidthPx = chosenDistance / metersPerPixel;
  const barWidthPx = Math.max(
    minBarWidthPx,
    Math.min(maxBarWidthPx, Math.round(exactWidthPx))
  );

  return {
    zoomText: formatZoomHudLevelText(zoom),
    metersPerPixel,
    distanceMeters: chosenDistance,
    label: formatScaleDistanceLabel(chosenDistance),
    barWidthPx,
  };
}

/**
 * Google Maps / Google Earth one-finger vertical drag convention:
 * - Dragging DOWN (`currentY > startY`) zooms IN (`+delta`)
 * - Dragging UP (`currentY < startY`) zooms OUT (`-delta`)
 * Sensitivity: 1 zoom level per `pixelsPerZoomLevel` (100px, within 90px–110px range).
 */
export function computeOneFingerZoomDelta(
  startY: number,
  currentY: number,
  pixelsPerZoomLevel: number = ONE_FINGER_ZOOM_PIXELS_PER_LEVEL
): number {
  if (!Number.isFinite(startY) || !Number.isFinite(currentY) || pixelsPerZoomLevel <= 0) {
    return 0;
  }
  return (currentY - startY) / pixelsPerZoomLevel;
}

/**
 * Floating Auto-Fade Zoom + Scale HUD (Google Earth Style, Zero Jitter).
 * Updated 100% imperatively via DOM refs (`textContent`, `style.width`, `style.opacity`)
 * during `zoomstart`, `zoom`, and `zoomend` without triggering React re-renders.
 */
const MobileFloatingZoomHudComponent = React.forwardRef<
  MobileFloatingZoomHudHandle,
  MobileFloatingZoomHudProps
>(({ initialZoom, initialLatDeg, fadeTimeoutMs = ZOOM_HUD_AUTO_FADE_MS, className = '' }, ref) => {
  const hudRootRef = useRef<HTMLDivElement | null>(null);
  const zoomTextRef = useRef<HTMLSpanElement | null>(null);
  const scaleBarRef = useRef<HTMLDivElement | null>(null);
  const scaleLabelRef = useRef<HTMLSpanElement | null>(null);
  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const initialSpec = computeDynamicScaleBarSpec(initialLatDeg, initialZoom);

  const clearFadeTimer = () => {
    if (fadeTimerRef.current !== null) {
      clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
  };

  const applySpecImperatively = (zoom: number, latDeg: number) => {
    const spec = computeDynamicScaleBarSpec(latDeg, zoom);
    if (zoomTextRef.current) {
      zoomTextRef.current.textContent = spec.zoomText;
    }
    if (scaleBarRef.current) {
      scaleBarRef.current.style.width = `${spec.barWidthPx}px`;
    }
    if (scaleLabelRef.current) {
      scaleLabelRef.current.textContent = spec.label;
    }
  };

  const showHudImmediately = (zoom: number, latDeg: number) => {
    clearFadeTimer();
    applySpecImperatively(zoom, latDeg);
    if (hudRootRef.current) {
      hudRootRef.current.style.opacity = '1';
      hudRootRef.current.setAttribute('data-visible', 'true');
    }
  };

  const scheduleAutoFade = (zoom: number, latDeg: number) => {
    clearFadeTimer();
    applySpecImperatively(zoom, latDeg);
    if (hudRootRef.current) {
      hudRootRef.current.style.opacity = '1';
      hudRootRef.current.setAttribute('data-visible', 'true');
    }
    fadeTimerRef.current = setTimeout(() => {
      fadeTimerRef.current = null;
      if (hudRootRef.current) {
        hudRootRef.current.style.opacity = '0';
        hudRootRef.current.setAttribute('data-visible', 'false');
      }
    }, fadeTimeoutMs);
  };

  useImperativeHandle(
    ref,
    () => ({
      notifyZoomStart: (zoom: number, latDeg: number) => {
        showHudImmediately(zoom, latDeg);
      },
      notifyZoom: (zoom: number, latDeg: number) => {
        showHudImmediately(zoom, latDeg);
      },
      notifyZoomEnd: (zoom: number, latDeg: number) => {
        scheduleAutoFade(zoom, latDeg);
      },
    }),
    [fadeTimeoutMs]
  );

  useEffect(() => {
    return () => {
      clearFadeTimer();
    };
  }, []);

  return (
    <div
      ref={hudRootRef}
      data-testid="mobile-floating-zoom-hud"
      data-visible="false"
      aria-hidden="true"
      style={{
        opacity: 0,
        transition: 'opacity 250ms ease',
        zIndex: 900,
      }}
      className={`pointer-events-none select-none bg-slate-900/85 text-white border border-slate-700/80 rounded-full px-2.5 py-1 shadow-lg inline-flex items-center gap-2 z-[900] ${className}`}
    >
      {/* Zoom Level Text (e.g., Z17) */}
      <span
        ref={zoomTextRef}
        data-testid="mobile-floating-zoom-hud-level"
        className="text-[11px] font-mono font-extrabold text-amber-400 tracking-tight leading-none"
      >
        {initialSpec.zoomText}
      </span>

      {/* Thin Vertical Divider */}
      <span className="w-[1px] h-3 bg-slate-600/90 shrink-0" />

      {/* Dynamic Mini Horizontal Scale Bar + Rounded Distance Label */}
      <div className="inline-flex items-center gap-1.5">
        <div
          ref={scaleBarRef}
          data-testid="mobile-floating-zoom-hud-bar"
          style={{ width: `${initialSpec.barWidthPx}px` }}
          className="h-1.5 border-b-2 border-l border-r border-white/95 shrink-0"
        />
        <span
          ref={scaleLabelRef}
          data-testid="mobile-floating-zoom-hud-scale-label"
          className="text-[10px] font-mono font-bold text-slate-100 leading-none whitespace-nowrap"
        >
          {initialSpec.label}
        </span>
      </div>
    </div>
  );
});

MobileFloatingZoomHudComponent.displayName = 'MobileFloatingZoomHud';

export const MobileFloatingZoomHud = React.memo(MobileFloatingZoomHudComponent);
