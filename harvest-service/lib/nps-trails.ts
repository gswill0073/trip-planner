import { ROUTES } from './grand-teton';
import type { Hike, Point, RouteDefinition, SourceSegment } from './models';

const LAYER =
  'https://mapservices.nps.gov/arcgis/rest/services/NationalDatasets/NPS_Public_Trails_Geographic/FeatureServer/0';
const JOIN_TOLERANCE_METERS = 2;
const MAX_RESPONSE_BYTES = 2_000_000;

interface TrailFeature {
  objectId: number;
  featureId: string | null;
  available: boolean;
  paths: unknown;
}

export async function fetchTrailFeatures(): Promise<Record<string, TrailFeature>> {
  const ids = [...new Set(ROUTES.flatMap((route) => [...route.approach, ...route.loop]))];
  const query = new URL(LAYER + '/query');
  query.search = new URLSearchParams({
    f: 'json',
    outSR: '4326',
    returnGeometry: 'true',
    outFields: 'OBJECTID,GEOMETRYID,FEATUREID,TRLSTATUS,OPENTOPUBLIC',
    where:
      "UNITCODE='GRTE' AND GEOMETRYID IN (" +
      ids.map((id) => "'{" + id.toUpperCase() + "}'").join(',') +
      ')',
  }).toString();

  const response = await fetch(query, {
    cache: 'no-store',
    headers: { 'User-Agent': 'Waypoint-Trip-Planner/0.1' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new Error('Unexpected NPS response (HTTP ' + response.status + ').');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let text = '';
  try {
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      bytes += chunk.value.byteLength;
      if (bytes > MAX_RESPONSE_BYTES) throw new Error('NPS response exceeded the size limit.');
      text += decoder.decode(chunk.value, { stream: true });
    }
    text += decoder.decode();
  } finally {
    await reader.cancel();
  }

  const data: unknown = JSON.parse(text);
  if (
    !isRecord(data) ||
    'error' in data ||
    data.exceededTransferLimit === true ||
    !Array.isArray(data.features) ||
    data.geometryType !== 'esriGeometryPolyline' ||
    !isRecord(data.spatialReference) ||
    data.spatialReference.wkid !== 4326
  ) {
    throw new Error('NPS response did not contain complete WGS84 polyline data.');
  }

  const features: Record<string, TrailFeature> = {};
  for (const feature of data.features) {
    if (!isRecord(feature) || !isRecord(feature.attributes)) {
      throw new Error('NPS returned a feature without attributes.');
    }
    const attributes = feature.attributes;
    const id =
      typeof attributes.GEOMETRYID === 'string'
        ? attributes.GEOMETRYID.replace(/[{}]/g, '').toLowerCase()
        : '';
    if (!ids.includes(id) || Object.hasOwn(features, id)) {
      throw new Error('NPS returned an unexpected or duplicate geometry ID.');
    }
    features[id] = {
      objectId: typeof attributes.OBJECTID === 'number' ? attributes.OBJECTID : 0,
      featureId: typeof attributes.FEATUREID === 'string' ? attributes.FEATUREID : null,
      available:
        String(attributes.TRLSTATUS).toLowerCase() === 'existing' &&
        String(attributes.OPENTOPUBLIC).toLowerCase() !== 'no',
      paths: isRecord(feature.geometry) ? feature.geometry.paths : null,
    };
  }
  return features;
}

export function validateRoute(
  definition: RouteDefinition,
  features: Record<string, TrailFeature>,
  checked: string,
): Hike {
  const sources = new Map<string, SourceSegment>();
  const route: Point[] = [];
  appendSegments(route, definition.start, definition.approach, features, sources);
  const approachLength = route.length;
  const junction = route.at(-1) ?? definition.start;
  appendSegments(route, junction, definition.loop, features, sources);

  const loopEnd = route.at(-1);
  if (!loopEnd || metersBetween(loopEnd, junction) > JOIN_TOLERANCE_METERS) {
    throw new Error('The NPS segments no longer form a closed loop.');
  }
  route[route.length - 1] = approachLength ? junction : route[0];
  if (approachLength) route.push(...route.slice(0, approachLength - 1).reverse());

  let lengthMeters = 0;
  for (let index = 1; index < route.length; index++) {
    lengthMeters += metersBetween(route[index - 1], route[index]);
  }
  if (Math.abs(lengthMeters / 1609.344 - definition.miles) > definition.miles * 0.12) {
    throw new Error('Route length differs substantially from the NPS hike.');
  }

  return {
    id: definition.id,
    name: definition.name,
    trailhead: definition.trailhead,
    miles: definition.miles,
    sourceUrl: definition.sourceUrl,
    geometrySourceUrl: LAYER,
    lastChecked: checked,
    sourceSegments: [...sources.values()],
    route,
  };
}

function appendSegments(
  route: Point[],
  start: Point,
  ids: readonly string[],
  features: Record<string, TrailFeature>,
  sources: Map<string, SourceSegment>,
): void {
  let end = start;
  for (const id of ids) {
    const feature = features[id];
    if (!feature) throw new Error('NPS segment missing: ' + id);
    if (!Number.isInteger(feature.objectId) || feature.objectId <= 0 || !feature.available) {
      throw new Error('NPS segment is unavailable: ' + id);
    }
    if (!Array.isArray(feature.paths) || !feature.paths.length) {
      throw new Error('NPS segment has no paths: ' + id);
    }
    sources.set(id, { geometryId: id, objectId: feature.objectId, featureId: feature.featureId });
    const remaining = feature.paths.map(readPath);
    while (remaining.length) {
      const matches = remaining.flatMap((path, index) => {
        const startsHere = metersBetween(end, path[0]) <= JOIN_TOLERANCE_METERS;
        const endsHere = metersBetween(end, path[path.length - 1]) <= JOIN_TOLERANCE_METERS;
        if (startsHere && endsHere) throw new Error('Ambiguous junction in NPS segment: ' + id);
        return startsHere || endsHere ? [{ index, reverse: endsHere }] : [];
      });
      if (matches.length !== 1) {
        throw new Error(
          (matches.length ? 'Ambiguous junction in NPS segment: ' : 'Disconnected NPS segment: ') +
            id,
        );
      }
      const [match] = matches;
      const [path] = remaining.splice(match.index, 1);
      if (match.reverse) path.reverse();
      // One vertex represents both endpoints when they are within the measured tolerance.
      for (let index = route.length ? 1 : 0; index < path.length; index++) {
        route.push(path[index]);
      }
      end = route[route.length - 1];
    }
  }
}

function readPath(path: unknown): Point[] {
  if (!Array.isArray(path) || path.length < 2) throw new Error('NPS path has too few points.');
  const points: Point[] = [];
  for (const vertex of path) {
    if (!Array.isArray(vertex) || typeof vertex[0] !== 'number' || typeof vertex[1] !== 'number') {
      throw new Error('NPS path has an invalid coordinate.');
    }
    const [longitude, latitude] = vertex;
    if (!(latitude >= 43.68 && latitude <= 43.8 && longitude >= -110.77 && longitude <= -110.71)) {
      throw new Error('NPS coordinate is outside the pilot area.');
    }
    const point = { latitude, longitude };
    const previous = points.at(-1);
    if (previous && metersBetween(previous, point) > 60) {
      throw new Error('NPS path contains a large gap.');
    }
    points.push(point);
  }
  return points;
}

function metersBetween(first: Point, second: Point): number {
  const radians = Math.PI / 180;
  const latitudeDelta = (second.latitude - first.latitude) * radians;
  const longitudeDelta = (second.longitude - first.longitude) * radians;
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(first.latitude * radians) *
      Math.cos(second.latitude * radians) *
      Math.sin(longitudeDelta / 2) ** 2;
  return 12_742_000 * Math.asin(Math.min(1, Math.sqrt(haversine)));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
