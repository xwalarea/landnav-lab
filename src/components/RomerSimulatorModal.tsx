import React, { useState } from 'react';
import {
  X,
  Target,
  CheckCircle,
  HelpCircle,
  ArrowRight,
  ArrowUp,
  Award,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import { MapWaypoint } from '../types/map';
import { computeRomerReading } from '../utils/geo';

// Local synthetic math-grid practice coordinates solely for the Romer reading drill modal
const ROMER_DRILL_TARGETS: MapWaypoint[] = [
  {
    id: 'drill-grid-a',
    name: 'Latihan Grid A (250mE / 450mN)',
    category: 'post',
    utmEasting: 500250,
    utmNorthing: 9200450,
    elevationMeters: null,
  },
  {
    id: 'drill-grid-b',
    name: 'Latihan Grid B (620mE / 780mN)',
    category: 'post',
    utmEasting: 501620,
    utmNorthing: 9201780,
    elevationMeters: null,
  },
  {
    id: 'drill-grid-c',
    name: 'Latihan Grid C (140mE / 890mN)',
    category: 'post',
    utmEasting: 502140,
    utmNorthing: 9202890,
    elevationMeters: null,
  },
  {
    id: 'drill-grid-d',
    name: 'Latihan Grid D (830mE / 310mN)',
    category: 'post',
    utmEasting: 503830,
    utmNorthing: 9203310,
    elevationMeters: null,
  },
];

interface RomerSimulatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectPracticeTarget: (wp: MapWaypoint) => void;
}

