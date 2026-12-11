import { DatePipe } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ActivityForm } from '../activity-form/activity-form';
import type {
  ActivityDetails,
  Leg,
  LegDetails,
  LegMove,
  PendingDeletion,
  StopDetails,
  TripEditor,
  TripFormResult,
} from '../data/trip.models';
import { TripStore } from '../data/trip-store';
import { legStops, makeLeg, makeStop, stopCount } from '../data/trip-utils';
import { DialogFrame } from '../dialog-frame/dialog-frame';
import { Itinerary } from '../itinerary/itinerary';
import { LegForm } from '../leg-form/leg-form';
import { StopDetail } from '../stop-detail/stop-detail';
import { StopForm } from '../stop-form/stop-form';
import { TripBudget } from '../trip-budget/trip-budget';
import { TripForm } from '../trip-form/trip-form';
import { TripMap } from '../trip-map/trip-map';

@Component({
  selector: 'app-trip-workspace',
  imports: [
    ActivityForm,
    DatePipe,
    DialogFrame,
    Itinerary,
    LegForm,
    RouterLink,
    StopDetail,
    StopForm,
    TripBudget,
    TripForm,
    TripMap,
  ],
  templateUrl: './trip-workspace.html',
  styleUrl: './trip-workspace.scss',
})
export class TripWorkspace {
  readonly id = input.required<string>();
  private readonly store = inject(TripStore);
  private readonly injector = inject(Injector);
  private readonly detail = viewChild<ElementRef<HTMLElement>>('detail');
  private readonly map = viewChild(TripMap);
  private readonly mapRegion = viewChild('mapRegion', { read: ElementRef<HTMLElement> });

  protected readonly storageError = this.store.storageError;
  protected readonly trip = computed(() =>
    this.store.trips().find((trip) => trip.id === this.id()),
  );
  protected readonly selectionId = linkedSignal({
    source: this.trip,
    computation: (trip, previous): string | null => {
      const id = previous?.value;
      return id &&
        trip?.id === previous?.source?.id &&
        trip?.legs.some((leg) => legStops(leg).some((stop) => stop.id === id))
        ? id
        : null;
    },
  });
  protected readonly selection = computed(() => {
    const id = this.selectionId();
    for (const leg of this.trip()?.legs ?? []) {
      const stop = legStops(leg).find((stop) => stop.id === id);
      if (stop) return { legId: leg.id, stop, isDestination: stop.id === leg.destination.id };
    }
    return undefined;
  });
  protected readonly lastDestination = computed(
    () => this.trip()?.legs.at(-1)?.destination.place ?? null,
  );
  protected readonly editor = signal<TripEditor | null>(null);
  protected readonly stopLeg = computed(() => {
    const editor = this.editor();
    return editor?.kind === 'stop'
      ? this.trip()?.legs.find((leg) => leg.id === editor.legId)
      : undefined;
  });
  protected readonly deletion = signal<PendingDeletion | null>(null);
  protected readonly status = signal('');
  protected readonly countStops = stopCount;
  protected readonly deletionLabel = computed(() => {
    const deletion = this.deletion();
    switch (deletion?.kind) {
      case 'leg':
        return `the leg to ${deletion.leg.destination.place.name} and its stops and activities`;
      case 'stop':
        return `${deletion.stop.place.name} and its activities`;
      case 'activity':
        return deletion.activity.name;
      default:
        return '';
    }
  });

  protected selectStop(id: string, reveal = false): void {
    if (this.selectionId() === id) this.map()?.focusStop();
    else this.selectionId.set(id);
    if (reveal) {
      afterNextRender(
        () => {
          const detail = this.detail()?.nativeElement;
          const heading = detail?.querySelector('#stop-detail-title');
          if (!heading || !detail || this.selectionId() !== id) return;

          const { top, bottom } = heading.getBoundingClientRect();
          const scrollMargin = Number.parseFloat(getComputedStyle(detail).scrollMarginTop);
          detail.focus({ preventScroll: true });
          if (top < scrollMargin || bottom > window.innerHeight) {
            detail.scrollIntoView({ block: 'start', behavior: 'instant' });
          }
        },
        { injector: this.injector },
      );
    }
  }

