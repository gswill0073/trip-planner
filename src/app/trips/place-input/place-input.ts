import { Component, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EMPTY_PLACE_DRAFT, TIME_ZONES } from '../data/trip.constants';
import type { PlaceDraft } from '../data/trip.models';
import { SAMPLE_PLACES } from '../data/trip-seed';
import { placeDraft } from '../data/trip-utils';

@Component({
  selector: 'app-place-input',
  imports: [FormsModule],
  templateUrl: './place-input.html',
  styleUrl: './place-input.scss',
})
export class PlaceInput {
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly required = input(false);
  readonly draft = model.required<PlaceDraft>();
  protected readonly suggestions = SAMPLE_PLACES;
  protected readonly timeZones = TIME_ZONES;
  private autofilledName: string | null = null;

  protected changeName(name: string): void {
    const draft = this.draft();
    if (name === draft.name) return;
    if (name.trim().toLowerCase() === draft.name.trim().toLowerCase()) {
      if (this.autofilledName === draft.name) this.autofilledName = name;
      this.draft.set({ ...draft, name });
      return;
    }
    const match = this.suggestions.find(
      (place) => place.name.toLowerCase() === name.trim().toLowerCase(),
    );
    if (match) {
      this.autofilledName = name;
      this.draft.set({ ...placeDraft(match), name });
      return;
    }
    const keep = this.autofilledName === draft.name ? EMPTY_PLACE_DRAFT : draft;
    this.autofilledName = null;
    this.draft.set({ ...keep, name });
  }

  protected update(
    field: 'latitude' | 'longitude' | 'timeZone',
    value: string | number | null,
  ): void {
    this.autofilledName = null;
    this.draft.update((draft) => ({ ...draft, [field]: value?.toString() ?? '' }));
  }
}
