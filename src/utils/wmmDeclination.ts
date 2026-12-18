import {
  calculateGridConvergence,
  formatAngleDms,
  GridConvergenceInfo,
} from './geo';

/**
 * NOAA/NCEI & BGS World Magnetic Model 2025 (WMM-2025, Epoch 2025.0, valid 2025.0–2030.0)
 * Embedded verbatim WMM.COF dataset (degree/order up to N = 12, 90 coefficient rows).
 * Stored locally as an offline-first TypeScript constant (zero external network calls).
 */
export const WMM_MAX_DEGREE = 12;
export const WMM_VALIDITY_START_YEAR = 2025.0;
export const WMM_VALIDITY_END_YEAR = 2030.0;
export const WMM_RE_KM = 6371.2;

// WGS84 ellipsoid parameters (km)
export const WGS84_A_KM = 6378.137;
export const WGS84_B_KM = 6356.7523142;

export const WMM_2025_COF = `    2025.0            WMM-2025     11/13/2024
  1  0  -29351.8       0.0       12.0        0.0
  1  1   -1410.8    4545.4        9.7      -21.5
  2  0   -2556.6       0.0      -11.6        0.0
  2  1    2951.1   -3133.6       -5.2      -27.7
  2  2    1649.3    -815.1       -8.0      -12.1
  3  0    1361.0       0.0       -1.3        0.0
  3  1   -2404.1     -56.6       -4.2        4.0
  3  2    1243.8     237.5        0.4       -0.3
  3  3     453.6    -549.5      -15.6       -4.1
  4  0     895.0       0.0       -1.6        0.0
  4  1     799.5     278.6       -2.4       -1.1
  4  2      55.7    -133.9       -6.0        4.1
  4  3    -281.1     212.0        5.6        1.6
  4  4      12.1    -375.6       -7.0       -4.4
  5  0    -233.2       0.0        0.6        0.0
  5  1     368.9      45.4        1.4       -0.5
  5  2     187.2     220.2        0.0        2.2
  5  3    -138.7    -122.9        0.6        0.4
  5  4    -142.0      43.0        2.2        1.7
  5  5      20.9     106.1        0.9        1.9
  6  0      64.4       0.0       -0.2        0.0
  6  1      63.8     -18.4       -0.4        0.3
  6  2      76.9      16.8        0.9       -1.6
  6  3    -115.7      48.8        1.2       -0.4
  6  4     -40.9     -59.8       -0.9        0.9
  6  5      14.9      10.9        0.3        0.7
  6  6     -60.7      72.7        0.9        0.9
  7  0      79.5       0.0       -0.0        0.0
  7  1     -77.0     -48.9       -0.1        0.6
  7  2      -8.8     -14.4       -0.1        0.5
  7  3      59.3      -1.0        0.5       -0.8
  7  4      15.8      23.4       -0.1        0.0
  7  5       2.5      -7.4       -0.8       -1.0
  7  6     -11.1     -25.1       -0.8        0.6
  7  7      14.2      -2.3        0.8       -0.2
  8  0      23.2       0.0       -0.1        0.0
  8  1      10.8       7.1        0.2       -0.2
  8  2     -17.5     -12.6        0.0        0.5
  8  3       2.0      11.4        0.5       -0.4
  8  4     -21.7      -9.7       -0.1        0.4
  8  5      16.9      12.7        0.3       -0.5
  8  6      15.0       0.7        0.2       -0.6
  8  7     -16.8      -5.2       -0.0        0.3
  8  8       0.9       3.9        0.2        0.2
  9  0       4.6       0.0       -0.0        0.0
  9  1       7.8     -24.8       -0.1       -0.3
  9  2       3.0      12.2        0.1        0.3
  9  3      -0.2       8.3        0.3       -0.3
  9  4      -2.5      -3.3       -0.3        0.3
  9  5     -13.1      -5.2        0.0        0.2
  9  6       2.4       7.2        0.3       -0.1
  9  7       8.6      -0.6       -0.1       -0.2
  9  8      -8.7       0.8        0.1        0.4
  9  9     -12.9      10.0       -0.1        0.1
 10  0      -1.3       0.0        0.1        0.0
 10  1      -6.4       3.3        0.0        0.0
 10  2       0.2       0.0        0.1       -0.0
 10  3       2.0       2.4        0.1       -0.2
 10  4      -1.0       5.3       -0.0        0.1
 10  5      -0.6      -9.1       -0.3       -0.1
 10  6      -0.9       0.4        0.0        0.1
 10  7       1.5      -4.2       -0.1        0.0
 10  8       0.9      -3.8       -0.1       -0.1
 10  9      -2.7       0.9       -0.0        0.2
 10 10      -3.9      -9.1       -0.0       -0.0
 11  0       2.9       0.0        0.0        0.0
 11  1      -1.5       0.0       -0.0       -0.0
 11  2      -2.5       2.9        0.0        0.1
 11  3       2.4      -0.6        0.0       -0.0
 11  4      -0.6       0.2        0.0        0.1
 11  5      -0.1       0.5       -0.1       -0.0
 11  6      -0.6      -0.3        0.0       -0.0
 11  7      -0.1      -1.2       -0.0        0.1
 11  8       1.1      -1.7       -0.1       -0.0
 11  9      -1.0      -2.9       -0.1        0.0
 11 10      -0.2      -1.8       -0.1        0.0
 11 11       2.6      -2.3       -0.1        0.0
 12  0      -2.0       0.0        0.0        0.0
 12  1      -0.2      -1.3        0.0       -0.0
 12  2       0.3       0.7       -0.0        0.0
 12  3       1.2       1.0       -0.0       -0.1
 12  4      -1.3      -1.4       -0.0        0.1
 12  5       0.6      -0.0       -0.0       -0.0
 12  6       0.6       0.6        0.1       -0.0
 12  7       0.5      -0.1       -0.0       -0.0
 12  8      -0.1       0.8        0.0        0.0
 12  9      -0.4       0.1        0.0       -0.0
 12 10      -0.2      -1.0       -0.1       -0.0
 12 11      -1.3       0.1       -0.0        0.0
 12 12      -0.7       0.2       -0.1       -0.1
999999999999999999999999999999999999999999999999
999999999999999999999999999999999999999999999999
`;

