import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import type { Activity, Stop } from '../data/trip.models';
import { localTime, validWebUrl } from '../data/trip-utils';
import { NearbyPlaces } from '../nearby-places/nearby-places';
import type { PlaceSuggestion } from '../place-search/place-search';

@Component({
  selector: 'app-stop-detail',
  imports: [CurrencyPipe, DatePipe, NearbyPlaces],
  templateUrl: './stop-detail.html',
  styleUrl: './stop-detail.scss',
})
export class StopDetail {
  readonly stop = input<Stop>();
  readonly isDestination = input(false);
  readonly edited = output<void>();
  readonly mapRequested = output<void>();
  readonly removed = output<void>();
  readonly activityAdded = output<PlaceSuggestion | undefined>();
  readonly activityEdited = output<Activity>();
  readonly activityRemoved = output<Activity>();
  protected readonly activities = computed(() =>
    [...(this.stop()?.activities ?? [])].sort(
      (a, b) =>
        (a.date || '9999').localeCompare(b.date || '9999') ||
        (a.startTime || '99:99').localeCompare(b.startTime || '99:99'),
    ),
  );
  protected readonly localTime = localTime;
  protected readonly validWebUrl = validWebUrl;
}
