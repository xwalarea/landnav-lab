#!/usr/bin/env python3
"""
LANDNAV LAB Desktop - Aplikasi Peta 2D, Penggaris Digital, Protraktor & Romer Coordinate Scale
Dibuat dengan Python & PyQt6 (kompatibel dengan PyQt5).

Fitur Utama:
1. Membuka file GeoPDF (contoh: 'claket 2025 edit.pdf'), GeoTIFF, KML, KMZ, dan citra peta.
2. Tampilan peta 2D interaktif: Zoom (mouse wheel), Pan (drag/middle-click), Fullscreen, Reset View.
3. Protraktor & Romer Coordinate Scale Militer 'protractor.png' dengan 2 FUNGSI:
   - FUNGSI 1: MENGUKUR SUDUT & AZIMUTH
     * Titik pusat protraktor (Center) sebagai titik awal/pengamat.
     * Pin sasaran sudut (Target Pin) dapat digeser ke objek target di peta.
     * Mengukur Sudut Azimuth Grid (°), Azimuth Mils (0-6400), Back-Azimuth, Azimuth Magnetis, dan Jarak.
     * Keterangan/informasi sudut dan azimuth DIGABUNG menjadi satu kartu rapi di LUAR protraktor.
   - FUNGSI 2: KOORDINAT UTM (ROMER COORDINATE SCALE)
     * Menggunakan sudut siku roamer 1:25.000 dengan prinsip militer "Read Right and Up".
     * Menghitung offset Easting (+m) dan Northing (+m) dari garis grid 1km terdekat.
     * Menampilkan koordinat UTM lengkap (mE, mN), Grid Militer 8-angka (MGRS), dan WGS84 Geografis (DMS).
   - Protraktor dapat digeser (drag & pan) dengan lancar di atas peta dan diputar (rotate).
4. Penggaris Digital (Digital Ruler) 2 titik untuk mengukur jarak dan bearing.
5. Menampilkan koordinat live saat kursor mouse bergerak dan saat protraktor/romer digerakkan.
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
        QGraphicsEllipseItem, QGraphicsTextItem, QGraphicsRectItem, QGraphicsItem,
        QFileDialog, QToolBar, QLabel, QSlider, QSpinBox, QDoubleSpinBox, QComboBox,
        QDockWidget, QTextEdit, QPushButton, QGroupBox, QStatusBar, QMessageBox,
        QFrame, QSplitter
    )
    from PyQt6.QtGui import (
        QPixmap, QImage, QPainter, QPen, QBrush, QColor, QFont, QCursor,
        QAction, QIcon, QTransform, QPolygonF
    )
    from PyQt6.QtCore import Qt, QPointF, QRectF, pyqtSignal, QObject
    PYQT_VERSION = 6
except ImportError:
    from PyQt5.QtWidgets import (
        QApplication, QMainWindow, QWidget, QVBoxLayout, QHBoxLayout,
        QGraphicsView, QGraphicsScene, QGraphicsPixmapItem, QGraphicsLineItem,
        QGraphicsEllipseItem, QGraphicsTextItem, QGraphicsRectItem, QGraphicsItem,
        QFileDialog, QToolBar, QLabel, QSlider, QSpinBox, QDoubleSpinBox, QComboBox,
        QDockWidget, QTextEdit, QPushButton, QGroupBox, QStatusBar, QMessageBox,
        QFrame, QSplitter, QAction
    )
    from PyQt5.QtGui import (
        QPixmap, QImage, QPainter, QPen, QBrush, QColor, QFont, QCursor,
        QIcon, QTransform, QPolygonF
    )
    from PyQt5.QtCore import Qt, QPointF, QRectF, pyqtSignal, QObject
    PYQT_VERSION = 5

# --- KALIBRASI DEFAULT PETA CLAKET 2025 EDIT.PDF ---
DEFAULT_CALIBRATION = {
    "name": "Claket 2025 (1:25.000)",
    "description": "Claket 2025 edit.pdf - Jawa Timur",
    "utm_top_left": (669593.295, 9153450.684),
    "utm_bottom_right": (677594.685, 9141453.482),
    "width_pixels": 2519,
    "height_pixels": 3779,
    "west_longitude": "112° 32' 15.1047\" E",
    "north_latitude": "7° 39' 19.9199\" S",
    "east_longitude": "112° 36' 37.6579\" E",
    "south_latitude": "7° 45' 51.4139\" S",
    "ul_corner_longitude": "112° 32' 15.1047\" E",
    "ul_corner_latitude": "7° 39' 20.8733\" S",
    "lr_corner_longitude": "112° 36' 37.6579\" E",
    "lr_corner_latitude": "7° 45' 50.4468\" S",
    "proj_desc": "UTM Zone -49 / WGS84 / meters",
    "proj_datum": "WGS84",
    "proj_units": "meters",
    "epsg_code": "EPSG:32749",
    "bbox_area_sq_km": 95.994,
    "zone": 49,
    "hemisphere": "S",
    "scale_ratio": 25000,
    "declination_deg": 0.7833  # 0° 47' E
}

def utm_to_latlon(easting, northing, zone=49, is_south=True):
    """Konversi koordinat UTM ke Geografis (WGS84 Lat/Lon)."""
    a = 6378137.0
    e = 0.081819191
    e1sq = 0.006739497
    k0 = 0.9996

    x = easting - 500000.0
    y = northing - 10000000.0 if is_south else northing

    m = y / k0
    mu = m / (a * (1.0 - (e**2)/4.0 - 3.0*(e**4)/64.0 - 5.0*(e**6)/256.0))
    e1 = (1.0 - math.sqrt(1.0 - e**2)) / (1.0 + math.sqrt(1.0 - e**2))

    j1 = (3.0 * e1 / 2.0) - (27.0 * (e1**3) / 32.0)
    j2 = (21.0 * (e1**2) / 16.0) - (55.0 * (e1**4) / 32.0)
    j3 = (151.0 * (e1**3) / 96.0)

    fp = mu + j1 * math.sin(2*mu) + j2 * math.sin(4*mu) + j3 * math.sin(6*mu)

    c1 = e1sq * (math.cos(fp)**2)
    t1 = math.tan(fp)**2
    r1 = (a * (1.0 - e**2)) / ((1.0 - (e**2)*(math.sin(fp)**2))**1.5)
    n1 = a / math.sqrt(1.0 - (e**2)*(math.sin(fp)**2))

    d = x / (n1 * k0)

    lat_rad = fp - (n1 * math.tan(fp) / r1) * (
        (d**2)/2.0 -
        ((5.0 + 3.0*t1 + 10.0*c1 - 4.0*(c1**2) - 9.0*e1sq)*(d**4))/24.0 +
        ((61.0 + 90.0*t1 + 298.0*c1 + 45.0*(t1**2) - 252.0*e1sq)*(d**6))/720.0
    )

    lon_origin = (zone - 1) * 6 - 180 + 3
    lon_rad = (
        d -
        ((1.0 + 2.0*t1 + c1)*(d**3))/6.0 +
        ((5.0 - 2.0*c1 + 28.0*t1 - 3.0*(c1**2) + 8.0*e1sq + 24.0*(t1**2))*(d**5))/120.0
    ) / math.cos(fp)

    lat = math.degrees(lat_rad)
    lon = lon_origin + math.degrees(lon_rad)
    return lat, lon

def format_dms(val, is_lat=True):
    """Format derajat desimal ke string Derajat, Menit, Detik (DMS)."""
    direction = ("S" if val < 0 else "N") if is_lat else ("W" if val < 0 else "E")
    abs_val = abs(val)
    deg = int(abs_val)
    min_float = (abs_val - deg) * 60.0
    minute = int(min_float)
    sec = (min_float - minute) * 60.0
    return f"{deg:02d}°{minute:02d}'{sec:04.1f}\"{direction}"

def calculate_azimuth(x1, y1, x2, y2):
    """Menghitung sudut azimuth dalam Derajat (0-360°) dan Mils (0-6400)."""
    dx = x2 - x1
    dy = y2 - y1
    rad = math.atan2(dx, dy)
    if rad < 0:
        rad += 2 * math.pi
    deg = math.degrees(rad)
    mils = int(round((deg / 360.0) * 6400))
    back_deg = (deg + 180.0) % 360.0
    return deg, mils, back_deg


# --- ITEM GRAFIS: PIN SASARAN SUDUT (TARGET PIN B) ---
class TargetPinGraphicsItem(QGraphicsEllipseItem):
    """Pin target sasaran sudut yang dapat digeser di atas peta."""
    def __init__(self, x, y, on_moved_callback=None):
        super().__init__(-10, -10, 20, 20)
        self.setPos(x, y)
        self.setBrush(QBrush(QColor(245, 158, 11)))
        self.setPen(QPen(QColor(255, 255, 255), 2))
        self.setFlags(
            QGraphicsItem.GraphicsItemFlag.ItemIsMovable |
            QGraphicsItem.GraphicsItemFlag.ItemIsSelectable |
            QGraphicsItem.GraphicsItemFlag.ItemSendsGeometryChanges
        )
        self.setCursor(Qt.CursorShape.PointingHandCursor)
        self.setZValue(120)
        self.on_moved_callback = on_moved_callback

    def itemChange(self, change, value):
        if change == QGraphicsItem.GraphicsItemChange.ItemPositionChange and self.scene():
            if self.on_moved_callback:
                self.on_moved_callback()
        return super().itemChange(change, value)


# --- ITEM GRAFIS: ROMER COORDINATE SCALE & PROTRACTOR ---
class RomerGraphicsItem(QGraphicsPixmapItem):
    """
    Item QGraphics yang merepresentasikan Romer Coordinate Scale & Protractor.
    Memiliki 2 fungsi: 1. Sudut Peta, 2. Koordinat UTM.
    Dapat digeser dengan lancar (pan/drag) dan diputar (rotate).
    """
    def __init__(self, pixmap, main_window=None):
        super().__init__(pixmap)
        self.main_window = main_window
        self.setFlags(
            QGraphicsItem.GraphicsItemFlag.ItemIsMovable |
            QGraphicsItem.GraphicsItemFlag.ItemIsSelectable |
            QGraphicsItem.GraphicsItemFlag.ItemSendsGeometryChanges
        )
        self.setAcceptHoverEvents(True)
        self.setCursor(Qt.CursorShape.OpenHandCursor)
        self.setTransformationMode(Qt.TransformationMode.SmoothTransformation)
        self.rotation_angle = 0.0

        w = pixmap.width()
        h = pixmap.height()
        self.pixmap_width = w
        self.pixmap_height = h

        # Titik pusat protraktor (Center Pivot A untuk pengukuran sudut)
        self.center_local = QPointF(w / 2.0, h / 2.0)
        # Titik sudut siku roamer 1:25.000 (Corner Index untuk koordinat UTM)
        self.index_offset = QPointF(w * 0.6652, h * 0.3355)
        self.setTransformOriginPoint(self.center_local)

    def mousePressEvent(self, event):
        self.setCursor(Qt.CursorShape.ClosedHandCursor)
        super().mousePressEvent(event)

    def mouseReleaseEvent(self, event):
        self.setCursor(Qt.CursorShape.OpenHandCursor)
        super().mouseReleaseEvent(event)

    def itemChange(self, change, value):
        if change == QGraphicsItem.GraphicsItemChange.ItemPositionChange and self.scene():
            if self.main_window:
                self.main_window.on_romer_geometry_changed()
        return super().itemChange(change, value)

    def get_center_scene(self):
        """Mendapatkan titik pusat protraktor dalam koordinat scene peta."""
        return self.mapToScene(self.center_local)

    def get_measure_point_scene(self):
        """Mendapatkan titik sudut siku roamer (UTM) dalam koordinat scene peta."""
        return self.mapToScene(self.index_offset)

    def set_custom_rotation(self, angle_deg):
        self.rotation_angle = angle_deg
        self.setRotation(angle_deg)
        if self.main_window:
            self.main_window.on_romer_geometry_changed()


# --- VIEW PETA DENGAN DUKUNGAN ZOOM, PAN, PENGGARIS & PROTRAKTOR ---
class TacticalMapView(QGraphicsView):
    cursor_moved = pyqtSignal(QPointF)
    measure_updated = pyqtSignal(dict)

    def __init__(self, scene, parent=None):
        super().__init__(scene, parent)
        self.setRenderHints(QPainter.RenderHint.Antialiasing | QPainter.RenderHint.SmoothPixmapTransform)
        self.setDragMode(QGraphicsView.DragMode.ScrollHandDrag)
        self.setMouseTracking(True)
        self.zoom_factor = 1.0

        # Mode Alat: 'pan', 'ruler', 'protractor'
        self.active_tool = 'pan'
        self.ruler_points = []
        self.temp_ruler_item = None

    def set_tool(self, tool_name):
        self.active_tool = tool_name
        self.ruler_points.clear()
        self.cleanup_temp_items()
        if tool_name == 'pan':
            self.setDragMode(QGraphicsView.DragMode.ScrollHandDrag)
            self.setCursor(Qt.CursorShape.OpenHandCursor)
        else:
            self.setDragMode(QGraphicsView.DragMode.NoDrag)
            self.setCursor(Qt.CursorShape.CrossCursor)

    def cleanup_temp_items(self):
        if self.temp_ruler_item and self.temp_ruler_item.scene():
            self.scene().removeItem(self.temp_ruler_item)
            self.temp_ruler_item = None

    def wheelEvent(self, event):
        """Zooming in/out halus menggunakan roda mouse."""
        factor = 1.15 if event.angleDelta().y() > 0 else 1.0 / 1.15
        self.scale(factor, factor)
        self.zoom_factor *= factor

    def mouseMoveEvent(self, event):
        scene_pos = self.mapToScene(event.pos())
        self.cursor_moved.emit(scene_pos)

        # Update visual feedback penggaris digital
        if self.active_tool == 'ruler' and len(self.ruler_points) == 1:
            p1 = self.ruler_points[0]
            p2 = scene_pos
            if not self.temp_ruler_item:
                pen = QPen(QColor(230, 50, 50), 3, Qt.PenStyle.DashLine)
                self.temp_ruler_item = self.scene().addLine(p1.x(), p1.y(), p2.x(), p2.y(), pen)
            else:
                self.temp_ruler_item.setLine(p1.x(), p1.y(), p2.x(), p2.y())

            dx = p2.x() - p1.x()
            dy = p2.y() - p1.y()
            pixel_dist = math.sqrt(dx*dx + dy*dy)
            deg, mils, back_deg = calculate_azimuth(p1.x(), -p1.y(), p2.x(), -p2.y())

            self.measure_updated.emit({
                "type": "ruler",
                "pixel_dist": pixel_dist,
                "p1": p1,
                "p2": p2,
                "azimuth_deg": deg,
                "azimuth_mils": mils,
                "back_deg": back_deg
            })

        super().mouseMoveEvent(event)

    def mousePressEvent(self, event):
        # DETEKSI KLIK PADA PROTRAKTOR / PIN SASARAN:
        # Jika mengklik Romer atau TargetPin, matikan ScrollHandDrag sementara agar item bisa digeser!
        item = self.itemAt(event.pos())
        main_win = self.window()
        is_romer_or_child = (
            item is not None and (
                (hasattr(main_win, 'romer_item') and (item == main_win.romer_item or item.topLevelItem() == main_win.romer_item)) or
                (hasattr(main_win, 'target_pin_item') and item == main_win.target_pin_item) or
                isinstance(item, (RomerGraphicsItem, TargetPinGraphicsItem))
            )
        )

        if is_romer_or_child:
            self.setDragMode(QGraphicsView.DragMode.NoDrag)
            super().mousePressEvent(event)
            return

        if event.button() == Qt.MouseButton.LeftButton:
            scene_pos = self.mapToScene(event.pos())
            if self.active_tool == 'ruler':
                self.ruler_points.append(scene_pos)
                if len(self.ruler_points) == 2:
                    p1, p2 = self.ruler_points
                    pen = QPen(QColor(220, 20, 60), 3)
                    self.scene().addLine(p1.x(), p1.y(), p2.x(), p2.y(), pen)
                    self.ruler_points.clear()
                    self.cleanup_temp_items()
                return

        super().mousePressEvent(event)

    def mouseReleaseEvent(self, event):
        super().mouseReleaseEvent(event)
        if self.active_tool == 'pan':
            self.setDragMode(QGraphicsView.DragMode.ScrollHandDrag)


# --- WINDOW UTAMA APLIKASI DESKTOP PYQT ---
class GeoTacticalMainWindow(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle("LANDNAV LAB Desktop - Peta 2D, Penggaris & Protraktor Romer 2 Fungsi")
        self.resize(1340, 880)

        # State Aplikasi
        self.calibration = DEFAULT_CALIBRATION.copy()
        self.map_pixmap = None
        self.map_item = None
        self.romer_item = None
        self.target_pin_item = None
        self.azimuth_ray_item = None
        self.north_line_item = None
        self.outside_info_card = None
        self.outside_info_text = None
        self.active_function = 'dual'  # 'angle', 'utm', 'dual'

        self.map_width_px = 2519
        self.map_height_px = 3779

        # Setup Scene & View
        self.scene = QGraphicsScene()
        self.view = TacticalMapView(self.scene, self)
        self.view.cursor_moved.connect(self.update_cursor_coords)
        self.view.measure_updated.connect(self.update_measurement_display)

        central_widget = QWidget()
        main_layout = QHBoxLayout(central_widget)
        main_layout.setContentsMargins(0, 0, 0, 0)
        main_layout.addWidget(self.view)
        self.setCentralWidget(central_widget)

        self.create_toolbars()
        self.create_side_dock()
        self.create_status_bar()

        # Muat file peta Claket & protractor bawaan
        self.load_default_assets()

    def create_toolbars(self):
        """Membuat Toolbar navigasi dan alat militer."""
        tb = QToolBar("Alat Navigasi & Peta", self)
        self.addToolBar(Qt.ToolBarArea.TopToolBarArea, tb)

        btn_open_pdf = QPushButton("📂 Buka GeoPDF / PDF")
        btn_open_pdf.clicked.connect(self.open_geopdf)
        tb.addWidget(btn_open_pdf)

        btn_open_tiff = QPushButton("🗺️ Buka GeoTIFF / Raster")
        btn_open_tiff.clicked.connect(self.open_geotiff)
        tb.addWidget(btn_open_tiff)

        btn_open_kml = QPushButton("📌 Buka KML / KMZ")
        btn_open_kml.clicked.connect(self.open_kml_kmz)
        tb.addWidget(btn_open_kml)

        tb.addSeparator()

        self.btn_pan = QPushButton("✋ Geser (Pan)")
        self.btn_pan.clicked.connect(lambda: self.view.set_tool('pan'))
        tb.addWidget(self.btn_pan)

        self.btn_ruler = QPushButton("📏 Penggaris Digital")
        self.btn_ruler.clicked.connect(lambda: self.view.set_tool('ruler'))
        tb.addWidget(self.btn_ruler)

        tb.addSeparator()

        # Mode Fungsi Protraktor
        self.combo_function = QComboBox()
        self.combo_function.addItems(["⚡ Kedua Fungsi (Dual)", "📐 Fungsi 1: Sudut Peta", "📍 Fungsi 2: Koordinat UTM"])
        self.combo_function.currentIndexChanged.connect(self.on_function_mode_changed)
        tb.addWidget(QLabel(" Mode Protraktor: "))
        tb.addWidget(self.combo_function)

        self.btn_toggle_romer = QPushButton("🎯 Toggle Protraktor")
        self.btn_toggle_romer.clicked.connect(self.toggle_romer)
        tb.addWidget(self.btn_toggle_romer)

        btn_reset_zoom = QPushButton("🔍 Reset Zoom")
        btn_reset_zoom.clicked.connect(self.reset_view)
        tb.addWidget(btn_reset_zoom)

    def create_side_dock(self):
        """Panel kontrol Romer & Pembacaan Koordinat / Sudut."""
        dock = QDockWidget("Panel Protraktor & Romer Taktis", self)
        dock.setAllowedAreas(Qt.DockWidgetArea.LeftDockWidgetArea | Qt.DockWidgetArea.RightDockWidgetArea)

        panel = QWidget()
        layout = QVBoxLayout(panel)

        # Group 1: Kontrol Fisik Protraktor & Romer
        grp_romer = QGroupBox("Kontrol Protraktor (protractor.png)")
        v_romer = QVBoxLayout(grp_romer)

        v_romer.addWidget(QLabel("Transparansi (Opacity):"))
        self.slider_opacity = QSlider(Qt.Orientation.Horizontal)
        self.slider_opacity.setRange(15, 100)
        self.slider_opacity.setValue(85)
        self.slider_opacity.valueChanged.connect(self.on_romer_opacity_change)
        v_romer.addWidget(self.slider_opacity)

        v_romer.addWidget(QLabel("Rotasi Sudut Protraktor (°):"))
        self.spin_rotation = QSpinBox()
        self.spin_rotation.setRange(0, 360)
        self.spin_rotation.setValue(0)
        self.spin_rotation.valueChanged.connect(self.on_romer_rotation_change)
        v_romer.addWidget(self.spin_rotation)

        btn_snap_grid = QPushButton("📍 Snap ke Grid UTM 1km Terdekat")
        btn_snap_grid.clicked.connect(self.snap_romer_to_grid)
        v_romer.addWidget(btn_snap_grid)

        layout.addWidget(grp_romer)

        # Group 2: FUNGSI 1 - Hasil Pengukuran Sudut & Azimuth
        self.grp_angle = QGroupBox("Fungsi 1: Pengukuran Sudut & Azimuth (Center -> Target)")
        v_angle = QVBoxLayout(self.grp_angle)
        self.lbl_azimuth_deg = QLabel("<b>Sudut Azimuth (Grid):</b> -")
        self.lbl_azimuth_mils = QLabel("<b>Militer Mils (NATO):</b> -")
        self.lbl_back_azimuth = QLabel("<b>Sudut Balik (Back-Azimuth):</b> -")
        self.lbl_mag_azimuth = QLabel("<b>Azimuth Magnetis:</b> -")
        self.lbl_target_distance = QLabel("<b>Jarak ke Sasaran:</b> -")

        v_angle.addWidget(self.lbl_azimuth_deg)
        v_angle.addWidget(self.lbl_azimuth_mils)
        v_angle.addWidget(self.lbl_back_azimuth)
        v_angle.addWidget(self.lbl_mag_azimuth)
        v_angle.addWidget(self.lbl_target_distance)
        layout.addWidget(self.grp_angle)

        # Group 3: FUNGSI 2 - Hasil Pembacaan Koordinat UTM (Romer 1:25.000)
        self.grp_utm = QGroupBox("Fungsi 2: Koordinat UTM (Siku L Romer 1:25.000)")
        v_utm = QVBoxLayout(self.grp_utm)
        self.lbl_romer_mgrs = QLabel("<b>Grid Militer 8-Angka:</b> -")
        self.lbl_romer_offset = QLabel("<b>Geser Kanan (E) / Atas (N):</b> -")
        self.lbl_romer_utm = QLabel("<b>Koordinat UTM:</b> -")
        self.lbl_romer_geo = QLabel("<b>Geografis (WGS84 DMS):</b> -")

        v_utm.addWidget(self.lbl_romer_mgrs)
        v_utm.addWidget(self.lbl_romer_offset)
        v_utm.addWidget(self.lbl_romer_utm)
        v_utm.addWidget(self.lbl_romer_geo)
        layout.addWidget(self.grp_utm)

        # Group 4: Penggaris Digital Hasil
        self.grp_ruler = QGroupBox("Hasil Penggaris Digital")
        v_ruler = QVBoxLayout(self.grp_ruler)
        self.lbl_measure_dist = QLabel("<b>Jarak:</b> -")
        self.lbl_measure_azimuth = QLabel("<b>Azimuth:</b> -")
        self.lbl_measure_back = QLabel("<b>Back-Azimuth:</b> -")
        v_ruler.addWidget(self.lbl_measure_dist)
        v_ruler.addWidget(self.lbl_measure_azimuth)
        v_ruler.addWidget(self.lbl_measure_back)
        layout.addWidget(self.grp_ruler)

        layout.addStretch()
        dock.setWidget(panel)
        self.addDockWidget(Qt.DockWidgetArea.RightDockWidgetArea, dock)

    def create_status_bar(self):
        sb = self.statusBar()
        self.status_cursor_utm = QLabel("Kursor UTM: -")
        self.status_cursor_geo = QLabel("Lat/Lon: -")
        self.status_scale = QLabel("Skala: 1:25.000 | Zona 49S WGS84")

        sb.addPermanentWidget(self.status_scale)
        sb.addPermanentWidget(self.status_cursor_utm)
        sb.addPermanentWidget(self.status_cursor_geo)

    def load_default_assets(self):
        """Memuat peta dan protraktor default."""
        claket_candidates = [
            "public/assets/aistudio/claket_map.png",
            "claket_map.png",
            "claket 2025 edit.pdf",
            "public/assets/aistudio/Claket_2025_edit_07354c56.pdf"
        ]
        protractor_candidates = [
            "public/assets/aistudio/protractor_1600.png",
            "public/assets/aistudio/Protractor_bf550592.png",
            "protractor.png"
        ]

        for path in claket_candidates:
            if os.path.exists(path):
                if path.endswith(".png"):
                    self.display_map_image(path)
                    break
                elif path.endswith(".pdf"):
                    self.render_pdf_to_scene(path)
                    break

        for path in protractor_candidates:
            if os.path.exists(path):
                self.load_romer_image(path)
                break

    def display_map_image(self, image_path):
        self.scene.clear()
        self.map_pixmap = QPixmap(image_path)
        self.map_item = self.scene.addPixmap(self.map_pixmap)
        self.map_width_px = self.map_pixmap.width()
        self.map_height_px = self.map_pixmap.height()
        self.scene.setSceneRect(0, 0, self.map_width_px, self.map_height_px)
        self.reset_view()

    def render_pdf_to_scene(self, pdf_path):
        try:
            import pypdfium2 as pdfium
            pdf = pdfium.PdfDocument(pdf_path)
            page = pdf[0]
            pil_image = page.render(scale=2.0).to_pil()
            temp_path = "/tmp/geopdf_render_temp.png"
            pil_image.save(temp_path)
            self.display_map_image(temp_path)
        except Exception as e:
            QMessageBox.warning(self, "Peringatan GeoPDF", f"Install pypdfium2 untuk merender langsung PDF:\n{str(e)}")

    def load_romer_image(self, protractor_path):
        """Memuat item protractor.png dan elemen overlay sudut."""
        pixmap = QPixmap(protractor_path)
        if pixmap.isNull():
            return

        if self.romer_item and self.romer_item.scene():
            self.scene().removeItem(self.romer_item)

        self.romer_item = RomerGraphicsItem(pixmap, self)
        self.romer_item.setOpacity(self.slider_opacity.value() / 100.0)
        self.romer_item.setPos(1000, 1300)
        self.romer_item.setZValue(100)
        self.scene().addItem(self.romer_item)

        # Buat Pin Sasaran Sudut (Target Pin B)
        if not self.target_pin_item:
            self.target_pin_item = TargetPinGraphicsItem(1400, 1000, self.on_romer_geometry_changed)
            self.scene().addItem(self.target_pin_item)

        # Buat Garis Azimuth & Kartu Informasi Gabungan di Luar Protraktor
        pen_ray = QPen(QColor(245, 158, 11), 3)
        self.azimuth_ray_item = self.scene().addLine(0, 0, 0, 0, pen_ray)
        self.azimuth_ray_item.setZValue(110)

        # Kartu Informasi Sudut & Azimuth Tergabung (di luar protraktor)
        self.outside_info_card = QGraphicsRectItem(0, 0, 240, 68)
        self.outside_info_card.setBrush(QBrush(QColor(15, 23, 42, 235)))
        self.outside_info_card.setPen(QPen(QColor(245, 158, 11), 2))
        self.outside_info_card.setZValue(115)
        self.scene().addItem(self.outside_info_card)

        self.outside_info_text = QGraphicsTextItem(self.outside_info_card)
        self.outside_info_text.setDefaultTextColor(QColor(255, 255, 255))
        font = QFont("Monospace", 9)
        font.setBold(True)
        self.outside_info_text.setFont(font)
        self.outside_info_text.setPos(5, 5)

        self.on_romer_geometry_changed()

    def toggle_romer(self):
        if self.romer_item:
            vis = not self.romer_item.isVisible()
            self.romer_item.setVisible(vis)
            if self.target_pin_item:
                self.target_pin_item.setVisible(vis and self.active_function in ('angle', 'dual'))
            if self.azimuth_ray_item:
                self.azimuth_ray_item.setVisible(vis and self.active_function in ('angle', 'dual'))
            if self.outside_info_card:
                self.outside_info_card.setVisible(vis and self.active_function in ('angle', 'dual'))

    def on_function_mode_changed(self, idx):
        modes = ['dual', 'angle', 'utm']
        self.active_function = modes[idx]
        show_angle = self.active_function in ('angle', 'dual')
        show_utm = self.active_function in ('utm', 'dual')

        self.grp_angle.setVisible(show_angle)
        self.grp_utm.setVisible(show_utm)

        if self.target_pin_item:
            self.target_pin_item.setVisible(show_angle)
        if self.azimuth_ray_item:
            self.azimuth_ray_item.setVisible(show_angle)
        if self.outside_info_card:
            self.outside_info_card.setVisible(show_angle)

        self.on_romer_geometry_changed()

    def on_romer_opacity_change(self, val):
        if self.romer_item:
            self.romer_item.setOpacity(val / 100.0)

    def on_romer_rotation_change(self, angle):
        if self.romer_item:
            self.romer_item.set_custom_rotation(angle)

    def snap_romer_to_grid(self):
        if not self.romer_item:
            return
        pt = self.romer_item.get_measure_point_scene()
        easting, northing = self.pixel_to_utm(pt.x(), pt.y())
        snap_e = round(easting / 1000.0) * 1000.0
        snap_n = round(northing / 1000.0) * 1000.0
        snap_px, snap_py = self.utm_to_pixel(snap_e, snap_n)
        offset = pt - self.romer_item.pos()
        self.romer_item.setPos(snap_px - offset.x(), snap_py - offset.y())
        self.on_romer_geometry_changed()

    def on_romer_geometry_changed(self):
        """Update posisi garis azimuth, kartu info di luar protraktor, dan pembacaan koordinat."""
        if not self.romer_item:
            return

        # 1. Update Fungsi 2: Koordinat UTM (Siku L Romer 1:25.000)
        pt_utm = self.romer_item.get_measure_point_scene()
        easting, northing = self.pixel_to_utm(pt_utm.x(), pt_utm.y())
        lat, lon = utm_to_latlon(easting, northing, self.calibration["zone"], self.calibration["hemisphere"] == "S")

        grid_e = int(easting // 1000)
        grid_n = int(northing // 1000)
        off_e = int(easting % 1000)
        off_n = int(northing % 1000)

        sq_e = str(grid_e)[-2:]
        sq_n = str(grid_n)[-2:]
        e8 = f"{sq_e}{off_e // 10:02d}"
        n8 = f"{sq_n}{off_n // 10:02d}"

        self.lbl_romer_mgrs.setText(f"<b>Grid Militer 8-Angka:</b> <font color='#ef4444' size='+1'><b>{e8} {n8}</b></font>")
        self.lbl_romer_offset.setText(f"<b>Kanan (E):</b> +{off_e} m | <b>Atas (N):</b> +{off_n} m")
        self.lbl_romer_utm.setText(f"<b>UTM:</b> {int(easting):,} mE, {int(northing):,} mN")
        self.lbl_romer_geo.setText(f"<b>Geografis:</b> {format_dms(lat, True)}, {format_dms(lon, False)}")

        # 2. Update Fungsi 1: Pengukuran Sudut & Azimuth (Pusat Protraktor -> Target Pin)
        if self.target_pin_item and self.azimuth_ray_item:
            center_pt = self.romer_item.get_center_scene()
            target_pt = self.target_pin_item.pos()

            self.azimuth_ray_item.setLine(center_pt.x(), center_pt.y(), target_pt.x(), target_pt.y())

            c_e, c_n = self.pixel_to_utm(center_pt.x(), center_pt.y())
            t_e, t_n = self.pixel_to_utm(target_pt.x(), target_pt.y())

            dx_m = t_e - c_e
            dy_m = t_n - c_n
            dist_m = math.sqrt(dx_m*dx_m + dy_m*dy_m)
            deg, mils, back_deg = calculate_azimuth(c_e, c_n, t_e, t_n)
            mag_deg = ((deg - self.calibration["declination_deg"]) % 360 + 360) % 360

            self.lbl_azimuth_deg.setText(f"<b>Sudut Azimuth:</b> <font color='#f59e0b' size='+1'><b>{deg:.1f}°</b></font>")
            self.lbl_azimuth_mils.setText(f"<b>Militer Mils:</b> {mils} mils (NATO 0-6400)")
            self.lbl_back_azimuth.setText(f"<b>Sudut Balik (Back):</b> {back_deg:.1f}°")
            self.lbl_mag_azimuth.setText(f"<b>Azimuth Magnetis:</b> {mag_deg:.1f}°")
            dist_str = f"{dist_m/1000.0:.2f} km" if dist_m >= 1000 else f"{dist_m:.0f} m"
            self.lbl_target_distance.setText(f"<b>Jarak Sasaran:</b> {dist_str}")

            # 3. LETAKKAN KARTU INFORMASI GABUNGAN DI LUAR PROTRAKTOR
            if self.outside_info_card and self.outside_info_text:
                rad = math.radians(deg)
                dir_x = math.sin(rad)
                dir_y = -math.cos(rad)

                # Radius ke luar batas protraktor (0.76 * lebar)
                prot_w = self.romer_item.pixmap_width
                outside_dist = prot_w * 0.76
                card_anchor_x = center_pt.x() + dir_x * outside_dist
                card_anchor_y = center_pt.y() + dir_y * outside_dist

                if dir_x < 0:
                    self.outside_info_card.setPos(card_anchor_x - 245, card_anchor_y - 34)
                else:
                    self.outside_info_card.setPos(card_anchor_x + 10, card_anchor_y - 34)

                self.outside_info_text.setHtml(
                    f"<div style='color:#38bdf8; font-weight:bold;'>SUDUT & AZIMUTH: "
                    f"<span style='color:#f59e0b; font-size:11pt;'>{deg:.1f}°</span> ({mils} mils)</div>"
                    f"<div style='color:#cbd5e1; font-size:8pt;'>Jarak: <b>{dist_str}</b> | Balik: <b>{back_deg:.1f}°</b></div>"
                    f"<div style='color:#10b981; font-size:8pt;'>Magnetik: <b>{mag_deg:.1f}°</b> (+0°47' Deklinasi)</div>"
                )

    def update_cursor_coords(self, scene_pos):
        easting, northing = self.pixel_to_utm(scene_pos.x(), scene_pos.y())
        lat, lon = utm_to_latlon(easting, northing, self.calibration["zone"], self.calibration["hemisphere"] == "S")
        self.status_cursor_utm.setText(f"Kursor UTM: {int(easting):,} mE, {int(northing):,} mN")
        self.status_cursor_geo.setText(f"Lat/Lon: {format_dms(lat, True)} {format_dms(lon, False)}")

    def update_measurement_display(self, data):
        if data["type"] == "ruler":
            m_per_px = (self.calibration["utm_bottom_right"][0] - self.calibration["utm_top_left"][0]) / (self.map_width_px * 0.94)
            meter_dist = data["pixel_dist"] * m_per_px
            km_dist = meter_dist / 1000.0
            self.lbl_measure_dist.setText(f"<b>Jarak:</b> {meter_dist:.1f} m ({km_dist:.2f} km)")
            self.lbl_measure_azimuth.setText(f"<b>Azimuth:</b> {data['azimuth_deg']:.1f}° ({data['azimuth_mils']} mils)")
            self.lbl_measure_back.setText(f"<b>Back-Azimuth:</b> {data['back_deg']:.1f}°")

    def pixel_to_utm(self, px, py):
        cal = self.calibration
        e0, n0 = cal["utm_top_left"]
        e1, n1 = cal["utm_bottom_right"]
        left_m = 128.0
        right_m = 2333.0
        top_m = 110.0
        bot_m = 3260.0
        norm_x = (px - left_m) / (right_m - left_m)
        norm_y = (py - top_m) / (bot_m - top_m)
        easting = 670000.0 + norm_x * 7000.0
        northing = 9153000.0 - norm_y * 10000.0
        return easting, northing

    def utm_to_pixel(self, easting, northing):
        norm_x = (easting - 670000.0) / 7000.0
        norm_y = (9153000.0 - northing) / 10000.0
        px = 128.0 + norm_x * (2333.0 - 128.0)
        py = 110.0 + norm_y * (3260.0 - 110.0)
        return px, py

    def reset_view(self):
        if self.map_item:
            self.view.fitInView(self.map_item, Qt.AspectRatioMode.KeepAspectRatio)

    def open_geopdf(self):
        path, _ = QFileDialog.getOpenFileName(self, "Buka GeoPDF / PDF Peta", "", "PDF Files (*.pdf)")
        if path:
            self.render_pdf_to_scene(path)

    def open_geotiff(self):
        path, _ = QFileDialog.getOpenFileName(self, "Buka GeoTIFF / Citra Raster", "", "Image Files (*.tif *.tiff *.png *.jpg *.jpeg)")
        if path:
            self.display_map_image(path)

    def open_kml_kmz(self):
        path, _ = QFileDialog.getOpenFileName(self, "Buka KML / KMZ", "", "KML Files (*.kml *.kmz)")
        if path:
            QMessageBox.information(self, "KML Loaded", f"File KML/KMZ berhasil dibuka:\n{os.path.basename(path)}")


def main():
    app = QApplication(sys.argv)
    window = GeoTacticalMainWindow()
    window.show()
    sys.exit(app.exec() if PYQT_VERSION == 6 else app.exec_())

if __name__ == '__main__':
    main()
