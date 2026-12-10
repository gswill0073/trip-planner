import type { MoneyAmount, TripExpense } from '../trip-budget/trip-budget.models';

export type TravelMode = 'drive' | 'flight';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface Place {
  name: string;
  coordinates: Coordinates | null;
  timeZone: string;
}

export interface Activity {
  id: string;
  name: string;
  location: string;
  coordinates?: Coordinates | null;
  hike?: { catalogId: string; sourceUrl: string };
  date: string;
  startTime: string;
  durationMinutes: number | null;
  notes: string;
  cost: number | null;
  currency: string;
  reservationDetails: string;
  reservationUrl: string;
}

export interface Stop {
  id: string;
  place: Place;
  arrivalDate: string;
  departureDate: string;
  activities: Activity[];
}

export interface Leg {
  id: string;
  mode: TravelMode;
  origin: Place | null;
  destination: Stop;
  stops: Stop[];
  departure: string;
  arrival: string;
  flightNumber: string;
}

export interface Trip {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  notes: string;
  legs: Leg[];
  sample?: boolean;
  expenses?: TripExpense[];
  budgetTarget?: MoneyAmount | null;
}

export type TripDetails = Pick<Trip, 'title' | 'startDate' | 'endDate' | 'notes'>;
export type ActivityDetails = Omit<Activity, 'id'>;
export type ActivityVenue = Pick<Place, 'name' | 'coordinates'> & Pick<Activity, 'location'>;
export type LegDetails = Pick<Leg, 'mode' | 'origin' | 'departure' | 'arrival' | 'flightNumber'> & {
  destination: Place;
};
export type StopDetails = Pick<Stop, 'place' | 'arrivalDate' | 'departureDate'>;

export interface TripFormResult {
  details: TripDetails;
  firstLeg?: LegDetails;
}

export interface StorageSnapshot {
  version: 1;
  trips: Trip[];
}

export interface TravelOption {
  value: TravelMode;
  label: string;
  icon: string;
}

export interface PlaceDraft {
  name: string;
  latitude: string;
  longitude: string;
  timeZone: string;
}

export type TripEditor =
  | { kind: 'trip' }
  | { kind: 'leg'; leg?: Leg }
  | { kind: 'stop'; legId: string; stop?: Stop }
  | { kind: 'activity'; legId: string; stop: Stop; activity?: Activity; venue?: ActivityVenue };

export type PendingDeletion =
  | { kind: 'leg'; leg: Leg }
  | { kind: 'stop'; legId: string; stop: Stop }
  | { kind: 'activity'; legId: string; stopId: string; activity: Activity };

export interface LegMove {
  id: string;
  offset: -1 | 1;
}
