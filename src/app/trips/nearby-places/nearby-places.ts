import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, output, resource } from '@angular/core';
import type { Stop } from '../data/trip.models';
import type { PlaceSuggestion } from '../place-search/place-search';
import { NEARBY_CATEGORIES, NearbySearch, type NearbyCategory } from './nearby-search';

@Component({
  selector: 'app-nearby-places',
  imports: [DecimalPipe],
  templateUrl: './nearby-places.html',
  styleUrl: './nearby-places.scss',
})
export class NearbyPlaces {
  readonly stop = input.required<Stop>();
  readonly activitySelected = output<PlaceSuggestion>();
  private readonly search = inject(NearbySearch);
  protected readonly categories = NEARBY_CATEGORIES;
  protected readonly category = linkedSignal({
    source: () => this.stop().id,
    computation: (): NearbyCategory | undefined => undefined,
  });
  private readonly center = computed(() => this.stop().place.coordinates);
  protected readonly nearby = resource({
    params: () => {
      const category = this.category();
      const coordinates = this.center();
      return category && coordinates ? { category, coordinates } : undefined;
    },
    loader: ({ params, abortSignal }) =>
      this.search.search(params.category, params.coordinates, abortSignal),
  });
  protected readonly googleMapsUrl = computed(() => {
    const { name, coordinates } = this.stop().place;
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
