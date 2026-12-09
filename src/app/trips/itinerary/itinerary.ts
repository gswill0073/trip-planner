import { DatePipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import type { Leg, LegMove } from '../data/trip.models';
import { legStops, localTime, placesMatch } from '../data/trip-utils';

@Component({
  selector: 'app-itinerary',
  imports: [DatePipe],
  templateUrl: './itinerary.html',
  styleUrl: './itinerary.scss',
})
export class Itinerary {
  readonly legs = input.required<Leg[]>();
  readonly selectedId = input<string | null>(null);
  readonly legAdded = output<void>();
  readonly legEdited = output<Leg>();
  readonly legRemoved = output<Leg>();
  readonly legMoved = output<LegMove>();
  readonly stopAdded = output<string>();
  readonly stopSelected = output<string>();
  protected readonly stops = legStops;
  protected readonly localTime = localTime;
  protected readonly gaps = computed(() =>
    this.legs().map((leg, index, legs) => {
      if (index === 0 || !leg.origin) return false;
      return !placesMatch(legs[index - 1].destination.place, leg.origin);
    }),
  );
}
