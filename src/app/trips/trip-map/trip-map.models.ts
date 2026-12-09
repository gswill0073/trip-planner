import type { LatLngTuple } from 'leaflet';
import type { TravelMode } from '../data/trip.models';

export interface MapPoint {
  coordinates: LatLngTuple;
  name: string;
  stopId?: string;
  number?: number;
}

export interface MapLeg {
  mode: TravelMode;
  segments: LatLngTuple[][];
  points: MapPoint[];
}
