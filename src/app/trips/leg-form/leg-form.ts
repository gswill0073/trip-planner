import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TRAVEL_OPTIONS } from '../data/trip.constants';
import type { Leg, LegDetails, Place, TravelMode } from '../data/trip.models';
import { placeDraft, readOptionalPlace, readPlace } from '../data/trip-utils';
import { DialogFrame } from '../dialog-frame/dialog-frame';
import { PlaceInput } from '../place-input/place-input';
import { RoutePlaceExplore } from '../route-place-explore/route-place-explore';

@Component({
  selector: 'app-leg-form',
  imports: [FormsModule, DialogFrame, PlaceInput, RoutePlaceExplore],
  templateUrl: './leg-form.html',
  styleUrl: './leg-form.scss',
})
export class LegForm {
  readonly leg = input<Leg>();
  readonly defaultOrigin = input<Place | null>(null);
  readonly saved = output<LegDetails>();
  readonly cancelled = output<void>();
  protected readonly modes = TRAVEL_OPTIONS;
  protected readonly mode = linkedSignal<TravelMode>(() => this.leg()?.mode ?? 'drive');
  protected readonly origin = linkedSignal(() =>
    placeDraft(this.leg() ? this.leg()!.origin : this.defaultOrigin()),
  );
  protected readonly destination = linkedSignal(() =>
    placeDraft(this.leg()?.destination.place ?? null),
  );
  protected readonly departure = linkedSignal(() => this.leg()?.departure ?? '');
  protected readonly arrival = linkedSignal(() => this.leg()?.arrival ?? '');
  protected readonly flightNumber = linkedSignal(() => this.leg()?.flightNumber ?? '');
  protected readonly error = signal('');
  protected readonly exploring = signal(false);
  protected readonly exploreAreas = computed(() => {
    try {
      const origin = readOptionalPlace(this.origin());
      return origin ? [origin] : [];
    } catch {
      return [];
    }
  });

  protected save(): void {
    this.error.set('');
    try {
      const mode = this.mode();
      this.saved.emit({
        mode,
        origin: readOptionalPlace(this.origin()),
        destination: readPlace(this.destination()),
        departure: this.departure(),
        arrival: this.arrival(),
        flightNumber: mode === 'flight' ? this.flightNumber().trim() : '',
      });
    } catch (error) {
      this.error.set((error as Error).message);
    }
  }
}
