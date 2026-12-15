import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  RotateCw,
  Move,
  Compass,
  Crosshair,
  Maximize2,
  Navigation,
  Eye,
  Lock,
  Unlock,
  Sliders,
  Ruler,
  Sparkles,
} from 'lucide-react';
import { RomerState, TacticalPoint, ProtractorAngleData } from '../types/map';
import {
  computeRomerReading,
  utmToLatLon,
  pixelToUtm,
  calculateAzimuth,
  calculateUtmDistance,
  MapCalibration,
} from '../utils/geo';

interface RomerOverlayProps {
  romerState: RomerState;
  setRomerState: React.Dispatch<React.SetStateAction<RomerState>>;
  mapTransform: { x: number; y: number; scale: number };
  calibration: MapCalibration;
  onRomerPositionChange?: (
    reading: ReturnType<typeof computeRomerReading>,
    point: TacticalPoint
  ) => void;
  onProtractorAngleChange?: (angleData: ProtractorAngleData) => void;
  onZoomAt?: (clientX: number, clientY: number, factor: number) => void;
  containerWidth: number;
  containerHeight: number;
}

export const RomerOverlay: React.FC<RomerOverlayProps> = ({
  romerState,
  setRomerState,
  mapTransform,
  calibration,
  onRomerPositionChange,
  onProtractorAngleChange,
  onZoomAt,
  containerWidth,
  containerHeight,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Interaction tracking (drag whole protractor, rotate, drag angle target needle, or calibrate resize)
  const interactionRef = useRef<{
    mode: 'none' | 'drag' | 'rotate' | 'drag_target' | 'calibrate_resize';
    touchId?: number;
    startX: number;
    startY: number;
    initialRomerX: number;
    initialRomerY: number;
    initialTargetDx: number;
    initialTargetDy: number;
    centerX: number;
    centerY: number;
    startAngle: number;
    initialRotation: number;
    initialScaleFactor: number;
    initialRadius: number;
  }>({
    mode: 'none',
    startX: 0,
    startY: 0,
    initialRomerX: 0,
    initialRomerY: 0,
    initialTargetDx: 0,
    initialTargetDy: 0,
    centerX: 0,
    centerY: 0,
    startAngle: 0,
    initialRotation: 0,
    initialScaleFactor: 1.0,
    initialRadius: 100,
  });

  const [interactionType, setInteractionType] = useState<
    'none' | 'drag' | 'rotate' | 'drag_target' | 'calibrate_resize'
  >('none');

  const [isHoveredProtractor, setIsHoveredProtractor] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      setIsTouchDevice(hasTouch);
    }
  }, []);

  // Size of Romer on map paper:
  // In Claket 2025 (1:25.000), 1000m grid = 315.0 map pixels.
  // In protractor_1600.png, 1km roamer arm length = 836.4 px out of 1600 total width.
  const baseMapSize = (calibration.pixelsPerKm * 1600) / 836.4;
  const currentMapSize = baseMapSize * romerState.scaleFactor;
  const screenWidth = currentMapSize * mapTransform.scale;
  const screenHeight = currentMapSize * mapTransform.scale;
  const karvakScreenPixels = calibration.pixelsPerKm * mapTransform.scale;
  const protractor1kmScreen = karvakScreenPixels * romerState.scaleFactor;

  // Screen position of the Romer Center (titik pusat protraktor)
  const screenCenterX = mapTransform.x + romerState.x * mapTransform.scale;
  const screenCenterY = mapTransform.y + romerState.y * mapTransform.scale;

  // Floating bar positioning: stays safely on screen and never gets clipped by top header
  const barX = Math.max(240, Math.min((containerWidth || window.innerWidth) - 240, screenCenterX));
  const rawTop = screenCenterY - screenHeight / 2 - 16;
  const isClippedTop = rawTop < 75;
  const barY = isClippedTop ? 75 : rawTop;
  const barTransform = isClippedTop ? 'translate(-50%, 0)' : 'translate(-50%, -100%)';

  // Measuring index (Corner L 1:25.000 roamer):
  // Unrotated: center is (0.5, 0.5), corner is (0.6652, 0.3355)
  const relX = 0.6652 - 0.5; // +0.1652
  const relY = 0.3355 - 0.5; // -0.1645

  const rad = (romerState.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  // Offset in map pixels from center:
  const offsetMapX = (relX * cos - relY * sin) * currentMapSize;
  const offsetMapY = (relX * sin + relY * cos) * currentMapSize;

  const measureMapX = romerState.x + offsetMapX;
  const measureMapY = romerState.y + offsetMapY;

  // Screen coordinates of measuring index
  const measureScreenX = screenCenterX + offsetMapX * mapTransform.scale;
  const measureScreenY = screenCenterY + offsetMapY * mapTransform.scale;

  // 1. Calculate UTM & Geographic coordinates for Romer Corner Index
  const [easting, northing] = pixelToUtm(measureMapX, measureMapY, calibration);
  const { lat, lon } = utmToLatLon(
    easting,
    northing,
    calibration.zone,
    calibration.hemisphere === 'S'
  );
  const reading = computeRomerReading(easting, northing);

  // 2. Calculate Angle & Azimuth from Protractor Center to Target Point
  const [centerEasting, centerNorthing] = pixelToUtm(
    romerState.x,
    romerState.y,
    calibration
  );

  // Target point in map pixels
  const targetMapX = romerState.x + (romerState.targetOffset?.dx ?? 250);
  const targetMapY = romerState.y + (romerState.targetOffset?.dy ?? -250);
  const [targetEasting, targetNorthing] = pixelToUtm(targetMapX, targetMapY, calibration);

  // Azimuth calculation
  const azData = calculateAzimuth(
    centerEasting,
    centerNorthing,
    targetEasting,
    targetNorthing
  );
  const distMeters = calculateUtmDistance(
    centerEasting,
    centerNorthing,
    targetEasting,
    targetNorthing
  );
  const magneticAz =
    ((azData.degrees - calibration.magneticDeclinationDeg) % 360 + 360) % 360;

  const targetScreenX = mapTransform.x + targetMapX * mapTransform.scale;
  const targetScreenY = mapTransform.y + targetMapY * mapTransform.scale;

  // Angle rim bead position (radius of protractor outer circle is ~48% of width)
  const rimRadiusPx = (screenWidth * 0.47);
  // Grid Azimuth: 0° is North (negative Y in screen space), 90° is East (positive X)
  const azRad = (azData.degrees * Math.PI) / 180;
  const rimScreenX = screenCenterX + Math.sin(azRad) * rimRadiusPx;
  const rimScreenY = screenCenterY - Math.cos(azRad) * rimRadiusPx;

  // Notify parent on position / angle change
  useEffect(() => {
    if (onRomerPositionChange) {
      onRomerPositionChange(reading, {
        x: measureMapX,
        y: measureMapY,
        easting,
        northing,
        lat,
        lon,
      });
    }
    if (onProtractorAngleChange) {
      onProtractorAngleChange({
        centerEasting,
        centerNorthing,
        targetEasting,
        targetNorthing,
        azimuthDeg: azData.degrees,
        azimuthMils: azData.mils,
        backAzimuthDeg: azData.backDegrees,
        magneticAzimuthDeg: Number(magneticAz.toFixed(1)),
        distanceMeters: distMeters,
        distanceKm: distMeters / 1000,
      });
    }
  }, [
    measureMapX,
    measureMapY,
    easting,
    northing,
    lat,
    lon,
    centerEasting,
    centerNorthing,
    targetEasting,
    targetNorthing,
    azData.degrees,
    azData.mils,
    azData.backDegrees,
    magneticAz,
    distMeters,
  ]);

  // DRAG PROTRACTOR (PAN / SLIDE)
  const startDrag = useCallback(
    (clientX: number, clientY: number, touchId?: number) => {
      interactionRef.current = {
        mode: 'drag',
        touchId,
        startX: clientX,
        startY: clientY,
        initialRomerX: romerState.x,
        initialRomerY: romerState.y,
        initialTargetDx: romerState.targetOffset?.dx ?? 250,
        initialTargetDy: romerState.targetOffset?.dy ?? -250,
        centerX: screenCenterX,
        centerY: screenCenterY,
        startAngle: 0,
        initialRotation: romerState.rotationDeg,
        initialScaleFactor: romerState.scaleFactor,
        initialRadius: 100,
      };

      setInteractionType('drag');
    },
    [romerState.x, romerState.y, romerState.targetOffset, romerState.rotationDeg, romerState.scaleFactor, screenCenterX, screenCenterY]
  );

  const handleMouseDownDrag = useCallback(
    (e: React.MouseEvent) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      startDrag(e.clientX, e.clientY);
    },
    [startDrag]
  );

  const handleTouchStartDrag = useCallback(
    (e: React.TouchEvent) => {
      e.stopPropagation();
      if (e.touches.length > 0) {
        const touch = e.touches[0];
        startDrag(touch.clientX, touch.clientY, touch.identifier);
      }
    },
    [startDrag]
  );

  // ROTATE PROTRACTOR
  const startRotate = useCallback(
    (clientX: number, clientY: number, touchId?: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      const cX = rect ? rect.left + rect.width / 2 : screenCenterX;
      const cY = rect ? rect.top + rect.height / 2 : screenCenterY;
      const angle = Math.atan2(clientY - cY, clientX - cX) * (180 / Math.PI);

      interactionRef.current = {
        mode: 'rotate',
        touchId,
        startX: clientX,
        startY: clientY,
        initialRomerX: romerState.x,
        initialRomerY: romerState.y,
        initialTargetDx: romerState.targetOffset?.dx ?? 250,
        initialTargetDy: romerState.targetOffset?.dy ?? -250,
        centerX: cX,
        centerY: cY,
        startAngle: angle,
        initialRotation: romerState.rotationDeg,
        initialScaleFactor: romerState.scaleFactor,
        initialRadius: 100,
      };

      setInteractionType('rotate');
    },
    [romerState.x, romerState.y, romerState.targetOffset, romerState.rotationDeg, romerState.scaleFactor, screenCenterX, screenCenterY]
  );

  const handleMouseDownRotate = useCallback(
    (e: React.MouseEvent) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      startRotate(e.clientX, e.clientY);
    },
    [startRotate]
  );

  const handleTouchStartRotate = useCallback(
    (e: React.TouchEvent) => {
      e.stopPropagation();
      if (e.touches.length > 0) {
        const touch = e.touches[0];
        startRotate(touch.clientX, touch.clientY, touch.identifier);
      }
    },
    [startRotate]
  );

  // DRAG ANGLE TARGET PIN (Ukur Sudut ke Titik Sasaran)
  const startTargetPin = useCallback(
    (clientX: number, clientY: number, touchId?: number) => {
      interactionRef.current = {
        mode: 'drag_target',
        touchId,
        startX: clientX,
        startY: clientY,
        initialRomerX: romerState.x,
        initialRomerY: romerState.y,
        initialTargetDx: romerState.targetOffset?.dx ?? 250,
        initialTargetDy: romerState.targetOffset?.dy ?? -250,
        centerX: screenCenterX,
        centerY: screenCenterY,
        startAngle: 0,
        initialRotation: romerState.rotationDeg,
        initialScaleFactor: romerState.scaleFactor,
        initialRadius: 100,
      };

      setInteractionType('drag_target');
    },
    [romerState.x, romerState.y, romerState.targetOffset, romerState.rotationDeg, romerState.scaleFactor, screenCenterX, screenCenterY]
  );

  const handleMouseDownTargetPin = useCallback(
    (e: React.MouseEvent) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      startTargetPin(e.clientX, e.clientY);
    },
    [startTargetPin]
  );

  const handleTouchStartTargetPin = useCallback(
    (e: React.TouchEvent) => {
      e.stopPropagation();
      if (e.touches.length > 0) {
        const touch = e.touches[0];
        startTargetPin(touch.clientX, touch.clientY, touch.identifier);
      }
    },
    [startTargetPin]
  );

  // INTERACTIVE RESIZE & KARVAK CALIBRATION
  const startResize = useCallback(
    (clientX: number, clientY: number, touchId?: number) => {
      if (romerState.isLockedToKarvak) return;

      const rect = containerRef.current?.getBoundingClientRect();
      const cX = rect ? rect.left + rect.width / 2 : screenCenterX;
      const cY = rect ? rect.top + rect.height / 2 : screenCenterY;
      const initialRadius = Math.hypot(clientX - cX, clientY - cY);

      interactionRef.current = {
        mode: 'calibrate_resize',
        touchId,
        startX: clientX,
        startY: clientY,
        initialRomerX: romerState.x,
        initialRomerY: romerState.y,
        initialTargetDx: romerState.targetOffset?.dx ?? 250,
        initialTargetDy: romerState.targetOffset?.dy ?? -250,
        centerX: cX,
        centerY: cY,
        startAngle: 0,
        initialRotation: romerState.rotationDeg,
        initialScaleFactor: romerState.scaleFactor,
        initialRadius: Math.max(30, initialRadius),
      };

      setInteractionType('calibrate_resize');
    },
    [
      romerState.isLockedToKarvak,
      romerState.scaleFactor,
      romerState.x,
      romerState.y,
      romerState.targetOffset,
      romerState.rotationDeg,
      screenCenterX,
      screenCenterY,
    ]
  );

  const handleMouseDownResize = useCallback(
    (e: React.MouseEvent) => {
      if (e.button !== 0 || romerState.isLockedToKarvak) return;
      e.stopPropagation();
      e.preventDefault();
      startResize(e.clientX, e.clientY);
    },
    [romerState.isLockedToKarvak, startResize]
  );

  const handleTouchStartResize = useCallback(
    (e: React.TouchEvent) => {
      if (romerState.isLockedToKarvak) return;
      e.stopPropagation();
      if (e.touches.length > 0) {
        const touch = e.touches[0];
        startResize(touch.clientX, touch.clientY, touch.identifier);
      }
    },
    [romerState.isLockedToKarvak, startResize]
  );

  // Global Mouse & Touch Movement & End
  useEffect(() => {
    const updateInteraction = (clientX: number, clientY: number) => {
      const state = interactionRef.current;
      if (state.mode === 'drag') {
        const dx = (clientX - state.startX) / mapTransform.scale;
        const dy = (clientY - state.startY) / mapTransform.scale;
        setRomerState((prev) => ({
          ...prev,
          x: state.initialRomerX + dx,
          y: state.initialRomerY + dy,
        }));
      } else if (state.mode === 'rotate') {
        const currentAngle =
          Math.atan2(clientY - state.centerY, clientX - state.centerX) * (180 / Math.PI);
        let delta = currentAngle - state.startAngle;
        let newRot = state.initialRotation + delta;
        newRot = ((newRot % 360) + 360) % 360;
        setRomerState((prev) => ({
          ...prev,
          rotationDeg: Math.round(newRot * 10) / 10,
        }));
      } else if (state.mode === 'drag_target') {
        const dx = (clientX - state.startX) / mapTransform.scale;
        const dy = (clientY - state.startY) / mapTransform.scale;
        setRomerState((prev) => ({
          ...prev,
          targetOffset: {
            dx: state.initialTargetDx + dx,
            dy: state.initialTargetDy + dy,
          },
        }));
      } else if (state.mode === 'calibrate_resize') {
        const currentRadius = Math.hypot(clientX - state.centerX, clientY - state.centerY);
        const ratio = currentRadius / state.initialRadius;
        const newScale = Math.max(0.4, Math.min(2.5, state.initialScaleFactor * ratio));
        setRomerState((prev) => ({
          ...prev,
          scaleFactor: Number(newScale.toFixed(3)),
        }));
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (interactionRef.current.mode === 'none') return;
      updateInteraction(e.clientX, e.clientY);
    };

    const handleTouchMove = (e: TouchEvent) => {
      const state = interactionRef.current;
      if (state.mode === 'none') return;
      if (state.touchId !== undefined) {
        for (let i = 0; i < e.touches.length; i++) {
          if (e.touches[i].identifier === state.touchId) {
            updateInteraction(e.touches[i].clientX, e.touches[i].clientY);
            return;
          }
        }
      }
      if (e.touches.length > 0) {
        updateInteraction(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    const handleInteractionEnd = () => {
      if (interactionRef.current.mode !== 'none') {
        interactionRef.current.mode = 'none';
        setInteractionType('none');
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleInteractionEnd);
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleInteractionEnd);
    window.addEventListener('touchcancel', handleInteractionEnd);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleInteractionEnd);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleInteractionEnd);
      window.removeEventListener('touchcancel', handleInteractionEnd);
    };
  }, [mapTransform.scale, setRomerState]);

  // Handle Wheel: Shift + Wheel rotates protractor; regular Wheel bubbles directly to map container
  const handleWheel = (e: React.WheelEvent) => {
    if (e.shiftKey) {
      e.stopPropagation();
      const delta = e.deltaY > 0 ? 1 : -1;
      setRomerState((prev) => ({
        ...prev,
        rotationDeg: ((prev.rotationDeg + delta * 2) % 360 + 360) % 360,
      }));
    }
    // Regular mouse wheel is NOT stopped here so it bubbles cleanly to TacticalMapCanvas (both Online & Raster maps)
  };

  if (!romerState.visible) return null;

  const showAngleMode = romerState.activeFunction === 'angle' || romerState.activeFunction === 'dual';
  const showUtmMode = romerState.activeFunction === 'utm' || romerState.activeFunction === 'dual';

  // Smart badge positioning: prevent ray badge from overlapping center or target pin
  const rayMidX = (screenCenterX + targetScreenX) / 2;
  const rayMidY = (screenCenterY + targetScreenY) / 2;
  // Offset perpendicular to ray by 24px
  const rayAngle = Math.atan2(targetScreenY - screenCenterY, targetScreenX - screenCenterX);
  const badgeOffsetX = -Math.sin(rayAngle) * 26;
  const badgeOffsetY = Math.cos(rayAngle) * 26;

  return (
    <div
      data-testid="romer-protractor-overlay"
      className="hidden lg:block absolute inset-0 pointer-events-none z-20 overflow-hidden"
    >
      {/* SVG Tactical Hairline, Azimuth Rays & Romer Guides */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none z-10">
        {/* --- FUNGSI 1: PENGUKURAN SUDUT & AZIMUTH (CENTER TO TARGET) --- */}
        {showAngleMode && (
          <g>
            {/* North Reference Line from Center */}
            <line
              x1={screenCenterX}
              y1={screenCenterY}
              x2={screenCenterX}
              y2={screenCenterY - rimRadiusPx - 36}
              stroke="#38bdf8"
              strokeWidth="2"
              strokeDasharray="4,4"
              opacity="0.85"
            />
            {/* North Arrowhead */}
            <polygon
              points={`${screenCenterX},${screenCenterY - rimRadiusPx - 42} ${screenCenterX - 5},${screenCenterY - rimRadiusPx - 32} ${screenCenterX + 5},${screenCenterY - rimRadiusPx - 32}`}
              className="fill-sky-400"
            />
            <rect
              x={screenCenterX + 8}
              y={screenCenterY - rimRadiusPx - 38}
              width="68"
              height="18"
              rx="3"
              className="fill-slate-950/90 stroke-sky-400/60 stroke-1"
            />
            <text
              x={screenCenterX + 42}
              y={screenCenterY - rimRadiusPx - 25}
              textAnchor="middle"
              className="fill-sky-300 font-mono text-[10px] font-bold"
            >
              UTARA (0°)
            </text>

            {/* Azimuth Ray to Target */}
            <line
              x1={screenCenterX}
              y1={screenCenterY}
              x2={targetScreenX}
              y2={targetScreenY}
              stroke="#f59e0b"
              strokeWidth="2.5"
              strokeLinecap="round"
              opacity="0.95"
            />

            {/* Back-Azimuth Ray (opposite direction) */}
            <line
              x1={screenCenterX}
              y1={screenCenterY}
              x2={screenCenterX - (targetScreenX - screenCenterX) * 0.35}
              y2={screenCenterY - (targetScreenY - screenCenterY) * 0.35}
              stroke="#f59e0b"
              strokeWidth="1.5"
              strokeDasharray="4,4"
              opacity="0.55"
            />

            {/* Center Pivot Crosshair on Titik Pengamat A */}
            <circle
              cx={screenCenterX}
              cy={screenCenterY}
              r="8"
              className="fill-amber-500/25 stroke-amber-400 stroke-2"
            />
            <circle cx={screenCenterX} cy={screenCenterY} r="2.5" className="fill-amber-400" />
            <line
              x1={screenCenterX - 12}
              y1={screenCenterY}
              x2={screenCenterX + 12}
              y2={screenCenterY}
              stroke="#f59e0b"
              strokeWidth="1.5"
            />
            <line
              x1={screenCenterX}
              y1={screenCenterY - 12}
              x2={screenCenterX}
              y2={screenCenterY + 12}
              stroke="#f59e0b"
              strokeWidth="1.5"
            />

            {/* Protractor Rim Reading Bead on the outer circular degree scale */}
            <circle
              cx={rimScreenX}
              cy={rimScreenY}
              r="6.5"
              className="fill-cyan-400 stroke-white stroke-2 shadow-xl"
            />
            <circle
              cx={rimScreenX}
              cy={rimScreenY}
              r="2"
              className="fill-slate-950"
            />

          </g>
        )}

        {/* --- FUNGSI 2: PANDUAN KALIBRASI KOTAK KARVAK 1KM (1000m x 1000m) - HANYA MUNCUL SAAT KALIBRASI --- */}
        {!romerState.isLockedToKarvak && (
          <g transform={`translate(${measureScreenX}, ${measureScreenY}) rotate(${romerState.rotationDeg})`}>
            {/* 1. Kotak Karvak Peta Standar 1:25.000 (1000m x 1000m) */}
            <rect
              x={-karvakScreenPixels}
              y={0}
              width={karvakScreenPixels}
              height={karvakScreenPixels}
              fill="rgba(6, 182, 212, 0.08)"
              stroke="#06b6d4"
              strokeWidth="2"
              strokeDasharray="6,4"
              rx="2"
            />

            {/* Garis Diagonal Panduan Karvak */}
            <line
              x1={0}
              y1={0}
              x2={-karvakScreenPixels}
              y2={karvakScreenPixels}
              stroke="#06b6d4"
              strokeWidth="1"
              strokeDasharray="3,3"
              opacity="0.4"
            />

            {/* 2. Ukuran Lengan Protraktor 1000m Jika Sedang Dikalibrasi */}
            {Math.abs(romerState.scaleFactor - 1.0) > 0.005 && (
              <rect
                x={-protractor1kmScreen}
                y={0}
                width={protractor1kmScreen}
                height={protractor1kmScreen}
                fill="rgba(245, 158, 11, 0.06)"
                stroke="#f59e0b"
                strokeWidth="1.8"
                strokeDasharray="4,3"
                rx="2"
              />
            )}

            {/* Titik Sudut Indeks Romer (0,0) */}
            <circle cx={0} cy={0} r="4" fill="#06b6d4" stroke="#ffffff" strokeWidth="1.5" />

            {/* Label Dimensi Karvak 1km */}
            <g transform={`translate(${-karvakScreenPixels / 2}, -8)`}>
              <rect
                x="-68"
                y="-12"
                width="136"
                height="16"
                rx="3"
                fill="rgba(15, 23, 42, 0.9)"
                stroke="#06b6d4"
                strokeWidth="1"
              />
              <text
                x="0"
                y="0"
                textAnchor="middle"
                fill="#38bdf8"
                fontSize="10"
                fontFamily="monospace"
                fontWeight="bold"
              >
                1 Karvak Peta (1.000m)
              </text>
            </g>

            {/* Label Samping Northing */}
            <g transform={`translate(${8}, ${karvakScreenPixels / 2}) rotate(90)`}>
              <rect
                x="-55"
                y="-12"
                width="110"
                height="16"
                rx="3"
                fill="rgba(15, 23, 42, 0.9)"
                stroke="#06b6d4"
                strokeWidth="1"
              />
              <text
                x="0"
                y="0"
                textAnchor="middle"
                fill="#38bdf8"
                fontSize="10"
                fontFamily="monospace"
                fontWeight="bold"
              >
                1.000m Northing
              </text>
            </g>

            {/* Status Kalibrasi Badge */}
            <g transform={`translate(${-karvakScreenPixels + 8}, ${karvakScreenPixels - 10})`}>
              <rect
                x="0"
                y="-14"
                width={Math.abs(romerState.scaleFactor - 1.0) < 0.005 ? "150" : "160"}
                height="18"
                rx="3"
                fill="rgba(2, 6, 23, 0.95)"
                stroke={Math.abs(romerState.scaleFactor - 1.0) < 0.005 ? "#10b981" : "#f59e0b"}
                strokeWidth="1"
              />
              <text
                x="6"
                y="-2"
                fill={Math.abs(romerState.scaleFactor - 1.0) < 0.005 ? "#34d399" : "#fbbf24"}
                fontSize="9.5"
                fontFamily="monospace"
                fontWeight="bold"
              >
                {Math.abs(romerState.scaleFactor - 1.0) < 0.005
                  ? '✓ 1:1 KARVAK SINKRON'
                  : `KALIBRASI: ${(romerState.scaleFactor * 100).toFixed(1)}%`}
              </text>
            </g>
          </g>
        )}
      </svg>

      {/* Target Pin (Sasaran Pengukuran Sudut B) - Draggable dengan Badge Azimuth & Back Mengikuti Sudut Sasaran */}
      {showAngleMode && (
        <div
          style={{
            left: `${targetScreenX}px`,
            top: `${targetScreenY}px`,
            transform: 'translate(-50%, -50%)',
            touchAction: 'none',
          }}
          onMouseDown={handleMouseDownTargetPin}
          onTouchStart={handleTouchStartTargetPin}
          title="Sasaran Sudut (B) - Tarik lingkaran ini ke titik sasaran di peta untuk mengukur azimuth & back-azimuth"
          className="absolute z-30 pointer-events-auto cursor-grab active:cursor-grabbing group select-none flex items-center gap-2 touch-none p-1"
        >
          {/* Titik Sasaran (B): Lingkaran Kecil Clear & Badge (B) */}
          <div className="flex flex-col items-center shrink-0">
            {/* Lingkaran Kecil Clear Transparan Tanpa Crosshair */}
            <div className="w-4 h-4 rounded-full bg-amber-400/20 hover:bg-amber-400/40 active:bg-amber-400/60 border-2 border-amber-400/90 backdrop-blur-[0.5px] shadow-sm transition-transform group-hover:scale-125" />

            {/* Badge Kecil Sederhana Clear (B) */}
            <div className="mt-0.5 px-1 py-0.2 rounded-full bg-black/40 group-hover:bg-black/60 border border-amber-400/30 backdrop-blur-[1px] text-[8px] font-bold text-amber-200/90 font-mono tracking-wider whitespace-nowrap shadow-sm pointer-events-none transition-colors">
              (B)
            </div>
          </div>

          {/* Badge Sudut Azimuth & Back (Hanya informasi azimuth dan back, mengikuti sudut sasaran) */}
          <div className="px-2.5 py-1 rounded-md bg-slate-950/80 hover:bg-slate-950/95 border border-amber-400/40 backdrop-blur-md shadow-xl text-[10px] font-mono pointer-events-none select-none transition-all">
            <div className="flex items-center gap-1.5 whitespace-nowrap leading-tight">
              <span className="text-cyan-300 font-semibold text-[9px] uppercase tracking-wider">Azimuth:</span>
              <span className="font-bold text-amber-300 text-[11px]">{azData.degrees.toFixed(1)}°</span>
              <span className="text-[8.5px] text-slate-400">({azData.mils} mils)</span>
            </div>
            <div className="flex items-center gap-1.5 whitespace-nowrap leading-tight mt-0.5">
              <span className="text-slate-400 font-semibold text-[9px] uppercase tracking-wider">Back:</span>
              <span className="font-bold text-cyan-300 text-[10.5px]">{azData.backDegrees.toFixed(1)}°</span>
            </div>
          </div>
        </div>
      )}

      {/* Upright Floating Karvak Calibration Bar - HANYA MUNCUL JIKA MEMBUKA OPSI "BUKA KUNCI (MODE KALIBRASI)" */}
      {!romerState.isLockedToKarvak && (
        <div
          style={{
            left: `${barX}px`,
            top: `${barY}px`,
            transform: barTransform,
            touchAction: 'none',
          }}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className="absolute z-30 pointer-events-auto flex items-center gap-2 p-1.5 rounded-xl border backdrop-blur-md shadow-2xl transition-all duration-200 select-none bg-slate-950/95 border-amber-500/80 ring-2 ring-amber-500/30 touch-none"
        >
          {/* Status Badge */}
          <div className="px-2 py-1 rounded-md text-[10.5px] font-mono font-bold flex items-center gap-1 border bg-amber-500/20 text-amber-300 border-amber-500/40 animate-pulse">
            <Unlock className="w-3 h-3 text-amber-400" />
            <span>Mode Kalibrasi Aktif</span>
          </div>

          {/* Tombol Simpan & Kunci Karvak (Menutup Bilah Melayang) */}
          <button
            onClick={() => {
              setRomerState((prev) => ({
                ...prev,
                isLockedToKarvak: true,
                showKarvakGuide: false,
              }));
            }}
            title="Klik untuk mengunci ukuran protraktor setelah pas dengan karvak peta dan menutup bilah kalibrasi."
            className="px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all shadow-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-black animate-pulse border border-amber-300 shadow-amber-500/20"
          >
            <Lock className="w-3.5 h-3.5 text-slate-950" />
            <span>🔒 Kunci Ukuran Karvak (Tutup Bilah)</span>
          </button>

          {/* Calibration Controls & Readout */}
          <div className="flex items-center gap-1.5 text-xs">
            {/* Scale percentage readout */}
            <div
              title="Faktor skala ukuran protraktor relatif terhadap kalibrasi karvak standar 1:25.000"
              className="px-2 py-1 rounded bg-slate-900 border border-slate-800 font-mono text-[11px] font-bold text-amber-300 flex items-center gap-1"
            >
              <span className="text-slate-400 text-[10px]">Skala:</span>
              <span>{(romerState.scaleFactor * 100).toFixed(1)}%</span>
            </div>

            <div className="flex items-center gap-0.5">
              <button
                onClick={() =>
                  setRomerState((prev) => ({
                    ...prev,
                    scaleFactor: Math.max(0.4, Number((prev.scaleFactor - 0.01).toFixed(3))),
                  }))
                }
                title="Kecilkan ukuran protraktor 1%"
                className="px-1.5 py-1 rounded bg-slate-800 hover:bg-slate-700 active:bg-amber-600 text-slate-200 border border-slate-700 text-xs font-mono font-bold transition-colors"
              >
                -1%
              </button>
              <button
                onClick={() =>
                  setRomerState((prev) => ({
                    ...prev,
                    scaleFactor: Math.min(2.5, Number((prev.scaleFactor + 0.01).toFixed(3))),
                  }))
                }
                title="Besarkan ukuran protraktor 1%"
                className="px-1.5 py-1 rounded bg-slate-800 hover:bg-slate-700 active:bg-amber-600 text-slate-200 border border-slate-700 text-xs font-mono font-bold transition-colors"
              >
                +1%
              </button>
              <button
                onClick={() =>
                  setRomerState((prev) => ({
                    ...prev,
                    scaleFactor: 1.0,
                  }))
                }
                title="Reset ukuran ke 100% (standar peta 1:25.000)"
                className="px-2 py-1 rounded bg-slate-800 hover:bg-cyan-950/60 active:bg-cyan-600 text-cyan-300 border border-slate-700 text-[11px] font-semibold transition-colors"
              >
                Reset 100%
              </button>
            </div>

            {/* Karvak Guide Toggle Button */}
            <button
              onClick={() =>
                setRomerState((prev) => ({
                  ...prev,
                  showKarvakGuide: !prev.showKarvakGuide,
                }))
              }
              title="Tampilkan garis kotak panduan Karvak 1km untuk mencocokkan garis grid peta"
              className={`px-2 py-1 rounded text-xs font-medium border flex items-center gap-1 transition-colors ${
                romerState.showKarvakGuide
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow-xs'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-400 border-slate-700 hover:text-slate-200'
              }`}
            >
              <Ruler className="w-3 h-3 text-cyan-400" />
              <span>{romerState.showKarvakGuide ? 'Kotak 1km (ON)' : 'Kotak 1km'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Draggable & Rotatable Acrylic Protractor Container */}
      <div
        ref={containerRef}
        style={{
          width: `${screenWidth}px`,
          height: `${screenHeight}px`,
          left: `${screenCenterX - screenWidth / 2}px`,
          top: `${screenCenterY - screenHeight / 2}px`,
          transform: `rotate(${romerState.rotationDeg}deg)`,
          opacity: romerState.opacity,
          touchAction: 'none',
        }}
        onMouseEnter={() => setIsHoveredProtractor(true)}
        onMouseLeave={() => setIsHoveredProtractor(false)}
        onWheel={handleWheel}
        className={`absolute pointer-events-auto select-none touch-none transition-opacity duration-150 ${
          interactionType === 'drag'
            ? 'cursor-grabbing ring-2 ring-amber-400/90 rounded-2xl'
            : interactionType === 'rotate'
            ? 'cursor-alias ring-2 ring-cyan-400/90 rounded-2xl'
            : interactionType === 'calibrate_resize'
            ? 'cursor-nwse-resize ring-2 ring-amber-500 rounded-2xl'
            : 'cursor-grab hover:ring-1 hover:ring-amber-500/50 rounded-2xl'
        }`}
        onMouseDown={handleMouseDownDrag}
        onTouchStart={handleTouchStartDrag}
        title="Klik/sentuh dan tarik ke mana saja di badan protraktor untuk menggeser (pan) protraktor"
      >
        {/* Actual High-Res Protractor Image */}
        <img
          src="/assets/aistudio/protractor_1600.png"
          alt="Military Protractor & Romer Coordinate Scale"
          draggable={false}
          className="w-full h-full object-contain pointer-events-none drop-shadow-2xl select-none"
        />

        {/* Center Pivot Drag Anchor with Function Indicator - Tampil di HP/Touch atau saat kursor hover */}
        <div
          style={{ touchAction: 'none' }}
          onMouseDown={handleMouseDownDrag}
          onTouchStart={handleTouchStartDrag}
          className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 px-2.5 py-1 bg-slate-950/60 hover:bg-slate-900/80 border border-amber-400/60 backdrop-blur-[2px] rounded-full shadow-md flex items-center gap-1 text-[10px] font-semibold text-slate-200 cursor-grab active:cursor-grabbing transition-all duration-200 pointer-events-auto touch-none ${
            isTouchDevice || isHoveredProtractor || interactionType === 'drag'
              ? 'opacity-100 scale-100 pointer-events-auto'
              : 'opacity-0 scale-90 pointer-events-none'
          }`}
          title="Pusat Protraktor: Titik Awal Pengukuran Sudut Azimuth (A). Tarik untuk geser."
        >
          <Compass className="w-3.5 h-3.5 text-amber-300" />
          <span>Pusat Sudut (A)</span>
        </div>

        {/* Top Rotation Knob - Tampil di HP/Touch atau saat kursor hover */}
        <div
          style={{ touchAction: 'none' }}
          onMouseDown={handleMouseDownRotate}
          onTouchStart={handleTouchStartRotate}
          title="Tarik knob ini memutar sudut protraktor (atau tekan Shift + Scroll Mouse)"
          className={`absolute -top-5 left-1/2 -translate-x-1/2 px-3 py-1 bg-slate-950/75 hover:bg-cyan-950/90 text-cyan-200 rounded-full border border-cyan-400/80 backdrop-blur-[2px] shadow-lg flex items-center gap-1.5 text-[11px] font-bold cursor-alias pointer-events-auto touch-none transition-all duration-200 hover:scale-105 active:scale-95 ${
            isTouchDevice || isHoveredProtractor || interactionType === 'rotate'
              ? 'opacity-100 translate-y-0 pointer-events-auto'
              : 'opacity-0 translate-y-2 pointer-events-none'
          }`}
        >
          <RotateCw className="w-3.5 h-3.5 text-cyan-300" />
          <span>Putar {romerState.rotationDeg.toFixed(0)}°</span>
        </div>

        {/* Dedicated Bottom Grip Bar to PAN / GESER Protraktor - Tampil di HP/Touch atau saat kursor hover */}
        <div
          style={{ touchAction: 'none' }}
          onMouseDown={handleMouseDownDrag}
          onTouchStart={handleTouchStartDrag}
          title="Tarik bilah ini untuk menggeser (pan) protraktor ke mana saja di atas peta"
          className={`absolute -bottom-6 left-1/2 -translate-x-1/2 px-3.5 py-1 bg-slate-950/75 hover:bg-amber-950/90 text-amber-200 font-bold rounded-full border border-amber-400/80 backdrop-blur-[2px] shadow-lg flex items-center gap-1.5 text-[11px] cursor-grab active:cursor-grabbing pointer-events-auto touch-none transition-all duration-200 hover:scale-105 active:scale-95 ${
            isTouchDevice || isHoveredProtractor || interactionType === 'drag'
              ? 'opacity-100 translate-y-0 pointer-events-auto'
              : 'opacity-0 -translate-y-2 pointer-events-none'
          }`}
        >
          <Move className="w-3.5 h-3.5 text-amber-300" />
          <span>Tarik untuk Geser Protraktor</span>
        </div>

        {/* Interactive Corner Resize Handle (Mode Kalibrasi - Aktif jika TIDAK TERKUNCI) */}
        {!romerState.isLockedToKarvak && (
          <div
            style={{ touchAction: 'none' }}
            onMouseDown={handleMouseDownResize}
            onTouchStart={handleTouchStartResize}
            title="Mode Kalibrasi: Tarik sudut ini untuk menyesuaikan ukuran protraktor dengan karvak peta"
            className="absolute -bottom-4 -right-4 w-9 h-9 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 flex items-center justify-center cursor-nwse-resize shadow-xl border-2 border-white pointer-events-auto touch-none transition-transform hover:scale-125 active:scale-95 z-40 group"
          >
            <Maximize2 className="w-4 h-4 text-slate-950 font-black transition-transform group-hover:rotate-45" />
          </div>
        )}
      </div>
    </div>
  );
};