export interface WmmCofCoefficientRow {
  n: number;
  m: number;
  gnm: number;
  hnm: number;
  dgnm: number;
  dhnm: number;
}

export interface ParsedWmmCofModel {
  epoch: number;
  modelName: string;
  releaseDate: string;
  maxDegree: number;
  rows: WmmCofCoefficientRow[];
  g: number[][];
  h: number[][];
  dg: number[][];
  dh: number[][];
}

function normalizeSignedZero(value: number): number {
  return value === 0 ? 0 : value;
}

function parseFiniteFloat(token: string, label: string, lineIndex: number): number {
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(token)) {
    throw new Error(`Invalid numeric token for ${label} at COF line ${lineIndex + 1}: "${token}"`);
  }
  const num = Number(token);
  if (!Number.isFinite(num)) {
    throw new Error(`Non-finite value for ${label} at COF line ${lineIndex + 1}: "${token}"`);
  }
  return normalizeSignedZero(num);
}

function parseStrictInt(token: string, label: string, lineIndex: number): number {
  if (!/^\d+$/.test(token)) {
    throw new Error(`Invalid integer token for ${label} at COF line ${lineIndex + 1}: "${token}"`);
  }
  const num = Number(token);
  if (!Number.isSafeInteger(num)) {
    throw new Error(`Unsafe integer value for ${label} at COF line ${lineIndex + 1}: "${token}"`);
  }
  return num;
}

/**
 * Parses and validates a standard NOAA/BGS WMM.COF text block:
 * - Normalizes CRLF/CR line endings and trims whitespace.
 * - Ignores blank lines and EOF lines made entirely of `9`s (`999999...`).
 * - Validates header (`epoch`, `modelName`, `releaseDate`), throwing if epoch is invalid.
 * - Validates all 90 rows (`n = 1..maxDegree`, `m = 0..n`), finite numbers, `-0.0 -> 0`,
 *   no duplicate/missing `(n, m)` pairs, and `hnm === 0 && dhnm === 0` whenever `m === 0`.
 */
