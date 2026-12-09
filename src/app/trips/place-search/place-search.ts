import { Injectable } from '@angular/core';
import type { Coordinates, Place } from '../data/trip.models';

const PHOTON_URL = 'https://photon.komoot.io/api/';
const RESULT_LIMIT = 5;
const CACHE_LIMIT = 40;

export interface PlaceSuggestion extends Place {
  location: string;
}

interface PhotonFeature {
  geometry?: { type?: string; coordinates?: number[] };
  properties?: {
    name?: string;
    street?: string;
    housenumber?: string;
    district?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
  };
}

@Injectable({ providedIn: 'root' })
export class PlaceSearch {
  private readonly cache = new Map<string, PlaceSuggestion[]>();

  async search(
    query: string,
    nearby: Coordinates | null,
    signal: AbortSignal,
  ): Promise<PlaceSuggestion[]> {
    const url = new URL(PHOTON_URL);
    url.searchParams.set('q', query);
    url.searchParams.set('limit', String(RESULT_LIMIT + 3));
    if (nearby) {
      url.searchParams.set('lat', String(nearby.latitude));
      url.searchParams.set('lon', String(nearby.longitude));
      url.searchParams.set('zoom', '12');
    }

    const key = url.toString();
    const cached = this.cache.get(key);
    if (cached) return cached;

    const response = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    if (!response.ok) throw new Error('Place search is unavailable.');

    const data: { features: PhotonFeature[] } = await response.json();
    const suggestions = new Map<string, PlaceSuggestion>();
    for (const feature of data.features) {
      const suggestion = toSuggestion(feature);
      if (!suggestion) continue;
      const label = `${suggestion.name}|${suggestion.location}`.toLowerCase();
      if (!suggestions.has(label)) suggestions.set(label, suggestion);
      if (suggestions.size === RESULT_LIMIT) break;
    }

    const results = [...suggestions.values()];
    if (this.cache.size >= CACHE_LIMIT) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(key, results);
    return results;
  }
}

function toSuggestion({ geometry, properties }: PhotonFeature): PlaceSuggestion | null {
  const [longitude, latitude] = geometry?.coordinates ?? [];
  if (
    geometry?.type !== 'Point' ||
    !properties ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  ) {
    return null;
  }

  const streetAddress = [properties.housenumber, properties.street].filter(Boolean).join(' ');
  const name = (properties.name || streetAddress).trim().slice(0, 100);
  if (!name) return null;
  const parts = [
    properties.housenumber ? streetAddress : '',
    properties.district,
    properties.city || properties.county,
    properties.state,
    properties.country,
  ];
  const seen = new Set([name.toLowerCase()]);
  const location = parts
    .filter((part) => {
      if (!part || seen.has(part.toLowerCase())) return false;
      seen.add(part.toLowerCase());
      return true;
    })
    .join(', ');

  return { name, location, coordinates: { latitude, longitude }, timeZone: '' };
}
