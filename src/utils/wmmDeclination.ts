import {
  calculateGridConvergence,
  formatAngleDms,
  GridConvergenceInfo,
} from './geo';

/**
 * NOAA/NCEI World Magnetic Model 2025 (WMM2025, Epoch 2025.0)
 * Spherical harmonic main-field (g, h) and secular-variation (dg, dh) Gauss coefficients
 * in nanoTesla (nT) and nT/yr up to degree N = 6 (global accuracy well within ~0.05°).
 */
const WMM2025_EPOCH = 2025.0;
const WMM_MAX_DEGREE = 6;
const WMM_RE_KM = 6371.2;

// WGS84 ellipsoid parameters (km)
const WGS84_A_KM = 6378.137;
const WGS84_B_KM = 6356.752314245;

// Indexed as [n][m], 1-based n in 1..6, m in 0..n
const WMM2025_G: number[][] = [
  [],
  [-29351.8, -1410.8],
  [-2556.6, 2951.1, 1649.3],
  [1361.0, -2404.1, 1243.8, 453.6],
  [895.0, 799.5, 55.7, -281.1, 12.1],
  [-233.2, 368.9, 187.2, -138.7, -142.0, 20.9],
  [64.4, 63.8, 76.9, -115.7, -40.9, 14.9, -60.7],
];

const WMM2025_H: number[][] = [
  [],
  [0, 4545.4],
  [0, -3133.6, -815.1],
  [0, -56.6, 237.5, -549.5],
  [0, 278.6, -133.9, 212.0, -375.6],
  [0, 45.4, 220.2, -122.9, 43.0, 106.1],
  [0, -18.4, 16.8, 48.8, -59.8, 10.9, 72.7],
];

const WMM2025_DG: number[][] = [
  [],
  [12.0, 9.7],
  [-11.6, -5.2, -8.0],
  [-1.3, -4.2, 2.3, -15.6],
  [-1.6, -2.4, -6.0, 5.6, -7.0],
  [0.6, 1.4, 0.0, 0.6, 2.2, 0.9],
  [-0.2, -0.4, 0.9, 1.2, -0.9, 0.3, 0.9],
];

const WMM2025_DH: number[][] = [
  [],
  [0, -21.5],
  [0, -27.7, -12.1],
  [0, 4.0, -0.3, -4.1],
  [0, -1.1, 4.1, 1.6, -4.4],
  [0, -0.5, 2.2, 0.4, 1.7, 1.9],
  [0, 0.3, -1.6, -0.4, 0.9, 0.7, 0.9],
];

export interface WmmDeclinationResult {
  declinationDeg: number;
  annualChangeDegPerYear: number;
  decimalYear: number;
  modelName: 'WMM2025';
}

export interface DeclinationAndGmaSnapshot {
  lat: number;
  lon: number;
  decimalYear: number;
  modelName: 'WMM2025';
  annualChangeDegPerYear: number;
  gridConvergence: GridConvergenceInfo;
  declinationDirection: 'E' | 'W';
  declinationDirectionLabel: 'Timur (E)' | 'Barat (W)';
  declinationDms: string;
  declinationDecimalStr: string;
  convergenceDirection: 'E' | 'W';
  convergenceDirectionLabel: 'Timur (E)' | 'Barat (W)';
  convergenceDms: string;
  convergenceDecimalStr: string;
  gmaDirection: 'E' | 'W';
  gmaDirectionLabel: 'Timur (E)' | 'Barat (W)';
  gmaDms: string;
  gmaDecimalStr: string;
  centralMeridianLabel: string;
}

/**
 * Converts a Date or `YYYY-MM-DD` / `YYYY` string into a precise decimal year (e.g. `2026.92`).
 */
export function dateToDecimalYear(dateInput?: Date | string | null): number {
  let d: Date;
  if (dateInput instanceof Date && !Number.isNaN(dateInput.getTime())) {
    d = dateInput;
  } else if (typeof dateInput === 'string' && dateInput.trim().length > 0) {
    const trimmed = dateInput.trim();
    if (/^\d{4}$/.test(trimmed)) {
      return Number(trimmed) + 0.5;
    }
    const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
    if (isoMatch) {
      d = new Date(
        Date.UTC(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]))
      );
    } else {
      const parsed = new Date(trimmed);
      d = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
    }
  } else {
    d = new Date();
  }

  const year = d.getUTCFullYear();
  const startOfYear = Date.UTC(year, 0, 1);
  const startOfNextYear = Date.UTC(year + 1, 0, 1);
  const fraction = (d.getTime() - startOfYear) / (startOfNextYear - startOfYear);
  return Number((year + Math.max(0, Math.min(1, fraction))).toFixed(4));
}

