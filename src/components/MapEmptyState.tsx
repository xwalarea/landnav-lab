import React from 'react';
import { Globe, Mountain, Route, ArrowRight } from 'lucide-react';
import { useSettings } from '../services/settingsService';

interface MapEmptyStateProps {
  onOpenMapCanvas?: () => void;
  onOpenImportModal?: () => void;
  onActivateOnlineMap?: () => void;
  onSelectOnlineMap?: (provider: 'opentopomap' | 'esri_world_imagery' | 'terrain_hillshade' | 'rbi_big') => void;
  onOpenMapManager?: () => void;
}

export interface LandingSocialLink {
  id: 'facebook' | 'instagram' | 'youtube' | 'saweria';
  name: string;
  imageSrc: string;
  url: string;
  alt: string;
  title?: string;
  ariaLabel?: string;
}

export interface LandingFeatureHighlight {
  id: 'offline_grids' | 'elevation_slope' | 'smart_routing';
  title: string;
  subtext?: string;
}

export const LANDING_HERO_TITLE = 'LANDNAV LAB';
export const LANDING_HERO_TAGLINE =
  'Field GPS, Slope-based Routing & Topographic Map Studio';

export interface LandingSlopeLegendItem {
  id: 'safe' | 'medium' | 'danger';
  colorHex: string;
  barClassName: string;
  label: string;
}

/**
 * Matches exact slope-coloring thresholds from src/utils/navigateToEngine.ts:
 * - Safe Green (#22c55e): < 20° (<= 20°)
 * - Medium Yellow (#eab308): 20°–35° (> 20° and <= 35°)
 * - Danger Red (#ef4444): > 35°
 */
export const LANDING_SLOPE_LEGEND_ITEMS: readonly LandingSlopeLegendItem[] = [
  {
    id: 'safe',
    colorHex: '#22c55e',
    barClassName: 'bg-[#22c55e]',
    label: 'Landai (<20°)',
  },
  {
    id: 'medium',
    colorHex: '#eab308',
    barClassName: 'bg-[#eab308]',
    label: 'Sedang (20°–35°)',
  },
  {
    id: 'danger',
    colorHex: '#ef4444',
    barClassName: 'bg-[#ef4444]',
    label: 'Terjal (>35°)',
  },
];

export const LANDING_FEATURE_HIGHLIGHTS: readonly LandingFeatureHighlight[] = [
  {
    id: 'offline_grids',
    title: 'Offline Maps & Global Grids',
    subtext: 'UTM, MGRS, DD, DDM, DMS',
  },
  {
    id: 'elevation_slope',
    title: '3D Elevation & Slope Hazard',
  },
  {
    id: 'smart_routing',
    title: 'Smart Routing & Geospatial Data',
    subtext: 'GPX, KML, KMZ, GeoJSON',
  },
];

export const LANDING_BACKGROUND_IMAGE = '/Gumandar.jpg';

export const LANDING_SOCIAL_LINKS: readonly LandingSocialLink[] = [
  {
    id: 'facebook',
    name: 'Facebook',
    imageSrc: '/Facebook_2.jpg',
    url: 'https://web.facebook.com/ihwalpraja',
    alt: 'Facebook',
    title: 'Facebook',
  },
  {
    id: 'instagram',
    name: 'Instagram',
    imageSrc: '/Instagram_2.jpg',
    url: 'https://www.instagram.com/ihwalpraja/',
    alt: 'Instagram',
    title: 'Instagram',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    imageSrc: '/Youtube_2.jpg',
    url: 'https://www.youtube.com/@IhwalPraja',
    alt: 'YouTube',
    title: 'YouTube',
  },
  {
    id: 'saweria',
    name: 'Saweria',
    imageSrc: '/saweria.png',
    url: 'https://saweria.co/ihwalpraja',
    alt: 'Donate via Saweria',
    title: 'Click to Donate (Saweria)',
    ariaLabel: 'Click to Donate via Saweria',
  },
];

export interface LandingPageLayoutSpec {
  containerClassName: string;
  innerWrapperClassName: string;
  hasVerticalScrolling: boolean;
  hasSafeBottomPadding: boolean;
  minBottomPaddingPx: number;
  isFullScreenFixedOverlay: boolean;
}

