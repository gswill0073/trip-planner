import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TripStore } from '../data/trip-store';
import type { TripFormResult, TravelMode } from '../data/trip.models';
import { GRAND_TETON_HIKING } from '../hiking/hike';
import { TripForm } from '../trip-form/trip-form';
import {
  TRIP_TYPES,
  type DestinationIdea,
  type DestinationRegion,
  type TripType,
} from './destinations';

const SHORTLIST_KEY = 'waypoint.destination-shortlist';
const destinations = TRIP_TYPES.flatMap((type) =>
  type.regions.flatMap(({ destinations }) =>
    destinations.map((idea) => ({ idea, mode: type.mode })),
  ),
);
const destinationIds = new Set(destinations.map(({ idea }) => idea.id));

function readShortlist(): Set<string> {
  const saved: unknown = JSON.parse(localStorage.getItem(SHORTLIST_KEY) ?? '[]');
  if (!Array.isArray(saved)) throw new Error('Invalid shortlist.');
  return new Set(
    saved.filter((id): id is string => typeof id === 'string' && destinationIds.has(id)),
  );
}

@Component({
  selector: 'app-trip-explore',
  imports: [RouterLink, TripForm],
  templateUrl: './trip-explore.html',
  styleUrl: './trip-explore.scss',
})
export class TripExplore {
  private readonly store = inject(TripStore);
  private readonly router = inject(Router);
  protected readonly hikingPath = GRAND_TETON_HIKING;
  protected readonly tripTypes = TRIP_TYPES;
  protected readonly selectedType = signal<TripType>(TRIP_TYPES[0]);
  protected readonly selectedRegion = signal<DestinationRegion>(TRIP_TYPES[0].regions[0]);
  protected readonly viewingShortlist = signal(false);
  protected readonly shortlist = signal<Set<string>>(new Set());
  protected readonly ideas = computed(() =>
    this.viewingShortlist()
      ? destinations.filter(({ idea }) => this.shortlist().has(idea.id))
      : this.selectedRegion().destinations.map((idea) => ({
          idea,
          mode: this.selectedType().mode,
        })),
  );
  protected readonly planning = signal<{ idea: DestinationIdea; mode: TravelMode } | null>(null);
  protected readonly shortlistError = signal('');
  protected readonly storageError = this.store.storageError;

  constructor() {
    try {
      this.shortlist.set(readShortlist());
    } catch {
      this.shortlistError.set('Saved ideas could not be loaded.');
    }
  }

  protected selectType(type: TripType): void {
    this.selectedType.set(type);
    this.selectedRegion.set(type.regions[0]);
    this.viewingShortlist.set(false);
  }

  protected toggleSaved(id: string): void {
    try {
      const next = readShortlist();
      if (next.has(id)) next.delete(id);
      else next.add(id);
      localStorage.setItem(SHORTLIST_KEY, JSON.stringify([...next]));
      this.shortlist.set(next);
      this.shortlistError.set('');
    } catch {
      this.shortlistError.set(
        'The shortlist could not be saved. Check browser storage and try again.',
      );
    }
  }

  protected create({ details, firstLeg }: TripFormResult): void {
    if (!firstLeg) return;
    const id = this.store.create({ details, firstLeg });
    if (id) {
      this.planning.set(null);
      void this.router.navigate(['/trips', id]);
    }
  }
}
