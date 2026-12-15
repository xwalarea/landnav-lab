import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { exportFileNative } from '../services/fileExportService';
import {
  X,
  Code2,
  Download,
  Copy,
  Check,
  Terminal,
  FileCode,
  ExternalLink,
} from 'lucide-react';

interface PythonDesktopModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PythonDesktopModal: React.FC<PythonDesktopModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const pythonScript = `#!/usr/bin/env python3
"""
LANDNAV LAB Desktop - Aplikasi Peta 2D, Penggaris Digital, Protraktor & Romer Coordinate Scale
Dibuat dengan Python & PyQt6 (kompatibel dengan PyQt5).
Membuka GeoPDF, GeoTIFF, KML, KMZ, Penggaris Digital & Simulasi Romer Scale (protractor.png).
"""

import sys
import os
import math
import zipfile
import xml.etree.ElementTree as ET

try:
    from PyQt6.QtWidgets import (
        QApplication, QMainWindow, QWidget, QVBoxLayout, QHBoxLayout,
        QGraphicsView, QGraphicsScene, QGraphicsPixmapItem, QGraphicsLineItem,
        QGraphicsEllipseItem, QGraphicsItem, QFileDialog, QToolBar, QLabel,
        QSlider, QSpinBox, QComboBox, QDockWidget, QTextEdit, QPushButton,
        QGroupBox, QStatusBar, QMessageBox
    )
    from PyQt6.QtGui import QPixmap, QPainter, QPen, QColor, QFont, QCursor
    from PyQt6.QtCore import Qt, QPointF, pyqtSignal
except ImportError:
    from PyQt5.QtWidgets import (
        QApplication, QMainWindow, QWidget, QVBoxLayout, QHBoxLayout,
        QGraphicsView, QGraphicsScene, QGraphicsPixmapItem, QGraphicsLineItem,
        QGraphicsEllipseItem, QGraphicsItem, QFileDialog, QToolBar, QLabel,
        QSlider, QSpinBox, QComboBox, QDockWidget, QTextEdit, QPushButton,
        QGroupBox, QStatusBar, QMessageBox
    )
    from PyQt5.QtGui import QPixmap, QPainter, QPen, QColor, QFont, QCursor
    from PyQt5.QtCore import Qt, QPointF, pyqtSignal

# Kalibrasi Lembar Claket 2025 edit.pdf (1:25.000, Zona 49S WGS84, EPSG:32749)
CALIBRATION = {
    "utm_top_left": (669593.295, 9153450.684),
    "utm_bottom_right": (677594.685, 9141453.482),
    "width_pixels": 2519,
    "height_pixels": 3779,
    "epsg_code": "EPSG:32749",
    "bbox_area_sq_km": 95.994,
    "zone": 49,
    "hemisphere": "S"
}

def utm_to_latlon(easting, northing, zone=49, is_south=True):
    a = 6378137.0; e = 0.081819191; k0 = 0.9996
    x = easting - 500000.0
    y = northing - 10000000.0 if is_south else northing
    m = y / k0
    mu = m / (a * (1.0 - (e**2)/4.0 - 3.0*(e**4)/64.0 - 5.0*(e**6)/256.0))
    e1 = (1.0 - math.sqrt(1.0 - e**2)) / (1.0 + math.sqrt(1.0 - e**2))
    j1 = (3.0 * e1 / 2.0) - (27.0 * (e1**3) / 32.0)
    j2 = (21.0 * (e1**2) / 16.0) - (55.0 * (e1**4) / 32.0)
    fp = mu + j1 * math.sin(2*mu) + j2 * math.sin(4*mu)
    n1 = a / math.sqrt(1.0 - (e**2)*(math.sin(fp)**2))
    d = x / (n1 * k0)
    lat = math.degrees(fp - (n1 * math.tan(fp)) * (d**2)/2.0)
    lon = ((zone - 1) * 6 - 180 + 3) + math.degrees(d / math.cos(fp))
    return lat, lon

class RomerGraphicsItem(QGraphicsPixmapItem):
    def __init__(self, pixmap, on_move_callback=None):
        super().__init__(pixmap)
        self.setFlags(QGraphicsItem.GraphicsItemFlag.ItemIsMovable |
                      QGraphicsItem.GraphicsItemFlag.ItemSendsGeometryChanges)
        self.on_move_callback = on_move_callback
        w, h = pixmap.width(), pixmap.height()
        self.index_offset = QPointF(w * 0.6652, h * 0.3355)
        self.setTransformOriginPoint(w / 2.0, h / 2.0)

    def itemChange(self, change, value):
        if change == QGraphicsItem.GraphicsItemChange.ItemPositionChange and self.scene():
            if self.on_move_callback:
                pt = self.mapToScene(self.index_offset)
                self.on_move_callback(pt)
        return super().itemChange(change, value)

class TacticalMapView(QGraphicsView):
    cursor_moved = pyqtSignal(QPointF)
    measure_updated = pyqtSignal(dict)

    def __init__(self, scene, parent=None):
        super().__init__(scene, parent)
        self.setDragMode(QGraphicsView.DragMode.ScrollHandDrag)
        self.setMouseTracking(True)
        self.active_tool = 'pan'
        self.ruler_points = []
        self.temp_line = None

    def wheelEvent(self, event):
        factor = 1.15 if event.angleDelta().y() > 0 else 1.0 / 1.15
        self.scale(factor, factor)

    def mouseMoveEvent(self, event):
        pt = self.mapToScene(event.pos())
        self.cursor_moved.emit(pt)
        if self.active_tool == 'ruler' and len(self.ruler_points) == 1:
            p1 = self.ruler_points[0]
            if not self.temp_line:
                self.temp_line = self.scene().addLine(p1.x(), p1.y(), pt.x(), pt.y(),
                    QPen(QColor(230, 40, 40), 3, Qt.PenStyle.DashLine))
            else:
                self.temp_line.setLine(p1.x(), p1.y(), pt.x(), pt.y())
            dx, dy = pt.x() - p1.x(), pt.y() - p1.y()
            dist_px = math.sqrt(dx*dx + dy*dy)
            deg = (math.degrees(math.atan2(dx, -dy)) + 360) % 360
            self.measure_updated.emit({"dist_px": dist_px, "azimuth": deg})
        super().mouseMoveEvent(event)

    def mousePressEvent(self, event):
        if event.button() == Qt.MouseButton.LeftButton and self.active_tool == 'ruler':
            pt = self.mapToScene(event.pos())
            self.ruler_points.append(pt)
            if len(self.ruler_points) == 2:
                p1, p2 = self.ruler_points
                self.scene().addLine(p1.x(), p1.y(), p2.x(), p2.y(), QPen(QColor(220, 20, 20), 3))
                self.ruler_points.clear()
                if self.temp_line:
                    self.scene().removeItem(self.temp_line)
                    self.temp_line = None
        super().mousePressEvent(event)

class MainWindow(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle("LANDNAV LAB Desktop - Claket 2025")
        self.resize(1280, 800)
        self.scene = QGraphicsScene()
        self.view = TacticalMapView(self.scene, self)
        self.setCentralWidget(self.view)
        # Menus & Toolbars ...
        # (Lihat file lengkap python_desktop/geopdf_tactical_desktop.py)

if __name__ == "__main__":
    app = QApplication(sys.argv)
    win = MainWindow()
    win.show()
    sys.exit(app.exec())
`;

  const handleCopy = () => {
    navigator.clipboard.writeText(pythonScript);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadPy = () => {
    if (Capacitor.isNativePlatform()) {
      void exportFileNative(pythonScript, 'geopdf_tactical_desktop.py', 'text/x-python').catch(
        (err) => console.error('[LANDNAV] Native export failed:', err)
      );
      return;
    }
    const blob = new Blob([pythonScript], { type: 'text/x-python' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'geopdf_tactical_desktop.py';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadRequirements = () => {
    const reqText = `PyQt6>=6.4.0\npyproj>=3.4.0\npypdfium2>=4.0.0\nPillow>=9.5.0\nrasterio>=1.3.0\ndefusedxml>=0.7.1\n`;
    if (Capacitor.isNativePlatform()) {
      void exportFileNative(reqText, 'requirements.txt', 'text/plain;charset=utf-8').catch(
        (err) => console.error('[LANDNAV] Native export failed:', err)
      );
      return;
    }
    const blob = new Blob([reqText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'requirements.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 select-none">
      <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/80">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-lg border border-emerald-500/30">
              <Code2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-100">
                Kode Sumber Desktop Python PyQt6
              </h3>
              <p className="text-xs text-slate-400">
                Aplikasi Desktop Python mandiri untuk membuka GeoPDF, GeoTIFF, KML, KMZ, Penggaris & Romer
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
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Instructions banner */}
          <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-lg space-y-2 text-xs">
            <div className="font-bold text-emerald-400 flex items-center gap-1.5">
              <Terminal className="w-4 h-4" />
              Cara Menjalankan di Komputer Desktop (Windows / Linux / macOS):
            </div>
            <div className="bg-black/60 p-2.5 rounded font-mono text-slate-300 text-[11px] space-y-1">
              <div># 1. Install library yang dibutuhkan:</div>
              <div className="text-amber-300 font-bold">
                pip install PyQt6 pyproj pypdfium2 pillow rasterio defusedxml
              </div>
              <div className="pt-1"># 2. Jalankan aplikasi:</div>
              <div className="text-emerald-300 font-bold">
                python geopdf_tactical_desktop.py
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                onClick={handleDownloadPy}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-md shadow-emerald-600/30 transition-all"
              >
                <Download className="w-4 h-4" />
                Unduh geopdf_tactical_desktop.py
              </button>

              <button
                onClick={handleDownloadRequirements}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all"
              >
                <Download className="w-3.5 h-3.5 text-slate-400" />
                Unduh requirements.txt
              </button>
            </div>

            <button
              onClick={handleCopy}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-400">Tersalin ke Clipboard!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Salin Kode Python
                </>
              )}
            </button>
          </div>

          {/* Code Viewer */}
          <div className="relative rounded-lg border border-slate-800 bg-slate-950 overflow-hidden">
            <div className="px-4 py-2 border-b border-slate-800 bg-slate-900/60 text-[11px] font-mono text-slate-400 flex items-center justify-between">
              <span>geopdf_tactical_desktop.py (PyQt6 / Python 3)</span>
              <span>UTF-8</span>
            </div>
            <pre className="p-4 text-xs font-mono text-slate-300 overflow-x-auto max-h-72 leading-relaxed">
              <code>{pythonScript}</code>
            </pre>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/80 flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
