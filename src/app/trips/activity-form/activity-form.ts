import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CURRENCIES } from '../data/trip.constants';
import type { Activity, ActivityDetails, ActivityVenue, Stop } from '../data/trip.models';
import { validWebUrl } from '../data/trip-utils';
import { DialogFrame } from '../dialog-frame/dialog-frame';
import { PlaceAutocomplete } from '../place-search/place-autocomplete';
import type { PlaceSuggestion } from '../place-search/place-search';
import { isAllowedAmount } from '../trip-budget/trip-budget-data';

@Component({
  selector: 'app-activity-form',
  imports: [FormsModule, DialogFrame, PlaceAutocomplete],
  templateUrl: './activity-form.html',
  styleUrl: './activity-form.scss',
})
export class ActivityForm {
  readonly activity = input<Activity>();
  readonly venue = input<ActivityVenue>();
  readonly stop = input.required<Stop>();
  readonly defaultCurrency = input('USD');
  readonly saved = output<ActivityDetails>();
  readonly cancelled = output<void>();
  protected readonly currencies = CURRENCIES;
  protected readonly error = signal('');
  protected readonly draft = linkedSignal<ActivityDetails>(() => {
    const activity = this.activity();
    const venue = this.venue();
    return {
      name: activity?.name ?? venue?.name ?? '',
      location: activity?.location ?? venue?.location.slice(0, 150) ?? '',
      coordinates: activity?.coordinates ?? venue?.coordinates ?? null,
      ...(activity?.hike ? { hike: activity.hike } : {}),
      date:
        activity?.date ??
        (this.stop().arrivalDate === this.stop().departureDate ? this.stop().arrivalDate : ''),
      startTime: activity?.startTime ?? '',
      durationMinutes: activity?.durationMinutes ?? null,
      notes: activity?.notes ?? '',
      cost: activity?.cost ?? null,
      currency: activity?.currency ?? this.defaultCurrency(),
      reservationDetails: activity?.reservationDetails ?? '',
      reservationUrl: activity?.reservationUrl ?? '',
    };
  });

  protected readonly savedActivities = computed(() =>
    this.stop()
      .activities.filter((activity) => activity.id !== this.activity()?.id)
      .map(({ name, location, coordinates }) => ({
        name,
        location,
        timeZone: '',
        coordinates: coordinates ?? null,
      })),
  );
  private autofilledLocation: string | null = null;

  protected changeName(name: string): void {
    const draft = this.draft();
    const nameChanged = name.trim().toLowerCase() !== draft.name.trim().toLowerCase();
    if (nameChanged && this.autofilledLocation === draft.location) {
      this.autofilledLocation = null;
      this.draft.set({ ...draft, name, location: '', coordinates: null });
      return;
    }
    this.update('name', name);
  }

  protected selectActivity(place: PlaceSuggestion): void {
    const location = place.location.slice(0, 150);
    this.autofilledLocation = location;
    this.draft.update((draft) => ({
      ...draft,
      name: place.name,
      location,
      coordinates: place.coordinates,
    }));
  }

  protected changeLocation(location: string): void {
    this.autofilledLocation = null;
    this.draft.update((draft) => ({ ...draft, location, coordinates: null }));
  }

  protected update<K extends keyof ActivityDetails>(field: K, value: ActivityDetails[K]): void {
    this.draft.update((draft) => ({ ...draft, [field]: value }));
  }

  protected save(): void {
    const draft = this.draft();
    const name = draft.name.trim();
    const reservationUrl = draft.reservationUrl.trim();
    if (!name) {
      this.error.set('Enter an activity name.');
      return;
    }
    if (!validWebUrl(reservationUrl)) {
      this.error.set('Enter a reservation link that starts with https:// or http://.');
      return;
    }
    const existing = this.activity();
    if (
      draft.cost !== null &&
      (draft.cost !== existing?.cost || draft.currency !== existing?.currency) &&
      !isAllowedAmount(draft.cost, draft.currency)
    ) {
      this.error.set('Enter a valid activity cost for the selected currency.');
      return;
    }
    this.error.set('');
    this.saved.emit({
      ...draft,
      name,
      reservationUrl,
      location: draft.location.trim(),
      notes: draft.notes.trim(),
      reservationDetails: draft.reservationDetails.trim(),
    });
  }
}