function evaluateWmmDeclinationRaw(
  latDeg: number,
  lonDeg: number,
  decimalYear: number,
  altitudeKm: number = 0
): number {
  const clampedLat = Math.max(-89.999, Math.min(89.999, latDeg));
  const phi = (clampedLat * Math.PI) / 180;
  const lambda = (lonDeg * Math.PI) / 180;
  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);

  // Geodetic (WGS84) to geocentric spherical coordinates
  const a2 = WGS84_A_KM * WGS84_A_KM;
  const b2 = WGS84_B_KM * WGS84_B_KM;
  const rc = Math.sqrt(a2 * cosPhi * cosPhi + b2 * sinPhi * sinPhi);
  const xp = (altitudeKm + a2 / rc) * cosPhi;
  const zp = (altitudeKm + b2 / rc) * sinPhi;
  const r = Math.sqrt(xp * xp + zp * zp);

  const sinPhiPrime = zp / r; // sin(geocentric lat) = cos(colatitude)
  const cosPhiPrime = xp / r; // cos(geocentric lat) = sin(colatitude)
  const psi = Math.atan2(zp, xp) - phi; // geocentric - geodetic latitude difference

  const dt = decimalYear - WMM2025_EPOCH;

  // Schmidt quasi-normalized associated Legendre functions P[n][m] and dP/d(theta)
  const P: number[][] = Array.from({ length: WMM_MAX_DEGREE + 1 }, () =>
    new Array(WMM_MAX_DEGREE + 1).fill(0)
  );
  const dP: number[][] = Array.from({ length: WMM_MAX_DEGREE + 1 }, () =>
    new Array(WMM_MAX_DEGREE + 1).fill(0)
  );

  P[0][0] = 1.0;
  dP[0][0] = 0.0;

  for (let n = 1; n <= WMM_MAX_DEGREE; n++) {
    for (let m = 0; m <= n; m++) {
      if (n === m) {
        const factor = n === 1 ? 1.0 : Math.sqrt((2 * n - 1) / (2 * n));
        P[n][n] = factor * cosPhiPrime * P[n - 1][n - 1];
        dP[n][n] =
          factor *
          (cosPhiPrime * dP[n - 1][n - 1] + sinPhiPrime * P[n - 1][n - 1]);
      } else if (n === 1 && m === 0) {
        P[1][0] = sinPhiPrime * P[0][0];
        dP[1][0] = sinPhiPrime * dP[0][0] - cosPhiPrime * P[0][0];
      } else {
        const k1 = Math.sqrt(((2 * n - 1) * (2 * n - 1)) / ((n - m) * (n + m)));
        const k2 =
          n - 2 >= m
            ? Math.sqrt(
                ((n - 1 - m) * (n - 1 + m)) / ((n - m) * (n + m))
              )
            : 0;
        P[n][m] = k1 * sinPhiPrime * P[n - 1][m] - k2 * P[n - 2][m];
        dP[n][m] =
          k1 * (sinPhiPrime * dP[n - 1][m] - cosPhiPrime * P[n - 1][m]) -
          k2 * dP[n - 2][m];
      }
    }
  }

  let bxPrime = 0; // Northward in geocentric frame (-B_theta)
  let byPrime = 0; // Eastward in geocentric frame (B_lambda)
  let bzPrime = 0; // Downward in geocentric frame (-B_r)

  const aOverR = WMM_RE_KM / r;
  let ratioPow = aOverR * aOverR; // (a/r)^2

  for (let n = 1; n <= WMM_MAX_DEGREE; n++) {
    ratioPow *= aOverR; // (a/r)^(n+2)
    for (let m = 0; m <= n; m++) {
      const gnm = WMM2025_G[n][m] + dt * WMM2025_DG[n][m];
      const hnm = WMM2025_H[n][m] + dt * WMM2025_DH[n][m];
      const cosM = Math.cos(m * lambda);
      const sinM = Math.sin(m * lambda);
      const gCosPlusHSin = gnm * cosM + hnm * sinM;
      const gSinMinusHCos = gnm * sinM - hnm * cosM;

      bxPrime += ratioPow * gCosPlusHSin * dP[n][m];
      if (cosPhiPrime > 1e-10) {
        byPrime += (ratioPow * m * gSinMinusHCos * P[n][m]) / cosPhiPrime;
      }
      bzPrime -= (n + 1) * ratioPow * gCosPlusHSin * P[n][m];
    }
  }

  // Rotate from geocentric to WGS84 geodetic frame (psi = phi_geocentric - phi_geodetic)
  const bx = bxPrime * Math.cos(psi) + bzPrime * Math.sin(psi);
  const by = byPrime;

  return (Math.atan2(by, bx) * 180) / Math.PI;
}

/**
 * Computes time-accurate WMM2025 Magnetic Declination (δ) and annual secular variation
 * for any WGS84 latitude/longitude and decimal year.
 */