  protected isCompactLayout(): boolean {
    return window.matchMedia('(max-width: 800px)').matches;
  }

  protected viewLocalMap(id: string): void {
    this.selectStop(id);
    this.focusMap();
  }

  protected focusMap(): void {
    const region = this.mapRegion()?.nativeElement;
    if (region) this.jumpTo(region);
  }

  protected jumpTo(region: HTMLElement): void {
    region.focus({ preventScroll: true });
    region.scrollIntoView({ block: 'start' });
  }

  protected editLeg(leg: Leg): void {
    this.selectStop(leg.destination.id);
    this.editor.set({ kind: 'leg', leg });
  }

  protected saveTrip({ details }: TripFormResult): void {
    if (this.store.update(this.id(), (trip) => ({ ...trip, ...details }))) this.editor.set(null);
  }

  protected saveLeg(details: LegDetails): void {
    const editor = this.editor();
    if (editor?.kind !== 'leg') return;

    const { destination, ...travel } = details;
    const saved = editor.leg
      ? this.store.updateLeg(this.id(), editor.leg.id, (leg) => ({
          ...leg,
          ...travel,
          destination: { ...leg.destination, place: destination },
        }))
      : this.store.update(this.id(), (trip) => ({
          ...trip,
          legs: [...trip.legs, makeLeg(details)],
        }));

    if (saved) {
      this.editor.set(null);
      if (!editor.leg) {
        const stop = this.trip()?.legs.at(-1)?.destination;
        if (stop) this.selectStop(stop.id);
      }
    }
  }

  protected moveLeg({ id, offset }: LegMove): void {
    if (this.store.moveLeg(this.id(), id, offset)) {
      const index = this.trip()?.legs.findIndex((leg) => leg.id === id) ?? -1;
      if (index >= 0) this.status.set(`Leg moved to position ${index + 1}.`);
    }
  }

  protected saveStop(details: StopDetails): void {
    const editor = this.editor();
    if (editor?.kind !== 'stop') return;

    const stop = editor.stop;
    const newStop = stop ?? makeStop(details);
    const saved = stop
      ? this.store.updateStop(this.id(), editor.legId, stop.id, (current) => ({
          ...current,
          ...details,
        }))
      : this.store.updateLeg(this.id(), editor.legId, (leg) => ({
          ...leg,
          stops: [...leg.stops, newStop],
        }));
    if (saved) {
      this.editor.set(null);
      this.selectStop(newStop.id, !stop && this.isCompactLayout());
    }
  }

  protected saveActivity(details: ActivityDetails): void {
    const editor = this.editor();
    if (editor?.kind !== 'activity') return;
    const id = editor.activity?.id ?? crypto.randomUUID();
    const saved = this.store.updateStop(this.id(), editor.legId, editor.stop.id, (stop) => {
      const updated = { id, ...details };
      return {
        ...stop,
        activities: editor.activity
          ? stop.activities.map((activity) => (activity.id === id ? updated : activity))
          : [...stop.activities, updated],
      };
    });
    if (saved) this.editor.set(null);
  }

  protected confirmDeletion(): void {
    const deletion = this.deletion();
    if (!deletion) return;
    let saved: boolean;
    switch (deletion.kind) {
      case 'leg':
        saved = this.store.update(this.id(), (trip) => ({
          ...trip,
          legs: trip.legs.filter((leg) => leg.id !== deletion.leg.id),
        }));
        break;
      case 'stop':
        saved = this.store.updateLeg(this.id(), deletion.legId, (leg) => ({
          ...leg,
          stops: leg.stops.filter((stop) => stop.id !== deletion.stop.id),
        }));
        break;
      case 'activity':
        saved = this.store.updateStop(this.id(), deletion.legId, deletion.stopId, (stop) => ({
          ...stop,
          activities: stop.activities.filter((activity) => activity.id !== deletion.activity.id),
        }));
        break;
    }
    if (saved) this.deletion.set(null);
  }
}
