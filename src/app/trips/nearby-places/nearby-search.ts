import { Injectable } from '@angular/core';
import type { Coordinates } from '../data/trip.models';
import {
  PHOTON_URL,
  requestPhotonFeatures,
  toSuggestion,
  type PlaceSuggestion,
} from '../place-search/place-search';

const CACHE_LIMIT = 24;
const CACHE_DURATION = 10 * 60_000;
const KILOMETERS_PER_MILE = 1.609344;
const RESULT_LIMIT = 12;

export interface NearbyCategory {
  label: string;
  mapQuery: string;
  radius: number;
  tags: string[];
}

export const NEARBY_CATEGORIES: NearbyCategory[] = [
  {
    label: 'Kid-friendly',
    mapQuery: 'family attractions',
    radius: 12,
    tags: [
      'tourism:zoo',
      'tourism:aquarium',
      'tourism:theme_park',
      'tourism:museum',
      'leisure:playground',
      'leisure:water_park',
      'leisure:miniature_golf',
    ],
  },
  {
    label: 'Outdoors',
    mapQuery: 'parks, trails and outdoor attractions',
    radius: 16,
    tags: [
      'leisure:park',
      'leisure:nature_reserve',
      'leisure:garden',
      'tourism:viewpoint',
      'natural:beach',
      'natural:peak',
      'route:hiking',
    ],
  },
  {
    label: 'Food',
    mapQuery: 'restaurants and cafes',
    radius: 5,
    tags: ['amenity:restaurant', 'amenity:cafe', 'amenity:food_court', 'amenity:ice_cream'],
  },
];

export const DESTINATION_CATEGORIES: NearbyCategory[] = [
  {
    label: 'Cities & towns',
    mapQuery: 'cities and towns',
    radius: 40,
    tags: ['place:city', 'place:town'],
  },
  ...NEARBY_CATEGORIES.filter(({ label }) => label !== 'Food'),
];

export interface NearbyPlace {
  id: string;
  place: PlaceSuggestion;
  kind: string;
  miles: number;
}

@Injectable({ providedIn: 'root' })
export class NearbySearch {
  private readonly cache = new Map<string, { expires: number; places: NearbyPlace[] }>();

  async search(
    category: NearbyCategory,
    center: Coordinates,
    signal: AbortSignal,
    radiusMiles?: number,
  ): Promise<NearbyPlace[]> {
    const radius = radiusMiles === undefined ? category.radius : radiusMiles * KILOMETERS_PER_MILE;
    const url = new URL('reverse', PHOTON_URL);
    url.searchParams.set('lat', String(center.latitude));
    url.searchParams.set('lon', String(center.longitude));
    url.searchParams.set('radius', String(radius));
    url.searchParams.set('limit', String(RESULT_LIMIT));
    for (const tag of category.tags) url.searchParams.append('osm_tag', tag);

    const key = url.toString();
    const cached = this.cache.get(key);
    if (cached && cached.expires > Date.now()) return cached.places;

    const features = await requestPhotonFeatures(url, signal);
    const places = new Map<string, NearbyPlace>();
    for (const feature of features) {
      const props = feature.properties;
      if (!props?.name?.trim() || !category.tags.includes(`${props.osm_key}:${props.osm_value}`))
        continue;
      const place = toSuggestion(feature);
      if (!place?.coordinates) continue;
      const miles = distanceMiles(center, place.coordinates);
      if (miles * KILOMETERS_PER_MILE > radius) continue;
      const id = [
        place.name.toLowerCase(),
        place.coordinates.latitude.toFixed(4),
        place.coordinates.longitude.toFixed(4),
      ].join('|');
      places.set(id, { id, place, miles, kind: props.osm_value?.replaceAll('_', ' ') ?? '' });
    }

    const results = [...places.values()].sort((a, b) => a.miles - b.miles);
    this.cache.delete(key);
    if (this.cache.size >= CACHE_LIMIT) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(key, { expires: Date.now() + CACHE_DURATION, places: results });
    return results;
  }
}

function distanceMiles(from: Coordinates, to: Coordinates): number {
  const degrees = Math.PI / 180;
  const lat = (to.latitude - from.latitude) * degrees;
  const lon = (to.longitude - from.longitude) * degrees;
  const haversine =
    Math.sin(lat / 2) ** 2 +
    Math.cos(from.latitude * degrees) * Math.cos(to.latitude * degrees) * Math.sin(lon / 2) ** 2;
  return (2 * 6371.0088 * Math.asin(Math.sqrt(Math.min(1, haversine)))) / KILOMETERS_PER_MILE;
}
