import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, output, resource } from '@angular/core';
import type { Place } from '../data/trip.models';
import { placesMatch } from '../data/trip-utils';
import type { PlaceSuggestion } from '../place-search/place-search';
import { DESTINATION_CATEGORIES, NEARBY_CATEGORIES, NearbySearch } from './nearby-search';

@Component({
  selector: 'app-nearby-places',
  imports: [DecimalPipe],
  templateUrl: './nearby-places.html',
  styleUrl: './nearby-places.scss',
})
export class NearbyPlaces {
  readonly area = input.required<Place>();
  readonly purpose = input<'activity' | 'destination' | 'stop'>('activity');
  readonly radiusMiles = input<number>();
  readonly placeSelected = output<PlaceSuggestion>();
  private readonly search = inject(NearbySearch);
  protected readonly categories = computed(() =>
    this.purpose() === 'destination' ? DESTINATION_CATEGORIES : NEARBY_CATEGORIES,
  );
  protected readonly category = linkedSignal({
    source: () => (this.purpose() === 'activity' ? this.area() : this.purpose()),
    computation: (context) => (context === 'destination' ? this.categories()[0] : undefined),
  });
  protected readonly nearby = resource({
    params: () => {
      const category = this.category();
      const coordinates = this.area().coordinates;
      return category && coordinates
        ? { category, coordinates, radius: this.radiusMiles() }
        : undefined;
    },
    loader: ({ params, abortSignal }) =>
      this.search.search(params.category, params.coordinates, abortSignal, params.radius),
  });
  protected readonly results = computed(() => {
    if (!this.nearby.hasValue()) return [];
    const results = this.nearby.value();
    if (this.purpose() === 'activity') return results;
    const area = this.area();
    return results.filter(
      ({ place }) =>
        place.name.toLowerCase() !== area.name.toLowerCase() && !placesMatch(area, place),
    );
  });
  protected readonly googleMapsUrl = computed(() => {
    const { name, coordinates } = this.area();
    const area = coordinates
      ? `${name} (${coordinates.latitude.toFixed(4)}, ${coordinates.longitude.toFixed(4)})`
      : name;
    const type = this.category()?.mapQuery ?? 'things to do';
    return (
      'https://www.google.com/maps/search/?' +
      new URLSearchParams({ api: '1', query: `${type} near ${area}` })
    );
  });
}