export interface SplashLogoLayoutSpec {
  containerClassName: string;
  imageClassName: string;
  hasObjectContain: boolean;
  hasAdequatePadding: boolean;
  hasProportionalSize: boolean;
  isWhiteRoundedContainer: boolean;
}

export function computeSplashLogoLayoutSpec(): SplashLogoLayoutSpec {
  const containerClassName =
    'w-24 h-24 sm:w-28 sm:h-28 p-3 sm:p-3.5 rounded-2xl bg-white/95 shadow-2xl shadow-black/50 ring-1 ring-white/25 flex items-center justify-center border border-slate-200/60';
  const imageClassName = 'w-full h-full object-contain';

  return {
    containerClassName,
    imageClassName,
    hasObjectContain: imageClassName.includes('object-contain') && !imageClassName.includes('object-cover'),
    hasAdequatePadding:
      containerClassName.includes('p-3') ||
      containerClassName.includes('p-3.5') ||
      containerClassName.includes('p-4') ||
      containerClassName.includes('p-5') ||
      containerClassName.includes('p-6'),
    hasProportionalSize:
      (containerClassName.includes('w-24') && containerClassName.includes('h-24')) ||
      (containerClassName.includes('w-28') && containerClassName.includes('h-28')) ||
      (containerClassName.includes('w-32') && containerClassName.includes('h-32')) ||
      (containerClassName.includes('w-48') && containerClassName.includes('h-48')) ||
      (containerClassName.includes('w-44') && containerClassName.includes('h-44')) ||
      containerClassName.includes('h-auto'),
    isWhiteRoundedContainer:
      containerClassName.includes('bg-white') &&
      (containerClassName.includes('rounded-2xl') || containerClassName.includes('rounded-3xl')),
  };
}

export function computeLandingPageLayoutSpec(): LandingPageLayoutSpec {
  const containerClassName =
    "fixed inset-0 z-[9999] w-screen h-screen bg-slate-950 bg-[url('/Gumandar.jpg')] bg-cover bg-center text-slate-100 overflow-y-auto overflow-x-hidden select-none touch-auto";
  const innerWrapperClassName =
    'relative z-10 w-full min-h-full flex flex-col justify-between items-center px-5 sm:px-6 pt-5 sm:pt-10 pb-24 sm:pb-28';

  return {
    containerClassName,
    innerWrapperClassName,
    hasVerticalScrolling: containerClassName.includes('overflow-y-auto'),
    hasSafeBottomPadding:
      innerWrapperClassName.includes('pb-24') ||
      innerWrapperClassName.includes('pb-32') ||
      innerWrapperClassName.includes('pb-28'),
    minBottomPaddingPx: 96,
    isFullScreenFixedOverlay:
      containerClassName.includes('fixed') &&
      containerClassName.includes('inset-0') &&
      containerClassName.includes('z-[9999]') &&
      containerClassName.includes('w-screen') &&
      containerClassName.includes('h-screen'),
  };
}

