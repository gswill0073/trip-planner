import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { Trip } from '../data/trip.models';
import { TripStore } from '../data/trip-store';
import { legStops } from '../data/trip-utils';
import { DialogFrame } from '../dialog-frame/dialog-frame';
import type { Hike } from './hike';

@Component({
  selector: 'app-add-hike',
  imports: [DialogFrame, FormsModule],
  template: `
    <app-dialog-frame [heading]="'Add ' + hike().name" (dismissed)="cancelled.emit()">
      @if (trips().length) {
        <form (ngSubmit)="save()">
          <div class="field">
            <label for="hike-trip">Trip</label>
            <select
              id="hike-trip"
              name="trip"
              [ngModel]="tripId()"
              (ngModelChange)="chooseTrip($event)"
              required
            >
              <option value="">Choose a trip</option>
              @for (trip of trips(); track trip.id) {
                <option [value]="trip.id">{{ trip.title }}</option>
              }
            </select>
          </div>
          <div class="field">
            <label for="hike-stop">Stop</label>
            <select
              id="hike-stop"
              name="stop"
              [ngModel]="stopId()"
              (ngModelChange)="stopId.set($event)"
              [disabled]="!tripId()"
              required
            >
              <option value="">Choose a stop</option>
              @for (option of stops(); track option.stop.id) {
                <option [value]="option.stop.id">{{ option.stop.place.name }}</option>
              }
            </select>
          </div>
          @if (duplicate()) {
            <p class="notice" role="status">This hike is already on the selected stop.</p>
          }
          <div class="dialog-actions">
            <button class="button secondary" type="button" (click)="cancelled.emit()">
              Cancel
            </button>
            <button class="button primary" type="submit" [disabled]="!stopId() || duplicate()">
              Add hike
            </button>
          </div>
        </form>
      } @else {
        <p class="notice">Create a trip with a stop before adding this hike.</p>
      }
    </app-dialog-frame>
  `,
  styles: `
    form,
    .field {
      display: grid;
      gap: 8px;
    }
    form {
      gap: 16px;
    }
    .dialog-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 10px;
    }
  `,
})
export class AddHike {
  readonly hike = input.required<Hike>();
  readonly added = output<Trip>();
  readonly cancelled = output<void>();

  private readonly store = inject(TripStore);
  protected readonly trips = computed(() => this.store.trips().filter((trip) => trip.legs.length));
  protected readonly tripId = signal('');
  protected readonly stopId = signal('');
  private readonly trip = computed(() => this.trips().find((trip) => trip.id === this.tripId()));
  protected readonly stops = computed(
    () =>
      this.trip()?.legs.flatMap((leg) => legStops(leg).map((stop) => ({ legId: leg.id, stop }))) ??
      [],
  );
  private readonly selected = computed(() =>
    this.stops().find(({ stop }) => stop.id === this.stopId()),
  );
  protected readonly duplicate = computed(() =>
    this.selected()?.stop.activities.some(
      (activity) => activity.hike?.catalogId === this.hike().id,
    ),
  );

  protected chooseTrip(id: string): void {
    this.tripId.set(id);
    const stops = this.stops();
    const park = stops.find(({ stop }) => /grand teton/i.test(stop.place.name));
    this.stopId.set(park?.stop.id ?? (stops.length === 1 ? stops[0].stop.id : ''));
  }

  protected save(): void {
    const trip = this.trip();
    const selected = this.selected();
    if (!trip || !selected || this.duplicate()) return;
    const hike = this.hike();
    const { legId, stop } = selected;
    const saved = this.store.updateStop(trip.id, legId, stop.id, (current) => ({
      ...current,
      activities: [
        ...current.activities,
        {
          id: crypto.randomUUID(),
          name: hike.name,
          location: hike.trailhead,
          coordinates: hike.route[0],
          date: current.arrivalDate === current.departureDate ? current.arrivalDate : '',
          startTime: '',
          durationMinutes: null,
          notes: `${hike.miles} mi loop`,
          cost: null,
          currency: trip.budgetTarget?.currency ?? 'USD',
          reservationDetails: '',
          reservationUrl: '',
          hike: { catalogId: hike.id, sourceUrl: hike.sourceUrl },
        },
      ],
    }));
    if (saved) this.added.emit(trip);
  }
}
