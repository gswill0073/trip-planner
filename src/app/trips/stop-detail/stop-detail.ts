import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import type { Activity, Stop } from '../data/trip.models';
import { localTime, validWebUrl } from '../data/trip-utils';

@Component({
  selector: 'app-stop-detail',
  imports: [CurrencyPipe, DatePipe],
  templateUrl: './stop-detail.html',
  styleUrl: './stop-detail.scss',
})
export class StopDetail {
  readonly stop = input<Stop>();
  readonly isDestination = input(false);
  readonly edited = output<void>();
  readonly removed = output<void>();
  readonly activityAdded = output<void>();
  readonly activityEdited = output<Activity>();
  readonly activityRemoved = output<Activity>();
  protected readonly activities = computed(() =>
    [...(this.stop()?.activities ?? [])].sort(
      (a, b) =>
        (a.date || '9999').localeCompare(b.date || '9999') ||
        (a.startTime || '99:99').localeCompare(b.startTime || '99:99'),
    ),
  );
  protected readonly exploreUrl = computed(() => {
    const place = this.stop()?.place;
    if (!place) return '';
    const location = place.coordinates
      ? `${place.name} (${place.coordinates.latitude.toFixed(4)}, ${place.coordinates.longitude.toFixed(4)})`
      : place.name;
    const query = new URLSearchParams({
      api: '1',
      query: 'Top-rated things to do near ' + location,
    });
    return 'https://www.google.com/maps/search/?' + query;
  });
  protected readonly localTime = localTime;
  protected readonly validWebUrl = validWebUrl;
}