export function computeWmm2025Declination(
  lat: number,
  lon: number,
  decimalYear: number = dateToDecimalYear(),
  altitudeKm: number = 0
): WmmDeclinationResult {
  const decl = evaluateWmmDeclinationRaw(lat, lon, decimalYear, altitudeKm);
  const declNext = evaluateWmmDeclinationRaw(lat, lon, decimalYear + 1.0, altitudeKm);
  const annualChange = Number((declNext - decl).toFixed(4));

  return {
    declinationDeg: Number(decl.toFixed(6)),
    annualChangeDegPerYear: annualChange,
    decimalYear,
    modelName: 'WMM2025',
  };
}

/**
 * Normalizes any bearing/azimuth angle in degrees into `[0, 360)`.
 */
export function normalizeAzimuth360(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  const wrapped = ((deg % 360) + 360) % 360;
  return wrapped >= 359.99995 ? 0 : wrapped;
}

/**
 * Converts an azimuth using the exact Grid Magnetic Angle (GMA = δ - γ) convention
 * shared with LANDNAV LAB Print Studio:
 * - Kompas → Peta (MN ke GN): `Grid Azimuth = normalize360(Magnetic Azimuth + GMA)`
 * - Peta → Kompas (GN ke MN): `Magnetic Azimuth = normalize360(Grid Azimuth - GMA)`
 */
export function convertAzimuthWithGma(
  azimuthDeg: number,
  gmAngleDeg: number
): {
  compassToMapDeg: number;
  mapToCompassDeg: number;
} {
  const cleanAz = normalizeAzimuth360(azimuthDeg);
  return {
    compassToMapDeg: normalizeAzimuth360(cleanAz + gmAngleDeg),
    mapToCompassDeg: normalizeAzimuth360(cleanAz - gmAngleDeg),
  };
}

/**
 * Calculates the unified Declination (WMM2025), UTM Grid Convergence (γ), and
 * Grid Magnetic Angle (GMA) snapshot by reusing `calculateGridConvergence` from `geo.ts`
 * so values remain 100% consistent with Print Studio GeoPDF legends.
 */
export function calculateDeclinationAndGmaSnapshot(params: {
  lat: number;
  lon: number;
  dateStr?: string;
  overrideUtmZone?: number;
}): DeclinationAndGmaSnapshot {
  const decimalYear = dateToDecimalYear(params.dateStr);
  const wmm = computeWmm2025Declination(params.lat, params.lon, decimalYear);
  const gridConvergence = calculateGridConvergence(
    params.lat,
    params.lon,
    params.overrideUtmZone,
    wmm.declinationDeg
  );

  const declinationDirection: 'E' | 'W' =
    gridConvergence.magneticDeclinationDeg >= 0 ? 'E' : 'W';
  const declinationDirectionLabel: 'Timur (E)' | 'Barat (W)' =
    declinationDirection === 'E' ? 'Timur (E)' : 'Barat (W)';
  const declAbs = Math.abs(gridConvergence.magneticDeclinationDeg);

  const convergenceDirection: 'E' | 'W' = gridConvergence.direction;
  const convergenceDirectionLabel: 'Timur (E)' | 'Barat (W)' =
    convergenceDirection === 'E' ? 'Timur (E)' : 'Barat (W)';

  const gmaDirection: 'E' | 'W' = gridConvergence.gmAngleDeg >= 0 ? 'E' : 'W';
  const gmaDirectionLabel: 'Timur (E)' | 'Barat (W)' =
    gmaDirection === 'E' ? 'Timur (E)' : 'Barat (W)';

  const cm = gridConvergence.centralMeridianDeg;
  const cmDir = cm >= 0 ? 'E' : 'W';
  const centralMeridianLabel = `${Math.abs(cm)}° 00' 00" ${cmDir} (${Math.abs(cm)}° ${cmDir})`;

  return {
    lat: params.lat,
    lon: params.lon,
    decimalYear,
    modelName: wmm.modelName,
    annualChangeDegPerYear: wmm.annualChangeDegPerYear,
    gridConvergence,
    declinationDirection,
    declinationDirectionLabel,
    declinationDms: `${formatAngleDms(declAbs, 0)} ${declinationDirectionLabel}`,
    declinationDecimalStr: `${declAbs.toFixed(2)}° ${declinationDirectionLabel}`,
    convergenceDirection,
    convergenceDirectionLabel,
    convergenceDms: `${formatAngleDms(gridConvergence.convergenceAbsDeg, 0)} ${convergenceDirectionLabel}`,
    convergenceDecimalStr: `${gridConvergence.convergenceAbsDeg.toFixed(2)}° ${convergenceDirectionLabel}`,
    gmaDirection,
    gmaDirectionLabel,
    gmaDms: `${formatAngleDms(gridConvergence.gmAngleAbsDeg, 0)} ${gmaDirectionLabel}`,
    gmaDecimalStr: `${gridConvergence.gmAngleAbsDeg.toFixed(2)}° ${gmaDirectionLabel}`,
    centralMeridianLabel,
  };
}
