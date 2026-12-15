import React, { useState, useEffect } from 'react';
import {
  Navigation2,
  Crosshair,
  Compass,
  Copy,
  Check,
  X,
  ArrowRightLeft,
  MapPin,
  Maximize2,
  Info,
} from 'lucide-react';
import { GeodeticDatum, MapWaypoint } from '../types/map';
import {
  utmToLatLon,
  latLonToUtm,
  formatDMS,
  decimalToDmsComponents,
  dmsComponentsToDecimal,
  parseDmsString,
  getDatumInfo,
  computeRomerReading,
  calculateGridConvergence,
} from '../utils/geo';

interface CoordinateInspectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialUtm?: [number, number] | null;
  currentDatum: GeodeticDatum;
  onJumpToCoordinates?: (easting: number, northing: number) => void;
  onSummonProtractorAtCoordinates?: (easting: number, northing: number) => void;
  waypoints?: MapWaypoint[];
}

export const CoordinateInspectorModal: React.FC<CoordinateInspectorModalProps> = ({
  isOpen,
  onClose,
  initialUtm,
  currentDatum,
  onJumpToCoordinates,
  onSummonProtractorAtCoordinates,
  waypoints = [],
}) => {
  const [datum, setDatum] = useState<GeodeticDatum>(currentDatum);
  const [easting, setEasting] = useState<number>(initialUtm ? initialUtm[0] : 673450);
  const [northing, setNorthing] = useState<number>(initialUtm ? initialUtm[1] : 9148620);
  const [utmZone, setUtmZone] = useState<number>(49);
  const [isSouthern, setIsSouthern] = useState<boolean>(true);

  // DMS Form fields
  const [latDeg, setLatDeg] = useState<number>(7);
  const [latMin, setLatMin] = useState<number>(39);
  const [latSec, setLatSec] = useState<number>(20.8);
  const [latDir, setLatDir] = useState<'N' | 'S'>('S');

  const [lonDeg, setLonDeg] = useState<number>(112);
  const [lonMin, setLonMin] = useState<number>(34);
  const [lonSec, setLonSec] = useState<number>(15.1);
  const [lonDir, setLonDir] = useState<'E' | 'W'>('E');

  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    setDatum(currentDatum);
  }, [currentDatum]);

  useEffect(() => {
    if (initialUtm) {
      setEasting(initialUtm[0]);
      setNorthing(initialUtm[1]);
      const latLon = utmToLatLon(initialUtm[0], initialUtm[1], utmZone, isSouthern);
      const latComp = decimalToDmsComponents(latLon.lat, true);
      const lonComp = decimalToDmsComponents(latLon.lon, false);
      setLatDeg(latComp.deg);
      setLatMin(latComp.min);
      setLatSec(latComp.sec);
      setLatDir(latComp.dir as 'N' | 'S');
      setLonDeg(lonComp.deg);
      setLonMin(lonComp.min);
      setLonSec(lonComp.sec);
      setLonDir(lonComp.dir as 'E' | 'W');
    }
  }, [initialUtm, utmZone, isSouthern]);

  // Sync from UTM to Lat/Lon
  const handleUtmChange = (newE: number, newN: number) => {
    setEasting(newE);
    setNorthing(newN);
    const latLon = utmToLatLon(newE, newN, utmZone, isSouthern);
    const latComp = decimalToDmsComponents(latLon.lat, true);
    const lonComp = decimalToDmsComponents(latLon.lon, false);
    setLatDeg(latComp.deg);
    setLatMin(latComp.min);
    setLatSec(latComp.sec);
    setLatDir(latComp.dir as 'N' | 'S');
    setLonDeg(lonComp.deg);
    setLonMin(lonComp.min);
    setLonSec(lonComp.sec);
    setLonDir(lonComp.dir as 'E' | 'W');
  };

  // Sync from DMS to UTM
  const handleDmsChange = (
    ld: number,
    lm: number,
    ls: number,
    ldir: 'N' | 'S',
    bd: number,
    bm: number,
    bs: number,
    bdir: 'E' | 'W'
  ) => {
    setLatDeg(ld);
    setLatMin(lm);
    setLatSec(ls);
    setLatDir(ldir);
    setLonDeg(bd);
    setLonMin(bm);
    setLonSec(bs);
    setLonDir(bdir);

    const lat = dmsComponentsToDecimal(ld, lm, ls, ldir);
    const lon = dmsComponentsToDecimal(bd, bm, bs, bdir);
    const [e, n] = latLonToUtm(lat, lon, utmZone, isSouthern);
    setEasting(Math.round(e));
    setNorthing(Math.round(n));
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  if (!isOpen) return null;

  const latDec = dmsComponentsToDecimal(latDeg, latMin, latSec, latDir);
  const lonDec = dmsComponentsToDecimal(lonDeg, lonMin, lonSec, lonDir);
  const dmsStringLat = formatDMS(latDec, true);
  const dmsStringLon = formatDMS(lonDec, false);
  const fullDms = `${dmsStringLat} ${dmsStringLon}`;
  const fullUtm = `UTM ${utmZone}${isSouthern ? 'S' : 'N'} ${Math.round(easting)}mE ${Math.round(northing)}mN`;
  const romer = computeRomerReading(easting, northing);
  const datumInfo = getDatumInfo(datum);
  const convergenceInfo = calculateGridConvergence(latDec, lonDec, utmZone, 0.7833);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Inspektur & Konverter Koordinat"
      className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/60 p-3 text-slate-100 animate-in fade-in duration-150 select-none"
    >
      <div className="w-full max-w-xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-cyan-500/20 border border-cyan-500/40 text-cyan-400">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-sm sm:text-base text-slate-100">
                Inspektur & Konverter Koordinat
              </h2>
              <p className="text-xs text-slate-400">
                Konversi presisi dua arah antara Geografis DMS, Decimal Degrees, UTM & Konvergensi Grid.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Datum Selector Tab */}
        <div className="p-3 bg-slate-950/70 border-b border-slate-800 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-400 font-semibold">Pilihan Datum:</span>
            <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
              <button
                onClick={() => setDatum('WGS84')}
                className={`px-2.5 py-1 rounded text-xs font-bold transition-all ${
                  datum === 'WGS84'
                    ? 'bg-emerald-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                WGS 84
              </button>
              <button
                onClick={() => setDatum('DGN95')}
                className={`px-2.5 py-1 rounded text-xs font-bold transition-all ${
                  datum === 'DGN95'
                    ? 'bg-emerald-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                DGN 95
              </button>
            </div>
          </div>

          <span className="text-[11px] font-mono text-emerald-400">
            {datumInfo.epsgUtm49S.split(' ')[0]}
          </span>
        </div>

        {/* Content Body */}
        <div className="p-4 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
          {/* 1. Geografis Degree Minutes Seconds (DMS) */}
          <div className="p-3.5 bg-slate-950/80 border border-slate-800 rounded-xl space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-amber-300 flex items-center gap-1.5">
                <Navigation2 className="w-4 h-4 text-amber-400" />
                1. Koordinat Geografis (Degree Minutes Seconds / DMS)
              </span>
              <button
                onClick={() => copyToClipboard(fullDms, 'dms')}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] flex items-center gap-1"
              >
                {copiedKey === 'dms' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>Salin DMS</span>
              </button>
            </div>

            <div className="space-y-2">
              {/* Latitude DMS */}
              <div>
                <label className="text-slate-400 text-[11px] block mb-1">
                  Lintang / Latitude (DMS):
                </label>
                <div className="flex items-center gap-1.5 font-mono">
                  <input
                    type="number"
                    value={latDeg}
                    onChange={(e) =>
                      handleDmsChange(
                        parseInt(e.target.value) || 0,
                        latMin,
                        latSec,
                        latDir,
                        lonDeg,
                        lonMin,
                        lonSec,
                        lonDir
                      )
                    }
                    className="w-14 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-center font-bold"
                  />
                  <span>°</span>
                  <input
                    type="number"
                    value={latMin}
                    onChange={(e) =>
                      handleDmsChange(
                        latDeg,
                        parseInt(e.target.value) || 0,
                        latSec,
                        latDir,
                        lonDeg,
                        lonMin,
                        lonSec,
                        lonDir
                      )
                    }
                    className="w-14 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-center font-bold"
                  />
                  <span>'</span>
                  <input
                    type="number"
                    step="0.01"
                    value={latSec}
                    onChange={(e) =>
                      handleDmsChange(
                        latDeg,
                        latMin,
                        parseFloat(e.target.value) || 0,
                        latDir,
                        lonDeg,
                        lonMin,
                        lonSec,
                        lonDir
                      )
                    }
                    className="w-20 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-center font-bold"
                  />
                  <span>"</span>
                  <select
                    value={latDir}
                    onChange={(e) =>
                      handleDmsChange(
                        latDeg,
                        latMin,
                        latSec,
                        e.target.value as 'N' | 'S',
                        lonDeg,
                        lonMin,
                        lonSec,
                        lonDir
                      )
                    }
                    className="bg-slate-900 border border-slate-700 rounded px-2 py-1 font-bold text-amber-300"
                  >
                    <option value="S">S (LS)</option>
                    <option value="N">N (LU)</option>
                  </select>
                  <span className="text-[11px] text-slate-400 ml-auto font-mono">
                    = {latDec.toFixed(6)}°
                  </span>
                </div>
              </div>

              {/* Longitude DMS */}
              <div>
                <label className="text-slate-400 text-[11px] block mb-1">
                  Bujur / Longitude (DMS):
                </label>
                <div className="flex items-center gap-1.5 font-mono">
                  <input
                    type="number"
                    value={lonDeg}
                    onChange={(e) =>
                      handleDmsChange(
                        latDeg,
                        latMin,
                        latSec,
                        latDir,
                        parseInt(e.target.value) || 0,
                        lonMin,
                        lonSec,
                        lonDir
                      )
                    }
                    className="w-14 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-center font-bold"
                  />
                  <span>°</span>
                  <input
                    type="number"
                    value={lonMin}
                    onChange={(e) =>
                      handleDmsChange(
                        latDeg,
                        latMin,
                        latSec,
                        latDir,
                        lonDeg,
                        parseInt(e.target.value) || 0,
                        lonSec,
                        lonDir
                      )
                    }
                    className="w-14 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-center font-bold"
                  />
                  <span>'</span>
                  <input
                    type="number"
                    step="0.01"
                    value={lonSec}
                    onChange={(e) =>
                      handleDmsChange(
                        latDeg,
                        latMin,
                        latSec,
                        latDir,
                        lonDeg,
                        lonMin,
                        parseFloat(e.target.value) || 0,
                        lonDir
                      )
                    }
                    className="w-20 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-center font-bold"
                  />
                  <span>"</span>
                  <select
                    value={lonDir}
                    onChange={(e) =>
                      handleDmsChange(
                        latDeg,
                        latMin,
                        latSec,
                        latDir,
                        lonDeg,
                        lonMin,
                        lonSec,
                        e.target.value as 'E' | 'W'
                      )
                    }
                    className="bg-slate-900 border border-slate-700 rounded px-2 py-1 font-bold text-amber-300"
                  >
                    <option value="E">E (BT)</option>
                    <option value="W">W (BB)</option>
                  </select>
                  <span className="text-[11px] text-slate-400 ml-auto font-mono">
                    = {lonDec.toFixed(6)}°
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 2. UTM Coordinates (Universal Transverse Mercator) */}
          <div className="p-3.5 bg-slate-950/80 border border-slate-800 rounded-xl space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-cyan-300 flex items-center gap-1.5">
                <Crosshair className="w-4 h-4 text-cyan-400" />
                2. Koordinat Grid UTM (Universal Transverse Mercator)
              </span>
              <button
                onClick={() => copyToClipboard(fullUtm, 'utm')}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] flex items-center gap-1"
              >
                {copiedKey === 'utm' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>Salin UTM</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 font-mono">
              <div>
                <label className="text-slate-400 text-[11px] block mb-1">
                  Easting (Garis Tegak / mE):
                </label>
                <input
                  type="number"
                  value={Math.round(easting)}
                  onChange={(e) => handleUtmChange(parseFloat(e.target.value) || 0, northing)}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-cyan-300 font-bold"
                />
              </div>

              <div>
                <label className="text-slate-400 text-[11px] block mb-1">
                  Northing (Garis Mendatar / mN):
                </label>
                <input
                  type="number"
                  value={Math.round(northing)}
                  onChange={(e) => handleUtmChange(easting, parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-cyan-300 font-bold"
                />
              </div>
            </div>

            {/* Military Grid Reference Breakdowns */}
            <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-[11px]">
              <div className="p-2 rounded bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400">Kotak 1km (SW):</div>
                <div className="font-bold text-amber-300">{romer.gridSquareEasting} / {romer.gridSquareNorthing}</div>
              </div>
              <div className="p-2 rounded bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400">Grid 6-Angka:</div>
                <div className="font-bold text-emerald-400">{romer.sixFigure}</div>
              </div>
              <div className="p-2 rounded bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400">Grid 8-Angka:</div>
                <div className="font-bold text-cyan-400">{romer.eightFigure}</div>
              </div>
            </div>
          </div>

          {/* 3. Automatic Grid Convergence (γ) & Tactical Azimuth Conversion */}
          <div className="p-3.5 bg-slate-950/80 border border-emerald-500/40 rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-emerald-400" />
                3. Informasi Konvergensi Grid (γ) Otomatis
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/40 font-mono text-[10px]">
                Zona {convergenceInfo.utmZone}{convergenceInfo.hemisphere} (CM {convergenceInfo.centralMeridianDeg}° BT)
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
              <div className="p-2 rounded bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400">Konvergensi Grid (γ):</div>
                <div className="font-bold text-amber-300">{convergenceInfo.convergenceDms}</div>
                <div className="text-[10px] text-emerald-400">
                  {convergenceInfo.convergenceDeg.toFixed(4)}° ({convergenceInfo.convergenceMils} mil)
                </div>
              </div>
              <div className="p-2 rounded bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400">Sudut Peta–Magnetik (G-M):</div>
                <div className="font-bold text-cyan-300">{convergenceInfo.gmAngleDms}</div>
                <div className="text-[10px] text-purple-300">
                  {convergenceInfo.gmAngleMils} mil NATO
                </div>
              </div>
            </div>

            <div className="text-[11px] text-slate-300 leading-relaxed bg-slate-900/70 p-2 rounded border border-slate-800">
              <p className="text-slate-400 text-[10.5px]">{convergenceInfo.explanation}</p>
              <div className="font-mono text-[10.5px] text-emerald-300 mt-1 pt-1 border-t border-slate-800">
                {convergenceInfo.conversionFormula}
              </div>
            </div>
          </div>

          {/* Jump to Coordinates & Summon Protractor.png Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {onJumpToCoordinates && (
              <button
                onClick={() => {
                  onJumpToCoordinates(easting, northing);
                  onClose();
                }}
                className="w-full py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 font-bold text-white flex items-center justify-center gap-1.5 shadow transition-colors"
              >
                <MapPin className="w-4 h-4 shrink-0" />
                <span>Pusatkan Peta ke Koordinat Ini</span>
              </button>
            )}

            {onSummonProtractorAtCoordinates && (
              <button
                onClick={() => {
                  onSummonProtractorAtCoordinates(easting, northing);
                  onClose();
                }}
                className="w-full py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-500 font-bold text-slate-950 flex items-center justify-center gap-1.5 shadow transition-colors"
              >
                <Compass className="w-4 h-4 shrink-0" />
                <span>Munculkan Protractor.png di Titik Ini</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