export function parseWmmCof(
  cofText: string,
  expectedMaxDegree: number = WMM_MAX_DEGREE
): ParsedWmmCofModel {
  if (typeof cofText !== 'string') {
    throw new Error('WMM.COF input must be a string.');
  }

  const normalizedText = cofText.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const lines = normalizedText
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !/^9+$/.test(line));

  if (lines.length < 2) {
    throw new Error('WMM.COF data is empty or missing header/coefficient rows.');
  }

  const headerTokens = lines[0].split(/\s+/);
  if (headerTokens.length < 3) {
    throw new Error(
      `Invalid WMM.COF header format: expected "<epoch> <modelName> <releaseDate>", got "${lines[0]}".`
    );
  }

  const epoch = parseFiniteFloat(headerTokens[0], 'epoch', 0);
  const modelName = headerTokens[1];
  const releaseDate = headerTokens[2];
  if (!modelName || !releaseDate) {
    throw new Error(`WMM.COF header missing modelName or releaseDate: "${lines[0]}".`);
  }

  const expectedRowCount = (expectedMaxDegree * (expectedMaxDegree + 3)) / 2; // 90 for N = 12
  const rows: WmmCofCoefficientRow[] = [];
  const seenPairs = new Set<string>();

  const g: number[][] = Array.from({ length: expectedMaxDegree + 1 }, () =>
    new Array(expectedMaxDegree + 1).fill(0)
  );
  const h: number[][] = Array.from({ length: expectedMaxDegree + 1 }, () =>
    new Array(expectedMaxDegree + 1).fill(0)
  );
  const dg: number[][] = Array.from({ length: expectedMaxDegree + 1 }, () =>
    new Array(expectedMaxDegree + 1).fill(0)
  );
  const dh: number[][] = Array.from({ length: expectedMaxDegree + 1 }, () =>
    new Array(expectedMaxDegree + 1).fill(0)
  );

  for (let i = 1; i < lines.length; i++) {
    const tokens = lines[i].split(/\s+/);
    if (tokens.length !== 6) {
      throw new Error(
        `Invalid coefficient row at COF line ${i + 1}: expected 6 columns, got ${tokens.length} ("${lines[i]}").`
      );
    }

    const n = parseStrictInt(tokens[0], 'n', i);
    const m = parseStrictInt(tokens[1], 'm', i);

    if (n < 1 || n > expectedMaxDegree) {
      throw new Error(`Spherical harmonic degree n=${n} out of range 1..${expectedMaxDegree}.`);
    }
    if (m < 0 || m > n) {
      throw new Error(`Spherical harmonic order m=${m} out of range 0..${n} at degree n=${n}.`);
    }

    const pairKey = `${n}:${m}`;
    if (seenPairs.has(pairKey)) {
      throw new Error(`Duplicate WMM coefficient pair (n=${n}, m=${m}) at COF line ${i + 1}.`);
    }
    seenPairs.add(pairKey);

    const gnm = parseFiniteFloat(tokens[2], 'gnm', i);
    const hnm = parseFiniteFloat(tokens[3], 'hnm', i);
    const dgnm = parseFiniteFloat(tokens[4], 'dgnm', i);
    const dhnm = parseFiniteFloat(tokens[5], 'dhnm', i);

    if (m === 0 && (hnm !== 0 || dhnm !== 0)) {
      throw new Error(
        `Invalid zonal coefficient (n=${n}, m=0): expected hnm=0 and dhnm=0, got hnm=${hnm}, dhnm=${dhnm}.`
      );
    }

    rows.push({ n, m, gnm, hnm, dgnm, dhnm });
    g[n][m] = gnm;
    h[n][m] = hnm;
    dg[n][m] = dgnm;
    dh[n][m] = dhnm;
  }

  if (rows.length !== expectedRowCount) {
    throw new Error(
      `Expected ${expectedRowCount} WMM coefficient rows for maxN=${expectedMaxDegree}, got ${rows.length}.`
    );
  }

  for (let n = 1; n <= expectedMaxDegree; n++) {
    for (let m = 0; m <= n; m++) {
      if (!seenPairs.has(`${n}:${m}`)) {
        throw new Error(`Missing WMM coefficient pair (n=${n}, m=${m}).`);
      }
    }
  }

  return {
    epoch,
    modelName,
    releaseDate,
    maxDegree: expectedMaxDegree,
    rows,
    g,
    h,
    dg,
    dh,
  };
}

