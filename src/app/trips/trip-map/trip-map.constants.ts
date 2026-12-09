import type { LatLngTuple, PolylineOptions } from 'leaflet';

export const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
export const DEFAULT_CENTER: LatLngTuple = [20, 0];
export const DEFAULT_ZOOM = 2;
export const STOP_ZOOM = 12;
export const ROUTE_STYLE: Record<'flight' | 'drive', PolylineOptions> = {
  drive: { className: 'route-drive', weight: 4, opacity: 0.9, interactive: false },
  flight: {
    className: 'route-flight',
    weight: 3,
    dashArray: '6 8',
    opacity: 0.9,
    interactive: false,
  },
};
