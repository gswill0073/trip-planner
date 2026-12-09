import { TestBed } from '@angular/core/testing';
import { TRIP_STORAGE_KEY } from './trip.constants';
import { TripStore } from './trip-store';

describe('TripStore', () => {
  beforeEach(() => localStorage.removeItem(TRIP_STORAGE_KEY));
  afterEach(() => localStorage.removeItem(TRIP_STORAGE_KEY));

  it('moves and persists a whole leg with its stop activities', () => {
    const store = TestBed.inject(TripStore);
    const trip = store.trips()[0];
    const parks = trip.legs[2];

    expect(store.moveLeg(trip.id, parks.id, -1)).toBe(true);
    expect(store.trips()[0].legs[1]).toBe(parks);

    TestBed.resetTestingModule();
    const restored = TestBed.inject(TripStore).trips()[0];
    expect(restored.legs[1].stops[0].activities[0].name).toBe('Jenny Lake shoreline walk');
    expect(restored.legs[1].destination.id).toBe(parks.destination.id);
  });

  it('leaves unreadable saved data untouched', () => {
    const badSnapshot = '{"version":1,"trips":[{"id":"broken","legs":[{}]}]}';
    localStorage.setItem(TRIP_STORAGE_KEY, badSnapshot);
    const store = TestBed.inject(TripStore);

    expect(store.storageError()).toContain('could not be read');
    expect(store.update('broken', (trip) => trip)).toBe(false);
    expect(localStorage.getItem(TRIP_STORAGE_KEY)).toBe(badSnapshot);
  });

  it('does not silently overwrite a save made by another tab', () => {
    const firstTab = new TripStore();
    const secondTab = new TripStore();
    const id = firstTab.trips()[0].id;

    expect(firstTab.update(id, (trip) => ({ ...trip, title: 'Saved elsewhere' }))).toBe(true);
    expect(secondTab.update(id, (trip) => ({ ...trip, notes: 'Unsaved' }))).toBe(false);
    expect(secondTab.trips()[0].title).toBe('Saved elsewhere');
    expect(secondTab.storageError()).toContain('another tab');
  });
});