export const WMM2025_MODEL: ParsedWmmCofModel = parseWmmCof(WMM_2025_COF, WMM_MAX_DEGREE);

export interface WmmFieldResult {
  // Standard NOAA geomagnetic symbols
  D: number;
  I: number;
  H: number;
  F: number;
  X: number;
  Y: number;
  Z: number;
  // Descriptive field names
  declinationDeg: number;
  inclinationDeg: number;
  horizontalIntensityNt: number;
  totalIntensityNt: number;
  northNt: number;
  eastNt: number;
  verticalDownNt: number;
  // Secular variation (annual rate of change)
  annualChangeDegPerYear: number;
  dDdtDegPerYear: number;
  dIdtDegPerYear: number;
  dHdtNtPerYear: number;
  dFdtNtPerYear: number;
  dXdtNtPerYear: number;
  dYdtNtPerYear: number;
  dZdtNtPerYear: number;
  // Model metadata & validity state
  decimalYear: number;
  epoch: number;
  modelName: 'WMM2025';
  cofModelName: string;
  releaseDate: string;
  maxDegree: number;
  isOutOfValidityRange: boolean;
  validityWarning: string | null;
}

export interface WmmDeclinationResult {
  declinationDeg: number;
  annualChangeDegPerYear: number;
  decimalYear: number;
  modelName: 'WMM2025';
  inclinationDeg?: number;
  horizontalIntensityNt?: number;
  totalIntensityNt?: number;
  northNt?: number;
  eastNt?: number;
  verticalDownNt?: number;
  isOutOfValidityRange?: boolean;
  validityWarning?: string | null;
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
 * Converts a Date or `YYYY-MM-DD` / `YYYY` string into a precise decimal year,
 * accounting for 365 vs 366 days in leap years.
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
  return Number((year + Math.max(0, Math.min(1, fraction))).toFixed(6));
}

function checkWmmValidityRange(decimalYear: number): {
  isOutOfValidityRange: boolean;
  validityWarning: string | null;
} {
  if (decimalYear < WMM_VALIDITY_START_YEAR || decimalYear > WMM_VALIDITY_END_YEAR) {
    const validityWarning = `WMM-2025 decimalYear=${decimalYear.toFixed(4)} berada di luar rentang berlaku resmi ${WMM_VALIDITY_START_YEAR.toFixed(1)}–${WMM_VALIDITY_END_YEAR.toFixed(1)}; hasil ekstrapolasi mungkin kurang akurat.`;
    if (typeof console !== 'undefined' && typeof console.warn === 'function') {
      console.warn(`[WMM-2025] ${validityWarning}`);
    }
    return { isOutOfValidityRange: true, validityWarning };
  }
  return { isOutOfValidityRange: false, validityWarning: null };
}

/**
 * Evaluates full WMM-2025 geomagnetic field vector (D, I, H, F, X, Y, Z) and secular
 * variation (dD/dt, dI/dt, dH/dt, dF/dt, dX/dt, dY/dt, dZ/dt) up to degree/order N = 12.
 *
 * Sign convention:
 * - X: North (+), South (-)
 * - Y: East (+), West (-)
 * - Z: Down (+), Up (-)
 * - D: Declination East (+), West (-)
 * - I: Inclination Down (+), Up (-)
 */
