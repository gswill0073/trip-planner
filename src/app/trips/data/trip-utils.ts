import type { Leg, LegDetails, Place, PlaceDraft, Stop, StopDetails, Trip } from './trip.models';
import { EMPTY_PLACE_DRAFT } from './trip.constants';

export function legStops(leg: Leg): Stop[] {
  return [...leg.stops, leg.destination];
}

export function stopCount(trip: Trip): number {
  return trip.legs.reduce((total, leg) => total + leg.stops.length + 1, 0);
}

export function makeStop(details: StopDetails): Stop {
  return { ...details, id: crypto.randomUUID(), activities: [] };
}

export function makeLeg({ destination, ...details }: LegDetails): Leg {
  return {
    ...details,
    id: crypto.randomUUID(),
    destination: makeStop({ place: destination, arrivalDate: '', departureDate: '' }),
    stops: [],
  };
}

export function placeDraft(place: Place | null): PlaceDraft {
  if (!place) return { ...EMPTY_PLACE_DRAFT };
  return {
    name: place.name,
    latitude: place.coordinates?.latitude.toString() ?? '',
    longitude: place.coordinates?.longitude.toString() ?? '',
    timeZone: place.timeZone,
  };
}

export function readOptionalPlace(draft: PlaceDraft): Place | null {
  return Object.values(draft).some((value) => value.trim()) ? readPlace(draft) : null;
}

export function readPlace(draft: PlaceDraft): Place {
  const name = draft.name.trim();
  if (!name) throw new Error('Enter a place name.');
  const latitude = Number(draft.latitude);
  const longitude = Number(draft.longitude);
  const hasLatitude = Boolean(draft.latitude.trim());
  const hasLongitude = Boolean(draft.longitude.trim());
  if (
    hasLatitude !== hasLongitude ||
    (hasLatitude &&
      (!Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        Math.abs(latitude) > 90 ||
        Math.abs(longitude) > 180))
  ) {
    throw new Error('Enter both coordinates using latitude −90 to 90 and longitude −180 to 180.');
  }
  const timeZone = draft.timeZone.trim();
  if (timeZone) {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone });
    } catch {
      throw new Error('Choose a valid IANA time zone, such as America/Denver.');
    }
  }
  return { name, timeZone, coordinates: hasLatitude ? { latitude, longitude } : null };
}

export function placesMatch(a: Place, b: Place): boolean {
  if (a.coordinates && b.coordinates) {
    return (
      a.coordinates.latitude === b.coordinates.latitude &&
      a.coordinates.longitude === b.coordinates.longitude
    );
  }
  return a.name.trim().toLowerCase() === b.name.trim().toLowerCase();
}

export function validWebUrl(value: string): boolean {
  if (!value) return true;
  try {
    return ['https:', 'http:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

export function localTime(value: string): string {
  if (!value) return '';
  const [hours, minutes] = value.split(':').map(Number);
  const hour = hours % 12 || 12;
  return `${hour}:${String(minutes).padStart(2, '0')} ${hours >= 12 ? 'PM' : 'AM'}`;
}
