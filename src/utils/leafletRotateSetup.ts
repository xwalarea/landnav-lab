// Ensure global L is defined before leaflet-rotate extends L.Map, L.GridLayer, L.Marker, and L.Control.Rotate
let leafletRotateLoaded = false;

export async function ensureLeafletRotateLoaded(): Promise<boolean> {
  if (leafletRotateLoaded) return true;
  if (typeof window === 'undefined') return false;
  try {
    const leafletMod = await import('leaflet');
    const L = leafletMod.default ?? leafletMod;
    (globalThis as unknown as { L?: unknown }).L = L;
    (window as unknown as { L?: unknown }).L = L;
    await import('leaflet-rotate');
    leafletRotateLoaded = true;
    return true;
  } catch {
    return false;
  }
}

// Eagerly initialize leaflet-rotate in browser runtime
if (typeof window !== 'undefined') {
  void ensureLeafletRotateLoaded();
}
