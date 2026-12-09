import { Injectable, signal } from '@angular/core';
import { TRIP_STORAGE_KEY } from './trip.constants';
import type { Leg, LegDetails, Stop, StorageSnapshot, Trip, TripFormResult } from './trip.models';
import { SAMPLE_TRIP } from './trip-seed';
import { parseSnapshot } from './trip-storage';
import { makeLeg } from './trip-utils';

@Injectable({ providedIn: 'root' })
export class TripStore {
  private readonly records = signal<Trip[]>([]);
  private initialized = false;
  private loadedSnapshot: string | null = null;
  readonly trips = this.records.asReadonly();
  readonly storageError = signal('');

  constructor() {
    this.load();
  }

  create({ details, firstLeg }: TripFormResult & { firstLeg: LegDetails }): string | null {
    const id = crypto.randomUUID();
    const trip: Trip = { ...details, id, legs: [makeLeg(firstLeg)] };
    return this.save([trip, ...this.records()]) ? id : null;
  }

  update(tripId: string, change: (trip: Trip) => Trip): boolean {
    return this.save(this.records().map((trip) => (trip.id === tripId ? change(trip) : trip)));
  }

  updateLeg(tripId: string, legId: string, change: (leg: Leg) => Leg): boolean {
    return this.update(tripId, (trip) => ({
      ...trip,
      legs: trip.legs.map((leg) => (leg.id === legId ? change(leg) : leg)),
    }));
  }

  updateStop(tripId: string, legId: string, stopId: string, change: (stop: Stop) => Stop): boolean {
    return this.updateLeg(tripId, legId, (leg) => ({
      ...leg,
      destination: leg.destination.id === stopId ? change(leg.destination) : leg.destination,
      stops: leg.stops.map((stop) => (stop.id === stopId ? change(stop) : stop)),
    }));
  }

  moveLeg(tripId: string, legId: string, offset: -1 | 1): boolean {
    return this.update(tripId, (trip) => {
      const legs = [...trip.legs];
      const index = legs.findIndex((leg) => leg.id === legId);
      const target = index + offset;
      if (index < 0 || target < 0 || target >= legs.length) return trip;
      [legs[index], legs[target]] = [legs[target], legs[index]];
      return { ...trip, legs };
    });
  }

  private load(): void {
    try {
      const raw = localStorage.getItem(TRIP_STORAGE_KEY);
      this.records.set(raw === null ? [SAMPLE_TRIP] : parseSnapshot(raw).trips);
      this.loadedSnapshot = raw;
      this.initialized = true;
    } catch {
      this.initialized = false;
      this.storageError.set(
        'Saved trips could not be read. Reload after checking browser storage.',
      );
    }
  }

  private save(trips: Trip[]): boolean {
    if (!this.initialized) return false;
    try {
      if (localStorage.getItem(TRIP_STORAGE_KEY) !== this.loadedSnapshot) {
        this.load();
        if (this.initialized)
          this.storageError.set(
            'Trips changed in another tab. Review the latest version before saving again.',
          );
        return false;
      }
      const snapshot: StorageSnapshot = { version: 1, trips };
      const raw = JSON.stringify(snapshot);
      localStorage.setItem(TRIP_STORAGE_KEY, raw);
      this.loadedSnapshot = raw;
      this.records.set(trips);
      this.storageError.set('');
      return true;
    } catch {
      this.storageError.set('Changes could not be saved. Check browser storage and try again.');
      return false;
    }
  }
}