export const RomerSimulatorModal: React.FC<RomerSimulatorModalProps> = ({
  isOpen,
  onClose,
  onSelectPracticeTarget,
}) => {
  const [selectedTarget, setSelectedTarget] = useState<MapWaypoint>(ROMER_DRILL_TARGETS[0]);
  const [userEastOffset, setUserEastOffset] = useState<string>('');
  const [userNorthOffset, setUserNorthOffset] = useState<string>('');
  const [resultStatus, setResultStatus] = useState<'idle' | 'correct' | 'incorrect'>('idle');

  if (!isOpen) return null;

  const reading = computeRomerReading(selectedTarget.utmEasting, selectedTarget.utmNorthing);

  const handleCheckAnswer = () => {
    const eNum = parseInt(userEastOffset.trim(), 10);
    const nNum = parseInt(userNorthOffset.trim(), 10);

    const actualE = reading.offsetEastMeters;
    const actualN = reading.offsetNorthMeters;

    // Allow ±30m tolerance for manual map reading
    const isECorrect = Math.abs(eNum - actualE) <= 40;
    const isNCorrect = Math.abs(nNum - actualN) <= 40;

    if (isECorrect && isNCorrect) {
      setResultStatus('correct');
    } else {
      setResultStatus('incorrect');
    }
  };

  const handleStartMission = () => {
    onSelectPracticeTarget(selectedTarget);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[1100] bg-black/60 flex items-center justify-center p-4 select-none">
      <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/80">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-500/20 text-amber-400 rounded-lg border border-amber-500/30">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-100">
                Simulasi & Latihan Romer Coordinate Scale
              </h3>
              <p className="text-xs text-slate-400">
                Panduan praktis menentukan koordinat UTM 8-angka menggunakan aturan militer
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Theory Box */}
          <div className="p-3.5 bg-amber-950/30 border border-amber-700/40 rounded-lg text-xs space-y-2">
            <h4 className="font-bold text-amber-300 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              Prinsip Dasar Militer: "READ RIGHT AND UP" (Baca ke Kanan lalu ke Atas)
            </h4>
            <ol className="list-decimal list-inside space-y-1 text-slate-300 leading-relaxed">
              <li>
                <b>Cari Kotak Grid (Grid Square):</b> Temukan garis vertikal di sebelah kiri titik
                sasaran (Easting) dan garis horizontal di bawah sasaran (Northing).
              </li>
              <li>
                <b>Letakkan Romer:</b> Posisikan titik sudut siku roamer 1:25.000 tepat di atas target sasaran.
              </li>
              <li>
                <b>Baca Easting (Geser Kanan):</b> Amati garis grid vertikal kiri memotong skala horizontal roamer (0 - 1000m).
              </li>
              <li>
                <b>Baca Northing (Baca Atas):</b> Amati garis grid horizontal bawah memotong skala vertikal roamer (0 - 1000m).
              </li>
            </ol>
          </div>

          {/* Target Selection */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300 block">
              Pilih Sasaran Latihan Grid UTM:
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ROMER_DRILL_TARGETS.map((wp) => (
                <button
                  key={wp.id}
                  onClick={() => {
                    setSelectedTarget(wp);
                    setResultStatus('idle');
                    setUserEastOffset('');
                    setUserNorthOffset('');
                  }}
                  className={`p-2.5 rounded-lg border text-left transition-all ${
                    selectedTarget.id === wp.id
                      ? 'bg-amber-600/20 border-amber-500 text-white shadow-md'
                      : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <div className="font-semibold text-xs text-amber-300">{wp.name}</div>
                  <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                    Kotak Grid: {Math.floor(wp.utmEasting / 1000)} /{' '}
                    {Math.floor(wp.utmNorthing / 1000)}
                  </div>
                  {wp.elevationMeters && (
                    <div className="text-[10px] text-emerald-400">Elevasi: {wp.elevationMeters}m</div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Calculation Form */}
          <div className="p-4 bg-slate-950 border border-slate-800 rounded-lg space-y-3">
            <div className="text-xs font-bold text-slate-200">
              Uji Coba Pembacaan: <span className="text-amber-400">{selectedTarget.name}</span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1 flex items-center gap-1">
                  <ArrowRight className="w-3.5 h-3.5 text-emerald-400" />
                  Offset Easting (+X meter):
                </label>
                <input
                  type="number"
                  placeholder="Contoh: 420"
                  value={userEastOffset}
                  onChange={(e) => setUserEastOffset(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1 flex items-center gap-1">
                  <ArrowUp className="w-3.5 h-3.5 text-sky-400" />
                  Offset Northing (+Y meter):
                </label>
                <input
                  type="number"
                  placeholder="Contoh: 100"
                  value={userNorthOffset}
                  onChange={(e) => setUserNorthOffset(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white font-mono"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={handleCheckAnswer}
                disabled={!userEastOffset || !userNorthOffset}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-md text-xs font-semibold transition-colors"
              >
                Periksa Jawaban
              </button>

              <button
                onClick={() => {
                  setUserEastOffset(String(reading.offsetEastMeters));
                  setUserNorthOffset(String(reading.offsetNorthMeters));
                }}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-md text-xs transition-colors"
              >
                Lihat Kunci Jawaban
              </button>
            </div>

            {/* Status Feedback */}
            {resultStatus === 'correct' && (
              <div className="p-3 bg-emerald-950/50 border border-emerald-600/50 rounded-md text-xs text-emerald-300 flex items-start gap-2 animate-fadeIn">
                <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Luar Biasa! Pembacaan Akurat!</div>
                  <div className="font-mono mt-0.5">
                    Koordinat UTM 8-Angka:{' '}
                    <span className="font-bold text-amber-300">{reading.eightFigure}</span> (UTM 49S{' '}
                    {selectedTarget.utmEasting} mE, {selectedTarget.utmNorthing} mN)
                  </div>
                </div>
              </div>
            )}

            {resultStatus === 'incorrect' && (
              <div className="p-3 bg-red-950/50 border border-red-700/50 rounded-md text-xs text-red-300 flex items-start gap-2">
                <X className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Pembacaan Belum Tepat</div>
                  <div className="mt-0.5 text-slate-300">
                    Nilai yang tepat: Easting +{reading.offsetEastMeters}m, Northing +
                    {reading.offsetNorthMeters}m. Grid 8-angka: {reading.eightFigure}.
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/80 flex items-center justify-between">
          <span className="text-xs text-slate-400">
            Tekan tombol di kanan untuk menaruh Romer langsung di sasaran ini pada peta.
          </span>
          <button
            onClick={handleStartMission}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-md shadow-amber-600/30 transition-all"
          >
            <span>Praktikkan di Peta Langsung</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
