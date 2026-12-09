import { Component, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { Stop, StopDetails } from '../data/trip.models';
import { placeDraft, readPlace } from '../data/trip-utils';
import { DialogFrame } from '../dialog-frame/dialog-frame';
import { PlaceInput } from '../place-input/place-input';

@Component({
  selector: 'app-stop-form',
  imports: [FormsModule, DialogFrame, PlaceInput],
  templateUrl: './stop-form.html',
  styleUrl: './stop-form.scss',
})
export class StopForm {
  readonly stop = input<Stop>();
  readonly saved = output<StopDetails>();
  readonly cancelled = output<void>();

  protected readonly place = linkedSignal(() => placeDraft(this.stop()?.place ?? null));
  protected readonly arrivalDate = linkedSignal(() => this.stop()?.arrivalDate ?? '');
  protected readonly departureDate = linkedSignal(() => this.stop()?.departureDate ?? '');
  protected readonly error = signal('');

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
