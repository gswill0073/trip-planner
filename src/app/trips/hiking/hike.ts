import type { Coordinates } from '../data/trip.models';

export const GRAND_TETON_HIKING = '/explore/grand-teton/hiking';

export interface Hike {
  id: string;
  name: string;
  trailhead: string;
  miles: number;
  sourceUrl: string;
  geometrySourceUrl: string;
  lastChecked: string;
  route: Coordinates[];
}

export interface HarvestJob {
  id: string;
  phase: 'queued' | 'fetching' | 'validating' | 'publishing' | 'complete' | 'partial' | 'failed';
  message: string;
  retryAt: number;
}

export function jobActive(job: HarvestJob | null): boolean {
  return !!job && ['queued', 'fetching', 'validating', 'publishing'].includes(job.phase);
}
