import type { LatLngTuple } from 'leaflet';
import type { Coordinates, Leg } from '../data/trip.models';
import { legStops } from '../data/trip-utils';
import type { MapLeg, MapPoint } from './trip-map.models';

export function toLatLng(coords: Coordinates): LatLngTuple {
  return [coords.latitude, coords.longitude];
}

export function mapLegs(legs: Leg[]): MapLeg[] {
  let number = 0;
  return legs.map((leg) => {
    const points: MapPoint[] = [];
    const segments: LatLngTuple[][] = [];
    let segment: LatLngTuple[] = [];
    if (leg.origin?.coordinates) {
      const origin = toLatLng(leg.origin.coordinates);
      points.push({ coordinates: origin, name: leg.origin.name });
      segment.push(origin);
    }
    for (const stop of legStops(leg)) {
      number++;
      if (!stop.place.coordinates) {
        if (segment.length > 1) segments.push(segment);
        segment = [];
        continue;
      }
      const coordinates = toLatLng(stop.place.coordinates);
      points.push({ coordinates, name: stop.place.name, number, stopId: stop.id });
      segment.push(coordinates);
    }
    if (segment.length > 1) segments.push(segment);
    return { mode: leg.mode, segments, points };
  });
}

export function visiblePoints(legs: MapLeg[], selectedId: string | null): MapPoint[] {
  const markers = new Map<string, MapPoint>();
  for (const leg of legs) {
    for (const point of leg.points) {
      const key = point.coordinates.join(',');
      const existing = markers.get(key);
      if (!existing || (point.stopId && !existing.stopId) || point.stopId === selectedId) {
        markers.set(key, point);
      }
    }
  }
  return [...markers.values()];
}
