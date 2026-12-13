export interface Point {
  latitude: number;
  longitude: number;
}

export interface SourceSegment {
  geometryId: string;
  objectId: number;
  featureId: string | null;
}

export interface Hike {
  id: string;
  name: string;
  trailhead: string;
  miles: number;
  sourceUrl: string;
  geometrySourceUrl: string;
  lastChecked: string;
  sourceSegments: SourceSegment[];
  route: Point[];
}

export interface RouteDefinition {
  id: string;
  name: string;
  trailhead: string;
  miles: number;
  sourceUrl: string;
  start: Point;
  approach: readonly string[];
  loop: readonly string[];
}

export type ActivePhase = 'queued' | 'fetching' | 'validating' | 'publishing';
export type JobPhase = ActivePhase | 'complete' | 'partial' | 'failed';

export interface HarvestJob {
  id: string;
  phase: JobPhase;
  message: string;
  retryAt: number;
}