export function computeWmm2025Field(
  latDeg: number,
  lonDeg: number,
  decimalYear: number = dateToDecimalYear(),
  altitudeKm: number = 0,
  model: ParsedWmmCofModel = WMM2025_MODEL
): WmmFieldResult {
  if (!Number.isFinite(latDeg) || !Number.isFinite(lonDeg)) {
    throw new Error(`Invalid coordinates for WMM-2025: lat=${latDeg}, lon=${lonDeg}`);
  }
  if (!Number.isFinite(decimalYear)) {
    throw new Error(`Invalid decimalYear for WMM-2025: ${decimalYear}`);
  }
  if (!Number.isFinite(altitudeKm)) {
    throw new Error(`Invalid altitudeKm for WMM-2025: ${altitudeKm}`);
  }

  const { isOutOfValidityRange, validityWarning } = checkWmmValidityRange(decimalYear);

  const clampedLat = Math.max(-89.999999, Math.min(89.999999, latDeg));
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
  const psi = Math.atan2(zp, xp) - phi; // phi_geocentric - phi_geodetic

  const dt = decimalYear - model.epoch;
  const maxN = model.maxDegree;

  // Schmidt quasi-normalized associated Legendre functions P[n][m] and dP/d(theta)
  const P: number[][] = Array.from({ length: maxN + 1 }, () =>
    new Array(maxN + 1).fill(0)
  );
  const dP: number[][] = Array.from({ length: maxN + 1 }, () =>
    new Array(maxN + 1).fill(0)
  );

  P[0][0] = 1.0;
  dP[0][0] = 0.0;

  for (let n = 1; n <= maxN; n++) {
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
            ? Math.sqrt(((n - 1 - m) * (n - 1 + m)) / ((n - m) * (n + m)))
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
  let dbxPrime = 0;
  let dbyPrime = 0;
  let dbzPrime = 0;

  const aOverR = WMM_RE_KM / r;
  let ratioPow = aOverR * aOverR; // (R0/r)^2

  for (let n = 1; n <= maxN; n++) {
    ratioPow *= aOverR; // (R0/r)^(n+2)
    for (let m = 0; m <= n; m++) {
      const dgnm = model.dg[n][m];
      const dhnm = model.dh[n][m];
      const gnm = model.g[n][m] + dt * dgnm;
      const hnm = model.h[n][m] + dt * dhnm;
      const cosM = Math.cos(m * lambda);
      const sinM = Math.sin(m * lambda);

      const gCosPlusHSin = gnm * cosM + hnm * sinM;
      const gSinMinusHCos = gnm * sinM - hnm * cosM;
      const dgCosPlusDHSin = dgnm * cosM + dhnm * sinM;
      const dgSinMinusDHCos = dgnm * sinM - dhnm * cosM;

      bxPrime += ratioPow * gCosPlusHSin * dP[n][m];
      dbxPrime += ratioPow * dgCosPlusDHSin * dP[n][m];

      if (cosPhiPrime > 1e-10) {
        byPrime += (ratioPow * m * gSinMinusHCos * P[n][m]) / cosPhiPrime;
        dbyPrime += (ratioPow * m * dgSinMinusDHCos * P[n][m]) / cosPhiPrime;
      }

      bzPrime -= (n + 1) * ratioPow * gCosPlusHSin * P[n][m];
      dbzPrime -= (n + 1) * ratioPow * dgCosPlusDHSin * P[n][m];
    }
  }

  // Exact rotation from geocentric (North=bx', East=by', Down=bz') to WGS84 geodetic (X, Y, Z)
  // with psi = phi_geocentric - phi_geodetic:
  // X = bx' cos(psi) - bz' sin(psi)
  // Z = bz' cos(psi) + bx' sin(psi)
  const cosPsi = Math.cos(psi);
  const sinPsi = Math.sin(psi);

  const X = bxPrime * cosPsi - bzPrime * sinPsi;
  const Y = byPrime;
  const Z = bzPrime * cosPsi + bxPrime * sinPsi;

  const dX = dbxPrime * cosPsi - dbzPrime * sinPsi;
  const dY = dbyPrime;
  const dZ = dbzPrime * cosPsi + dbxPrime * sinPsi;

  const H = Math.hypot(X, Y);
  const F = Math.hypot(H, Z);
  const I = (Math.atan2(Z, H) * 180) / Math.PI;
  const D = (Math.atan2(Y, X) * 180) / Math.PI;

  const dH = H > 1e-10 ? (X * dX + Y * dY) / H : 0;
  const dF = F > 1e-10 ? (X * dX + Y * dY + Z * dZ) / F : 0;
  const dI = F > 1e-10 ? ((H * dZ - Z * dH) / (F * F)) * (180 / Math.PI) : 0;
  const dD = H > 1e-10 ? ((X * dY - Y * dX) / (H * H)) * (180 / Math.PI) : 0;

  return {
    D,
    I,
    H,
    F,
    X,
    Y,
    Z,
    declinationDeg: D,
    inclinationDeg: I,
    horizontalIntensityNt: H,
    totalIntensityNt: F,
    northNt: X,
    eastNt: Y,
    verticalDownNt: Z,
    annualChangeDegPerYear: Number(dD.toFixed(6)),
    dDdtDegPerYear: dD,
    dIdtDegPerYear: dI,
    dHdtNtPerYear: dH,
    dFdtNtPerYear: dF,
    dXdtNtPerYear: dX,
    dYdtNtPerYear: dY,
    dZdtNtPerYear: dZ,
    decimalYear,
    epoch: model.epoch,
    modelName: 'WMM2025',
    cofModelName: model.modelName,
    releaseDate: model.releaseDate,
    maxDegree: maxN,
    isOutOfValidityRange,
    validityWarning,
  };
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
  const field = computeWmm2025Field(lat, lon, decimalYear, altitudeKm);

  return {
    declinationDeg: Number(field.D.toFixed(6)),
    annualChangeDegPerYear: Number(field.dDdtDegPerYear.toFixed(4)),
    decimalYear: field.decimalYear,
    modelName: 'WMM2025',
    inclinationDeg: Number(field.I.toFixed(6)),
    horizontalIntensityNt: Number(field.H.toFixed(3)),
    totalIntensityNt: Number(field.F.toFixed(3)),
    northNt: Number(field.X.toFixed(3)),
    eastNt: Number(field.Y.toFixed(3)),
    verticalDownNt: Number(field.Z.toFixed(3)),
    isOutOfValidityRange: field.isOutOfValidityRange,
    validityWarning: field.validityWarning,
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

/**
 * Computes WMM-2025 magnetic declination at `(lat, lon, dateInput, altitudeKm)` and feeds
 * it directly into `calculateGridConvergence` so Print Studio & PDF exports always use
 * location- and epoch-accurate declination instead of a static regional fallback.
 */
export function calculateWmmGridConvergence(params: {
  lat: number;
  lon: number;
  overrideUtmZone?: number;
  dateInput?: Date | string | null;
  altitudeKm?: number;
  fallbackDeclinationDeg?: number;
}): {
  wmmField: WmmFieldResult | null;
  gridConvergence: GridConvergenceInfo;
} {
  const {
    lat,
    lon,
    overrideUtmZone,
    dateInput,
    altitudeKm = 0,
    fallbackDeclinationDeg = 0.7833,
  } = params;

  let wmmField: WmmFieldResult | null = null;
  let declinationDeg = fallbackDeclinationDeg;

  if (Number.isFinite(lat) && Number.isFinite(lon)) {
    try {
      const decimalYear = dateToDecimalYear(dateInput ?? new Date());
      wmmField = computeWmm2025Field(lat, lon, decimalYear, altitudeKm);
      if (Number.isFinite(wmmField.D)) {
        declinationDeg = wmmField.D;
      }
    } catch {
      wmmField = null;
    }
  }

  return {
    wmmField,
    gridConvergence: calculateGridConvergence(lat, lon, overrideUtmZone, declinationDeg),
  };
}
