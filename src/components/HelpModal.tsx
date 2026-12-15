import React from 'react';
import { X, BookOpen, Compass, Ruler, Crosshair, Map } from 'lucide-react';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[1100] bg-black/60 flex items-center justify-center p-4 select-none">
      <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/80">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-500/20 text-blue-400 rounded-lg border border-blue-500/30">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-100">
                Panduan Navigasi Darat & Penggunaan Romer Scale
              </h3>
              <p className="text-xs text-slate-400">
                Petunjuk teknis membaca peta topografi militer skala 1:25.000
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

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-slate-300 leading-relaxed">
          {/* Romer Section */}
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-2">
            <div className="font-bold text-amber-400 flex items-center gap-1.5">
              <Crosshair className="w-4 h-4" />
              1. Cara Membaca Koordinat Menggunakan Romer (Read Right and Up)
            </div>
            <p>
              Pada peta topografi TNI / militer skala 1:25.000, tiap kotak garis grid berukuran 4 cm
              di atas kertas yang mewakili jarak <b>1.000 meter</b> di lapangan.
            </p>
            <ul className="list-disc list-inside space-y-1 text-slate-400 pl-1">
              <li>
                <b>Koordinat 4-Angka:</b> Menunjukkan kotak grid (contoh: <b>73 48</b>).
              </li>
              <li>
                <b>Koordinat 6-Angka:</b> Akurasi 100 meter (contoh: <b>734 486</b>).
              </li>
              <li>
                <b>Koordinat 8-Angka:</b> Akurasi 10 meter (contoh: <b>7345 4862</b>).
              </li>
              <li>
                <b>Koordinat 10-Angka:</b> Akurasi 1 meter (contoh: <b>73450 48620</b>).
              </li>
            </ul>
          </div>

          {/* Digital Ruler Section */}
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-2">
            <div className="font-bold text-emerald-400 flex items-center gap-1.5">
              <Ruler className="w-4 h-4" />
              2. Penggaris Digital (Digital Ruler)
            </div>
            <p>
              Pilih alat <b>Penggaris Digital</b> pada toolbar atas. Klik titik awal (misal Puncak Welirang),
              kemudian geser kursor atau klik titik tujuan (misal Pos 2 Bukit Gembulu). Aplikasi
              akan langsung menghitung jarak nyata (meter/km) dan sudut azimuth kompas (derajat dan militer mils).
            </p>
          </div>

          {/* Protractor Section */}
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-2">
            <div className="font-bold text-purple-400 flex items-center gap-1.5">
              <Compass className="w-4 h-4" />
              3. Protraktor & Pengukuran Sudut Peta
            </div>
            <p>
              Gunakan alat <b>Protraktor Sudut</b> untuk mengukur sudut defleksi antara dua garis atau
              arah lintasan. Klik 3 titik berurutan di peta (Titik Awal, Titik Sudut/Vertex, dan Titik Sasaran).
            </p>
          </div>

          {/* Map Calibration & Declination */}
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-2">
            <div className="font-bold text-blue-400 flex items-center gap-1.5">
              <Map className="w-4 h-4" />
              4. Peta Lembar Claket 2025
            </div>
            <p>
              Pusat lembar peta: <b>7°41'39"S 112°30'06"E</b>. Deklinasi magnetik rata-rata: <b>0°47'</b>.
              Sistem koordinat: <b>UTM Zona 49S WGS84</b>, dengan selang kontur 12.5 meter.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/80 flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium"
          >
            Tutup Panduan
          </button>
        </div>
      </div>
    </div>
  );
};