export const MapEmptyState: React.FC<MapEmptyStateProps> = ({
  onOpenMapCanvas,
  onActivateOnlineMap,
  onSelectOnlineMap,
  onOpenMapManager,
}) => {
  const { t } = useSettings();
  const layoutSpec = computeLandingPageLayoutSpec();
  const logoSpec = computeSplashLogoLayoutSpec();

  const handlePrimaryAction = () => {
    if (onOpenMapCanvas) {
      onOpenMapCanvas();
      return;
    }
    if (onActivateOnlineMap) {
      onActivateOnlineMap();
      return;
    }
    if (onSelectOnlineMap) {
      onSelectOnlineMap('opentopomap');
      return;
    }
    if (onOpenMapManager) {
      onOpenMapManager();
    }
  };

  const renderFeatureIcon = (id: LandingFeatureHighlight['id']) => {
    switch (id) {
      case 'offline_grids':
        return <Globe className="w-4 h-4 text-amber-400 shrink-0" />;
      case 'elevation_slope':
        return <Mountain className="w-4 h-4 text-amber-400 shrink-0" />;
      case 'smart_routing':
        return <Route className="w-4 h-4 text-amber-400 shrink-0" />;
    }
  };

  return (
    <div
      data-testid="map-empty-state"
      className={layoutSpec.containerClassName}
    >
      {/* Dark semi-transparent overlay over Gumandar.jpg background so white text and buttons remain highly legible */}
      <div
        aria-hidden="true"
        data-testid="landing-bg-overlay"
        className="pointer-events-none absolute inset-0 bg-slate-950/90"
      />

      {/* Subtle SVG Topographic Contour Line Watermark (7% Opacity) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 800"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-[0.07] text-slate-300"
      >
        <g stroke="currentColor" strokeWidth="1.25">
          {/* Corner & Background Topographic Contour Rings */}
          <path d="M-120 680 C 80 540, 290 610, 480 460 C 670 310, 820 140, 1320 90" />
          <path d="M-100 740 C 120 590, 340 660, 540 500 C 740 340, 880 190, 1340 150" />
          <path d="M-80 800 C 160 640, 390 710, 600 540 C 810 370, 940 240, 1360 210" />
          <path d="M-140 610 C 40 480, 240 550, 420 410 C 600 270, 760 90, 1280 30" />
          <path d="M-160 540 C 10 420, 190 490, 360 360 C 530 230, 700 40, 1240 -30" />

          {/* Secondary Elevation Peak Contours (Bottom-Right Corner) */}
          <path d="M 680 860 C 730 690, 890 610, 1060 620 C 1180 625, 1250 690, 1290 820" />
          <path d="M 740 860 C 785 725, 915 660, 1055 668 C 1150 672, 1210 725, 1240 830" />
          <path d="M 800 860 C 840 760, 940 710, 1050 715 C 1120 718, 1170 760, 1190 840" />
          <path d="M 860 855 C 890 790, 965 755, 1045 758 C 1095 760, 1130 790, 1145 845" />

          {/* Subtle Ridge Contours (Top-Left Corner) */}
          <path d="M -80 260 C 40 240, 160 170, 230 60 C 260 10, 275 -30, 280 -60" />
          <path d="M -80 330 C 70 305, 210 215, 295 85 C 335 25, 355 -25, 365 -60" />
          <path d="M -80 400 C 100 370, 260 265, 360 115 C 410 40, 435 -20, 450 -60" />
        </g>
      </svg>

      {/* Inner Content Wrapper with Safe Bottom Padding */}
      <div
        data-testid="empty-state-content-wrapper"
        className={layoutSpec.innerWrapperClassName}
      >
        {/* Top Spacer for Vertical Balance */}
        <div className="hidden sm:block h-2" aria-hidden="true" />

        {/* 1. HERO SECTION & 2. CALL TO ACTION (CTA) */}
        <main className="relative z-10 my-auto max-w-2xl w-full flex flex-col items-center text-center space-y-5 sm:space-y-6">
          {/* Local Asset Logo in Refined White Rounded Card */}
          <div
            data-testid="splash-logo-container"
            className={logoSpec.containerClassName}
          >
            <img
              data-testid="empty-state-logo"
              src="/landnav.png"
              alt="LANDNAV LAB Logo"
              referrerPolicy="no-referrer"
              className={logoSpec.imageClassName}
            />
          </div>

          {/* Hero Title & Updated Tagline */}
          <div className="space-y-2.5 sm:space-y-3">
            <h1
              data-testid="empty-state-headline"
              aria-label={LANDING_HERO_TITLE}
              className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white leading-tight [text-shadow:0_2px_10px_rgba(0,0,0,0.85)]"
            >
              <span data-testid="hero-title-landnav" className="text-white">
                LANDNAV
              </span>{' '}
              <span
                data-testid="hero-title-lab"
                className="text-red-500 [text-shadow:0_2px_10px_rgba(0,0,0,0.9)]"
              >
                LAB
              </span>
            </h1>
            <div
              aria-hidden="true"
              data-testid="landing-red-white-divider"
              className="w-16 h-1 rounded-full mx-auto my-2 flex overflow-hidden shadow-sm shadow-black/60"
            >
              <span className="w-1/2 h-full bg-[#EF4444]" />
              <span className="w-1/2 h-full bg-white" />
            </div>
            <p
              data-testid="empty-state-tagline"
              className="text-sm sm:text-base md:text-lg font-medium tracking-tight text-slate-200 max-w-xl mx-auto"
            >
              {LANDING_HERO_TAGLINE}
            </p>
          </div>

          {/* Bilingual Primary CTA Button ("Open Map →" / "Buka Peta →") */}
          <div className="pt-1 sm:pt-2">
            <button
              type="button"
              data-testid="open-map-canvas-btn"
              onClick={handlePrimaryAction}
              className="group inline-flex items-center justify-center gap-3 px-8 py-3.5 sm:py-4 rounded-xl bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-bold text-base sm:text-lg tracking-tight shadow-xl shadow-amber-500/20 ring-1 ring-amber-300/40 transition-all duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
            >
              <span>{t('Open Map')}</span>
              <ArrowRight className="w-5 h-5 transition-transform duration-150 group-hover:translate-x-0.5" />
            </button>
          </div>
        </main>

        {/* 3. FEATURE HIGHLIGHTS, SOCIAL MEDIA LINKS & CREATOR CREDIT (Bottom Center) */}
        <footer
          data-testid="empty-state-features"
          className="relative z-10 w-full max-w-5xl mt-auto pt-5 border-t border-slate-800/80 flex flex-col items-center"
        >
          <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3.5 items-stretch place-items-center">
            {LANDING_FEATURE_HIGHLIGHTS.map((feature) => {
              const isSlopeCard = feature.id === 'elevation_slope';
              const cardTitleAttr = feature.subtext
                ? `${feature.title} (${feature.subtext})`
                : isSlopeCard
                ? `${feature.title} (${LANDING_SLOPE_LEGEND_ITEMS.map((item) => item.label).join(' · ')})`
                : feature.title;
              return (
                <div
                  key={feature.id}
                  data-testid={`landing-feature-${feature.id}`}
                  title={cardTitleAttr}
                  className="flex flex-col items-center justify-center text-center gap-0.5 px-3 py-2 rounded-xl bg-slate-900/50 border border-slate-800/75 w-full h-full max-w-sm sm:max-w-none min-h-[52px]"
                >
                  <div className="flex items-center justify-center gap-2 text-slate-200">
                    {renderFeatureIcon(feature.id)}
                    <span className="text-xs sm:text-[13px] font-semibold tracking-tight text-slate-100 whitespace-nowrap">
                      {feature.title}
                    </span>
                  </div>
                  {feature.subtext && (
                    <span className="text-[10.5px] font-mono text-slate-400 tracking-tight">
                      {feature.subtext}
                    </span>
                  )}
                  {isSlopeCard && (
                    <div
                      data-testid="landing-slope-legend"
                      className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[9.5px] xl:text-[10px] font-mono text-slate-400 tracking-tight"
                    >
                      {LANDING_SLOPE_LEGEND_ITEMS.map((item) => (
                        <span key={item.id} className="inline-flex items-center gap-1 whitespace-nowrap">
                          <span
                            aria-hidden="true"
                            className={`inline-block w-3 h-1 rounded-full shrink-0 ${item.barClassName}`}
                          />
                          <span>{item.label}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Social Media & Support Links Row */}
          <div
            data-testid="empty-state-social-links"
            className="flex justify-center items-center gap-4 mt-4 sm:mt-5"
          >
            {LANDING_SOCIAL_LINKS.map((social) => {
              const isSaweria = social.id === 'saweria';
              return (
                <a
                  key={social.id}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={social.title}
                  aria-label={social.ariaLabel || social.alt}
                  data-testid={`social-link-${social.id}`}
                  className={
                    isSaweria
                      ? 'w-11 h-11 rounded-full bg-white p-1.5 shadow-md hover:scale-105 transition-transform flex items-center justify-center overflow-hidden'
                      : 'w-11 h-11 rounded-full shadow-md ring-1 ring-white/15 hover:scale-105 transition-transform flex items-center justify-center overflow-hidden'
                  }
                >
                  {social.imageSrc?.trim() ? (
                    <img
                      src={social.imageSrc.trim()}
                      alt={social.alt}
                      title={social.title}
                      referrerPolicy="no-referrer"
                      className={
                        isSaweria
                          ? 'w-full h-full object-contain'
                          : 'w-full h-full rounded-full object-cover'
                      }
                    />
                  ) : null}
                </a>
              );
            })}
          </div>

          <p
            data-testid="empty-state-attribution"
            className="mt-3 sm:mt-4 text-xs tracking-widest text-slate-300 text-center"
          >
            Created by IHWAL PRAJA &copy; 2026
          </p>
        </footer>
      </div>
    </div>
  );
};


