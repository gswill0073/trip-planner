import { DatePipe, NgOptimizedImage, NgPlural, NgPluralCase } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TripStore } from '../data/trip-store';
import type { TripFormResult } from '../data/trip.models';
import { stopCount } from '../data/trip-utils';
import { TripForm } from '../trip-form/trip-form';

@Component({
  selector: 'app-trip-list',
  imports: [DatePipe, NgOptimizedImage, NgPlural, NgPluralCase, RouterLink, TripForm],
  templateUrl: './trip-list.html',
  styleUrl: './trip-list.scss',
})
export class TripList {
  private readonly store = inject(TripStore);
  private readonly router = inject(Router);
  protected readonly trips = this.store.trips;
  protected readonly storageError = this.store.storageError;
  protected readonly creating = signal(false);
  protected readonly countStops = stopCount;

  protected create({ details, firstLeg }: TripFormResult): void {
    if (!firstLeg) return;
    const id = this.store.create({ details, firstLeg });
    if (id) {
      this.creating.set(false);
      void this.router.navigate(['/trips', id]);
    }
  }
}
