import { Component, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EMPTY_PLACE_DRAFT, TRAVEL_OPTIONS } from '../data/trip.constants';
import type { Place, TravelMode, Trip, TripFormResult } from '../data/trip.models';
import { placeDraft, readOptionalPlace, readPlace } from '../data/trip-utils';
import { DialogFrame } from '../dialog-frame/dialog-frame';
import { PlaceInput } from '../place-input/place-input';

@Component({
  selector: 'app-trip-form',
  imports: [FormsModule, DialogFrame, PlaceInput],
  templateUrl: './trip-form.html',
  styleUrl: './trip-form.scss',
})
export class TripForm {
  readonly trip = input<Trip>();
  readonly suggestedDestination = input<Place>();
  readonly suggestedMode = input<TravelMode>('drive');
  readonly saved = output<TripFormResult>();
  readonly cancelled = output<void>();
  protected readonly modes = TRAVEL_OPTIONS;

  protected readonly title = linkedSignal(
    () => this.trip()?.title ?? this.suggestedDestination()?.name ?? '',
  );
  protected readonly startDate = linkedSignal(() => this.trip()?.startDate ?? '');
  protected readonly endDate = linkedSignal(() => this.trip()?.endDate ?? '');
  protected readonly notes = linkedSignal(() => this.trip()?.notes ?? '');
  protected readonly mode = linkedSignal(() => this.suggestedMode());
  protected readonly origin = signal({ ...EMPTY_PLACE_DRAFT });
  protected readonly destination = linkedSignal(() =>
    placeDraft(this.suggestedDestination() ?? null),
  );
  protected readonly error = signal('');

  protected save(): void {
    this.error.set('');
    const details = {
      title: this.title().trim(),
      startDate: this.startDate(),
      endDate: this.endDate(),
      notes: this.notes().trim(),
    };
    try {
      if (!details.title) throw new Error('Enter a trip name.');
      if (details.startDate && details.endDate && details.startDate > details.endDate) {
        throw new Error('The trip end date must be on or after its start date.');
      }
      this.saved.emit(
        this.trip()
          ? { details }
          : {
              details,
              firstLeg: {
                mode: this.mode(),
                origin: readOptionalPlace(this.origin()),
                destination: readPlace(this.destination()),
                departure: '',
                arrival: '',
                flightNumber: '',
              },
            },
      );
    } catch (error) {
      this.error.set((error as Error).message);
    }
  }
}
