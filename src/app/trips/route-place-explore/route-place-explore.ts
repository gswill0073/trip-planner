import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { Place, TravelMode } from '../data/trip.models';
import { placesMatch } from '../data/trip-utils';
import { NearbyPlaces } from '../nearby-places/nearby-places';
import { PlaceAutocomplete } from '../place-search/place-autocomplete';
import { TRIP_TYPES } from '../trip-explore/destinations';

@Component({
  selector: 'app-route-place-explore',
  imports: [FormsModule, NearbyPlaces, PlaceAutocomplete],
  templateUrl: './route-place-explore.html',
  styleUrl: './route-place-explore.scss',
})
export class RoutePlaceExplore {
  readonly purpose = input.required<'destination' | 'stop'>();
  readonly routePlaces = input<Place[]>([]);
  readonly mode = input<TravelMode>('drive');
  readonly placeSelected = output<Place>();
  readonly back = output<void>();

  protected readonly view = signal<'nearby' | 'ideas'>('nearby');
  protected readonly mappedAreas = computed(() => {
    const areas: Place[] = [];
    for (const place of this.routePlaces()) {
      if (place.coordinates && !areas.some((area) => placesMatch(area, place))) areas.push(place);
    }
    return areas;
  });
  protected readonly areaIndex = linkedSignal(() => (this.mappedAreas().length ? 0 : -1));
  protected readonly areaQuery = signal('');
  protected readonly customArea = signal<Place | null>(null);
  protected readonly area = computed(
    () => this.mappedAreas()[this.areaIndex()] ?? this.customArea(),
  );
  protected readonly distances = computed(() =>
    this.purpose() === 'destination' ? [15, 25, 50, 100] : [5, 10, 25, 50],
  );
  protected readonly distance = linkedSignal(() => this.distances()[1]);

  protected readonly tripTypes = TRIP_TYPES;
  protected readonly tripType = linkedSignal(
    () => TRIP_TYPES.find(({ mode }) => mode === this.mode()) ?? TRIP_TYPES[0],
  );
  protected readonly region = linkedSignal(() => this.tripType().regions[0]);

  protected changeArea(name: string): void {
    this.areaQuery.set(name);
    this.customArea.set(null);
  }

  protected selectArea(place: Place): void {
    this.areaQuery.set(place.name);
    this.customArea.set(place);
  }
}
