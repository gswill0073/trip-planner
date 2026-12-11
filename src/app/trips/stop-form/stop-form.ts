import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { Leg, Place, Stop, StopDetails } from '../data/trip.models';
import { placeDraft, readPlace } from '../data/trip-utils';
import { DialogFrame } from '../dialog-frame/dialog-frame';
import { PlaceInput } from '../place-input/place-input';
import { RoutePlaceExplore } from '../route-place-explore/route-place-explore';

@Component({
  selector: 'app-stop-form',
  imports: [FormsModule, DialogFrame, PlaceInput, RoutePlaceExplore],
  templateUrl: './stop-form.html',
  styleUrl: './stop-form.scss',
})
export class StopForm {
  readonly stop = input<Stop>();
  readonly leg = input<Leg>();
  readonly saved = output<StopDetails>();
  readonly cancelled = output<void>();

  protected readonly place = linkedSignal(() => placeDraft(this.stop()?.place ?? null));
  protected readonly arrivalDate = linkedSignal(() => this.stop()?.arrivalDate ?? '');
  protected readonly departureDate = linkedSignal(() => this.stop()?.departureDate ?? '');
  protected readonly error = signal('');
  protected readonly exploring = signal(false);
  protected readonly exploreAreas = computed(() => {
    const leg = this.leg();
    if (!leg) return [];
    return [
      ...leg.stops.map(({ place }) => place).reverse(),
      leg.origin,
      leg.destination.place,
    ].filter((place): place is Place => place !== null);
  });

  protected save(): void {
    this.error.set('');
    try {
      const arrivalDate = this.arrivalDate();
      const departureDate = this.departureDate();
      if (arrivalDate && departureDate && arrivalDate > departureDate) {
        throw new Error('Departure must be on or after arrival.');
      }
      this.saved.emit({ place: readPlace(this.place()), arrivalDate, departureDate });
    } catch (error) {
      this.error.set((error as Error).message);
    }
  }
}
