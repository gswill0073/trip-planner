import { getStepMetadata, RetryableError } from 'workflow';
import { beginFetching, publishTrails, recordProgress } from '../lib/catalog';
import { ROUTES } from '../lib/grand-teton';
import type { Hike } from '../lib/models';
import { fetchTrailFeatures, validateRoute } from '../lib/nps-trails';

export async function harvestTrails(id: string): Promise<void> {
  'use workflow';

  try {
    const features = await fetchSegments(id);
    if (!features) return;

    const hikes = await verifyRoutes(id, features);
    if (hikes) await publishVerifiedRoutes(id, hikes);
  } catch (error) {
    await recordFailure(id);
    throw error;
  }
}

async function fetchSegments(id: string) {
  'use step';

  if (!(await beginFetching(id))) return null;
  try {
    return await fetchTrailFeatures();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn('NPS request failed.', message, error instanceof Error ? error.cause : undefined);
    throw new RetryableError(message, { retryAfter: getStepMetadata().attempt * 5_000 });
  }
}
fetchSegments.maxRetries = 2;

async function verifyRoutes(
  id: string,
  features: Awaited<ReturnType<typeof fetchTrailFeatures>>,
): Promise<Hike[] | null> {
  'use step';

  if (
    !(await recordProgress(id, 'validating', 'Checking which segments form complete routes.', [
      'fetching',
      'validating',
    ]))
  )
    return null;

  const checked = new Date().toISOString();
  const hikes: Hike[] = [];
  for (const route of ROUTES) {
    try {
      hikes.push(validateRoute(route, features, checked));
    } catch (error) {
      console.warn('Route did not pass verification.', route.id, error);
    }
  }
  if (hikes.length) return hikes;

  await recordProgress(id, 'failed', 'The current NPS data did not verify either route.');
  return null;
}

async function publishVerifiedRoutes(id: string, hikes: Hike[]): Promise<void> {
  'use step';

  if (
    await recordProgress(id, 'publishing', 'Publishing verified trails.', [
      'validating',
      'publishing',
    ])
  ) {
    await publishTrails(id, hikes);
  }
}

async function recordFailure(id: string): Promise<void> {
  'use step';

  await recordProgress(id, 'failed', 'The trail check failed. Try again after the cooldown.');
}
