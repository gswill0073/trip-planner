import { Component, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TIME_ZONES } from '../data/trip.constants';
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

  protected changeName(name: string): void {
    const match = this.suggestions.find(
      (place) => place.name.toLowerCase() === name.trim().toLowerCase(),
    );
    if (match) {
      this.draft.set({ ...placeDraft(match), name });
    } else {
      const wasSuggestion = this.suggestions.some(
        (place) => place.name.toLowerCase() === this.draft().name.trim().toLowerCase(),
      );
      this.draft.update((draft) =>
        wasSuggestion ? { name, latitude: '', longitude: '', timeZone: '' } : { ...draft, name },
      );
    }
  }

  protected update(
    field: 'latitude' | 'longitude' | 'timeZone',
    value: string | number | null,
  ): void {
    this.draft.update((draft) => ({ ...draft, [field]: value?.toString() ?? '' }));
  }
}
