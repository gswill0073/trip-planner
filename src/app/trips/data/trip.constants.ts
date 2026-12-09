import type { PlaceDraft, TravelOption } from './trip.models';

export const TRIP_STORAGE_KEY = 'waypoint.trips.v1';

export const TRAVEL_OPTIONS: readonly TravelOption[] = [
  { value: 'flight', label: 'Flight', icon: 'icon-plane' },
  { value: 'drive', label: 'Drive', icon: 'icon-car-front' },
];

export const EMPTY_PLACE_DRAFT: PlaceDraft = {
  name: '',
  latitude: '',
  longitude: '',
  timeZone: '',
};

export const TIME_ZONES = Intl.supportedValuesOf('timeZone');
export const CURRENCIES = ['USD', 'CAD', 'EUR', 'GBP', 'AUD', 'JPY'];
