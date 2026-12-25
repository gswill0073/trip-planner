import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { circleMarker, map, polyline, tileLayer } from 'leaflet';
import type { LatLngTuple } from 'leaflet';
import { TILE_ATTRIBUTION, TILE_URL } from '../trip-map/trip-map.constants';
import type { Hike } from './hike';

@Component({
  selector: 'app-hike-map',
  template: `
    <div
      #host
      class="waypoint-map"
      role="region"
      [attr.aria-label]="hike().name + ' route map'"
    ></div>
  `,
  styles: `
    .waypoint-map {
      height: clamp(250px, 45vh, 410px);
      margin-block: 16px;
      background: var(--surface-muted);
      border-radius: 12px;
    }
  `,
})
export class HikeMap {
  readonly hike = input.required<Hike>();
  private readonly host = viewChild.required<ElementRef<HTMLDivElement>>('host');

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const points: LatLngTuple[] = this.hike().route.map(({ latitude, longitude }) => [
        latitude,
        longitude,
      ]);
      const element = this.host().nativeElement;
      const preview = map(element, { scrollWheelZoom: false });
      preview.attributionControl.setPrefix(false);
      tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION, maxZoom: 19 }).addTo(preview);
      const path = polyline(points, { color: '#21805d', weight: 5 }).addTo(preview);
      circleMarker(points[0], { radius: 6, color: '#fff', fillColor: '#21805d', fillOpacity: 1 })
        .bindTooltip('Trailhead')
        .addTo(preview);
      preview.fitBounds(path.getBounds(), { padding: [24, 24], maxZoom: 15 });
      destroy.onDestroy(() => preview.remove());
    });
  }
}
