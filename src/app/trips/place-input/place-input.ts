import { Component, computed, inject, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EMPTY_PLACE_DRAFT, TIME_ZONES } from '../data/trip.constants';
import type { PlaceDraft } from '../data/trip.models';
import { SAMPLE_PLACES } from '../data/trip-seed';
import { TripStore } from '../data/trip-store';
import { legStops, placeDraft } from '../data/trip-utils';
import { PlaceAutocomplete } from '../place-search/place-autocomplete';
import type { PlaceSuggestion } from '../place-search/place-search';

@Component({
  selector: 'app-place-input',
  imports: [FormsModule, PlaceAutocomplete],
  templateUrl: './place-input.html',
  styleUrl: './place-input.scss',
})
export class PlaceInput {
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly required = input(false);
  readonly draft = model.required<PlaceDraft>();
  protected readonly timeZones = TIME_ZONES;
  private readonly store = inject(TripStore);
  protected readonly savedPlaces = computed(() => {
    const places = new Map<string, PlaceSuggestion>();
    for (const trip of this.store.trips()) {
      for (const leg of trip.legs) {
        for (const place of [leg.origin, ...legStops(leg).map((stop) => stop.place)]) {
          if (!place) continue;
          const { latitude, longitude } = place.coordinates ?? {};
          const key = [place.name.toLowerCase(), latitude, longitude].join('|');
          if (!places.has(key)) places.set(key, { ...place, location: 'Saved in ' + trip.title });
        }
      }
    }
    const savedNames = new Set([...places.values()].map((place) => place.name.toLowerCase()));
    for (const place of SAMPLE_PLACES) {
      const key = place.name.toLowerCase();
      if (!savedNames.has(key)) places.set(key, { ...place, location: 'Built-in example' });
    }
    return [...places.values()];
  });
  private manuallyEditedDetails = false;

  protected changeName(name: string): void {
    const draft = this.draft();
    const sameName = name.trim().toLowerCase() === draft.name.trim().toLowerCase();
    if (!name.trim() && draft.name.trim()) this.manuallyEditedDetails = false;
    const details = sameName || this.manuallyEditedDetails ? draft : EMPTY_PLACE_DRAFT;
    this.draft.set({ ...details, name });
  }

  protected selectPlace(place: PlaceSuggestion): void {
    this.manuallyEditedDetails = false;
    this.draft.set(placeDraft(place));
  }

  protected update(
    field: 'latitude' | 'longitude' | 'timeZone',
    value: string | number | null,
  ): void {
    this.manuallyEditedDetails = true;
    this.draft.update((draft) => ({ ...draft, [field]: value?.toString() ?? '' }));
  }
}
