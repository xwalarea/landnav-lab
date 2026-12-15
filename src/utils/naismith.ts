export type NaismithPaceProfile = 'fast' | 'standard' | 'heavy';

export interface NaismithPaceProfileOption {
  id: NaismithPaceProfile;
  shortLabel: string;
  fullLabel: string;
  speedKmH: number;
}

export const NAISMITH_PROFILE_STORAGE_KEY = 'landnav_naismith_pace_profile';

export const NAISMITH_PACE_PROFILE_OPTIONS: readonly NaismithPaceProfileOption[] = [
  {
    id: 'fast',
    shortLabel: 'Cepat 5k',
    fullLabel: 'Ultralight / Klasik (5.0 km/j)',
    speedKmH: 5.0,
  },
  {
    id: 'standard',
    shortLabel: 'Standar 4k',
    fullLabel: 'Standar / Tropis (4.0 km/j)',
    speedKmH: 4.0,
  },
  {
    id: 'heavy',
    shortLabel: 'Berat 3k',
    fullLabel: 'Beban Berat / Hutan (3.0 km/j)',
    speedKmH: 3.0,
  },
] as const;

export const NAISMITH_PACE_SPEEDS_KMH: Record<NaismithPaceProfile, number> = {
  fast: 5.0,
  standard: 4.0,
  heavy: 3.0,
};

export interface NaismithTimeEstimation {
  /** Indonesian formatted travel time string (e.g. "2 j 35 mnt", "2 j 0 mnt", or "45 mnt") */
  formatted: string;
  /** Alias for `formatted` */
  formattedText: string;
  /** Total rounded travel time in minutes */
  totalMinutes: number;
  /** Rounded horizontal distance travel time in minutes */
  horizontalMinutes: number;
  /** Rounded vertical ascent penalty time in minutes (+1 min per 10 m gain) */
  ascentMinutes: number;
  /** Whole hours component of totalMinutes */
  hours: number;
  /** Remaining minutes component (0..59) */
  minutes: number;
  /** Selected pace profile */
  profile: NaismithPaceProfile;
  /** Horizontal speed in km/h for the selected profile */
  speedKmH: number;
  /** Sanitized non-negative distance in km */
  distanceKm: number;
  /** Sanitized non-negative ascent in meters */
  ascentMeters: number;
  /** Subtitle breakdown in Indonesian */
  breakdownSubtitle: string;
  toString(): string;
}

export function isValidNaismithPaceProfile(value: unknown): value is NaismithPaceProfile {
  return value === 'fast' || value === 'standard' || value === 'heavy';
}

export function formatNaismithDurationIndonesian(totalMinutesInput: number): string {
  const safeTotal =
    typeof totalMinutesInput === 'number' && Number.isFinite(totalMinutesInput)
      ? Math.max(0, Math.round(totalMinutesInput))
      : 0;

  if (safeTotal >= 60) {
    const hours = Math.floor(safeTotal / 60);
    const mins = safeTotal % 60;
    return `${hours} j ${mins} mnt`;
  }
  return `${safeTotal} mnt`;
}

/**
 * Pure, zero-dependency Naismith's Rule travel time calculator:
 * - Pace speeds (V):
 *   * 'fast' (Ultralight / Klasik): 5.0 km/h
 *   * 'standard' (Standar / Tropis): 4.0 km/h
 *   * 'heavy' (Beban Berat / Hutan): 3.0 km/h
 * - Formula:
 *   * horizontalHours = Math.max(0, distanceKm) / speedKmH
 *   * ascentHours = Math.max(0, ascentMeters) / 600 (+1 min per 10 m elevation gain)
 *   * totalMinutes = Math.round((horizontalHours + ascentHours) * 60)
 */
export function calculateNaismithTime(
  distanceKm: number,
  ascentMeters: number,
  profile: NaismithPaceProfile = 'standard'
): NaismithTimeEstimation {
  const resolvedProfile: NaismithPaceProfile = isValidNaismithPaceProfile(profile)
    ? profile
    : 'standard';
  const speedKmH = NAISMITH_PACE_SPEEDS_KMH[resolvedProfile];

  const safeDistanceKm =
    typeof distanceKm === 'number' && Number.isFinite(distanceKm)
      ? Math.max(0, distanceKm)
      : 0;
  const safeAscentMeters =
    typeof ascentMeters === 'number' && Number.isFinite(ascentMeters)
      ? Math.max(0, ascentMeters)
      : 0;

  const horizontalHours = Math.max(0, safeDistanceKm) / speedKmH;
  const ascentHours = Math.max(0, safeAscentMeters) / 600;
  const totalMinutes = Math.round((horizontalHours + ascentHours) * 60);
  const horizontalMinutes = Math.round(horizontalHours * 60);
  const ascentMinutes = Math.round(ascentHours * 60);

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const formatted = formatNaismithDurationIndonesian(totalMinutes);
  const breakdownSubtitle = `Jarak ${horizontalMinutes}m + Tanjakan ${ascentMinutes}m • Naismith Rule`;

  return {
    formatted,
    formattedText: formatted,
    totalMinutes,
    horizontalMinutes,
    ascentMinutes,
    hours,
    minutes,
    profile: resolvedProfile,
    speedKmH,
    distanceKm: safeDistanceKm,
    ascentMeters: safeAscentMeters,
    breakdownSubtitle,
    toString() {
      return formatted;
    },
  };
}

export function getStoredNaismithProfile(): NaismithPaceProfile {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(NAISMITH_PROFILE_STORAGE_KEY);
      if (isValidNaismithPaceProfile(raw)) {
        return raw;
      }
    }
  } catch {
    // Ignore storage read errors in restricted environments
  }
  return 'standard';
}

export function setStoredNaismithProfile(profile: NaismithPaceProfile): void {
  const validProfile: NaismithPaceProfile = isValidNaismithPaceProfile(profile)
    ? profile
    : 'standard';
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(NAISMITH_PROFILE_STORAGE_KEY, validProfile);
    }
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(
        new CustomEvent('landnav:naismith-profile-changed', {
          detail: { profile: validProfile },
        })
      );
    }
  } catch {
    // Ignore storage write errors
  }
}
