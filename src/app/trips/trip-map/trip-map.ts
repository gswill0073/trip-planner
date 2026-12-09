import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { divIcon, layerGroup, map, marker, polyline, tileLayer } from 'leaflet';
import type { LatLngTuple, Map as LeafletMap } from 'leaflet';
import type { Leg } from '../data/trip.models';
import { mapLegs, visiblePoints } from './trip-map-data';
import {
  DEFAULT_CENTER,
  DEFAULT_ZOOM,
  ROUTE_STYLE,
  STOP_ZOOM,
  TILE_ATTRIBUTION,
  TILE_URL,
} from './trip-map.constants';
import type { MapPoint } from './trip-map.models';

@Component({
  selector: 'app-trip-map',
  templateUrl: './trip-map.html',
  styleUrl: './trip-map.scss',
})
export class TripMap {
  readonly legs = input.required<Leg[]>();
  readonly selectedId = input<string | null>(null);
  readonly stopSelected = output<string>();
  protected readonly tileError = signal(false);
  protected readonly pointsAvailable = computed(() =>
    this.route().some((leg) => leg.points.length > 0),
  );
  private readonly mapHost = viewChild.required<ElementRef<HTMLDivElement>>('mapHost');
  private readonly destroyRef = inject(DestroyRef);
  private readonly ready = signal<LeafletMap | null>(null);
  private readonly routeLayers = layerGroup();
  private readonly markerLayers = layerGroup();
  // Trip activities and prices can change while the displayed route stays the same.
  private readonly route = computed(() => mapLegs(this.legs()), {
    equal: (previous, next) => JSON.stringify(previous) === JSON.stringify(next),
  });

  constructor() {
    afterNextRender(() => this.start());
    effect(() => {
      const currentMap = this.ready();
      const legs = this.route();
      if (!currentMap) return;
      this.routeLayers.clearLayers();
      for (const leg of legs) {
        for (const segment of leg.segments)
          polyline(segment, ROUTE_STYLE[leg.mode]).addTo(this.routeLayers);
      }
    });
    effect(() => {
      const currentMap = this.ready();
      const selected = this.selectedId();
      const legs = this.route();
      if (!currentMap) return;
      const host = currentMap.getContainer();
      const focused = host.ownerDocument.activeElement;
      const focusedStop = host.contains(focused) ? focused?.getAttribute('data-stop-id') : null;
      this.markerLayers.clearLayers();
      for (const point of visiblePoints(legs, selected)) {
        const element = this.drawMarker(point, point.stopId === selected);
        if (focusedStop && point.stopId === focusedStop) element?.focus({ preventScroll: true });
      }
    });
    effect(() => {
      const currentMap = this.ready();
      const selected = this.selectedId();
      const route = this.route();
      if (currentMap)
        untracked(() =>
          this.frameSelection(
            currentMap,
            selected,
            route.flatMap((leg) => leg.points),
          ),
        );
    });
  }

  focusStop(id: string): void {
    const currentMap = this.ready();
    const point = this.route()
      .flatMap((leg) => leg.points)
      .find((point) => point.stopId === id);
    if (currentMap && point) currentMap.setView(point.coordinates, STOP_ZOOM, { animate: false });
  }

  protected showRoute(): void {
    const currentMap = this.ready();
    if (currentMap) this.fitPoints(currentMap);
  }

  private start(): void {
    const element = this.mapHost().nativeElement;
    const currentMap = map(element, { zoomControl: true, scrollWheelZoom: false });
    currentMap.attributionControl.setPrefix(false);
    this.frameSelection(
      currentMap,
      this.selectedId(),
      this.route().flatMap((leg) => leg.points),
    );
    this.routeLayers.addTo(currentMap);
    this.markerLayers.addTo(currentMap);

    let loadedTiles = 0;
    const tiles = tileLayer(TILE_URL, {
      maxZoom: 19,
      attribution: TILE_ATTRIBUTION,
      updateWhenIdle: true,
    });
    tiles.on('loading', () => (loadedTiles = 0));
    tiles.on('tileload', () => {
      loadedTiles++;
      this.tileError.set(false);
    });
    tiles.on('load', () => this.tileError.set(loadedTiles === 0));
    tiles.addTo(currentMap);

    const size = new ResizeObserver(() => currentMap.invalidateSize({ pan: false }));
    size.observe(element);
    this.destroyRef.onDestroy(() => {
      size.disconnect();
      currentMap.remove();
    });
    this.ready.set(currentMap);
  }

  private drawMarker(point: MapPoint, selected: boolean): HTMLElement | undefined {
    const classes = ['waypoint-marker'];
    if (!point.stopId) classes.push('origin');
    if (selected) classes.push('selected');
    const pin = marker(point.coordinates, {
      title: point.name,
      alt: point.name,
      keyboard: !!point.stopId,
      zIndexOffset: selected ? 1000 : 0,
      icon: divIcon({
        className: classes.join(' '),
        html: point.number?.toString() ?? '·',
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      }),
    });
    const stopId = point.stopId;
    pin.addTo(this.markerLayers);
    const element = pin.getElement();
    if (stopId && element) {
      pin.on('click', () => this.stopSelected.emit(stopId));
      element.dataset['stopId'] = stopId;
      element.setAttribute('aria-label', `Stop ${point.number}: ${point.name}`);
      element.setAttribute('aria-pressed', String(selected));
      element.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        if (!event.repeat) this.stopSelected.emit(stopId);
      });
    }
    return element;
  }

  private frameSelection(
    currentMap: LeafletMap,
    selectedId: string | null,
    points: MapPoint[],
  ): void {
    if (selectedId) {
      const point = points.find((item) => item.stopId === selectedId);
      if (point) {
        currentMap.setView(point.coordinates, STOP_ZOOM, { animate: false });
        return;
      }
    }
    const [leg] = this.legs();
    const arrival =
      this.legs().length === 1 && leg.mode === 'flight' ? leg.destination.place.coordinates : null;
    if (arrival) {
      currentMap.setView([arrival.latitude, arrival.longitude], STOP_ZOOM, { animate: false });
    } else {
      this.fitPoints(currentMap);
    }
  }

  private fitPoints(currentMap: LeafletMap): void {
    const coordinates: LatLngTuple[] = visiblePoints(this.route(), null).map(
      (point) => point.coordinates,
    );
    if (coordinates.length > 1) {
      currentMap.fitBounds(coordinates, { padding: [32, 38], maxZoom: STOP_ZOOM, animate: false });
    } else {
      currentMap.setView(
        coordinates[0] ?? DEFAULT_CENTER,
        coordinates.length ? STOP_ZOOM : DEFAULT_ZOOM,
        { animate: false },
      );
    }
  }
}
