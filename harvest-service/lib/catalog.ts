import { randomUUID } from 'node:crypto';
import { Pool, type PoolClient } from 'pg';
import { PARK, ROUTES } from './grand-teton';
import type { ActivePhase, HarvestJob, Hike } from './models';

const ACTIVE_PHASES = ['queued', 'fetching', 'validating', 'publishing'];
const PARK_LOCK = 437068;
const RUN_LIFETIME_SECONDS = 15 * 60;
const DATABASE_JOB = `
  SELECT jsonb_build_object(
    'id', id,
    'phase', CASE WHEN phase = ANY($2) AND expires_at <= now() THEN 'failed' ELSE phase END,
    'message', CASE WHEN phase = ANY($2) AND expires_at <= now()
      THEN 'The trail check expired. Try again after the cooldown.' ELSE message END,
    'retryAt', (EXTRACT(EPOCH FROM retry_at) * 1000)::bigint
  ) AS job
  FROM trail_harvest_jobs WHERE park = $1
`;

let pool: Pool | undefined;

function database(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is required for the trail catalog.');
  if (!pool) {
    pool = new Pool({
      connectionString,
      max: 3,
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 5_000,
    });
    pool.on('error', (error) =>
      console.error('Idle trail catalog connection failed.', error.message),
    );
  }
  return pool;
}

async function transaction<T>(operation: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await database().connect();
  let discard = false;
  try {
    await client.query('BEGIN');
    await client.query("SET LOCAL lock_timeout = '8s'");
    await client.query("SET LOCAL idle_in_transaction_session_timeout = '20s'");
    const result = await operation(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      discard = true;
    }
    throw error;
  } finally {
    client.release(discard);
  }
}

export async function readCatalog(): Promise<{ hikes: Hike[]; job: HarvestJob | null }> {
  const { rows } = await database().query<{ hikes: Hike[]; job: HarvestJob | null }>(
    `SELECT
       COALESCE((SELECT jsonb_agg(document ORDER BY id) FROM verified_hikes WHERE park = $1), '[]') AS hikes,
       (${DATABASE_JOB}) AS job`,
    [PARK, ACTIVE_PHASES],
  );
  return rows[0];
}

export async function readJob(): Promise<HarvestJob | null> {
  const { rows } = await database().query<{ job: HarvestJob }>(DATABASE_JOB, [PARK, ACTIVE_PHASES]);
  return rows[0]?.job ?? null;
}

export async function startOrJoin(
  schedule: (id: string) => Promise<unknown>,
): Promise<{ status: 202 | 429; job: HarvestJob }> {
  return transaction(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock($1)', [PARK_LOCK]);
    const { rows } = await client.query<{ job: HarvestJob }>(DATABASE_JOB, [PARK, ACTIVE_PHASES]);
    const current = rows[0]?.job;

    if (current && ACTIVE_PHASES.includes(current.phase)) return { status: 202, job: current };
    if (current && current.retryAt > Date.now()) return { status: 429, job: current };

    const cooldown = Number(process.env.WAYPOINT_COOLDOWN_SECONDS ?? 1800);
    if (!Number.isInteger(cooldown) || cooldown < 1 || cooldown > 86_400) {
      throw new Error('WAYPOINT_COOLDOWN_SECONDS must be an integer from 1 to 86400.');
    }
    const id = randomUUID();
    const message = 'Waiting to check NPS trails.';
    const inserted = await client.query<{ retry_at: Date }>(
      `INSERT INTO trail_harvest_jobs (park, id, phase, message, retry_at, expires_at)
       VALUES ($1, $2, 'queued', $3, now() + make_interval(secs => $4), now() + make_interval(secs => $5))
       ON CONFLICT (park) DO UPDATE SET id = EXCLUDED.id, phase = EXCLUDED.phase,
           message = EXCLUDED.message, retry_at = EXCLUDED.retry_at, expires_at = EXCLUDED.expires_at
       RETURNING retry_at`,
      [PARK, id, message, cooldown, RUN_LIFETIME_SECONDS],
    );

    // A worker takes the same lock before fetching. A rolled-back start cannot publish.
    await schedule(id);
    return {
      status: 202,
      job: { id, phase: 'queued', message, retryAt: inserted.rows[0].retry_at.getTime() },
    };
  });
}

export async function beginFetching(id: string): Promise<boolean> {
  return transaction(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock($1)', [PARK_LOCK]);
    return setPhase(
      client,
      id,
      'fetching',
      'Fetching trail segments from the National Park Service.',
      ['queued', 'fetching'],
    );
  });
}

export async function recordProgress(
  id: string,
  phase: ActivePhase | 'failed',
  message: string,
  from: readonly string[] = ACTIVE_PHASES,
): Promise<boolean> {
  return setPhase(database(), id, phase, message, from);
}

export async function publishTrails(id: string, hikes: Hike[]): Promise<void> {
  await transaction(async (client) => {
    const missing = ROUTES.find((route) => !hikes.some((hike) => hike.id === route.id));
    const updated = await setPhase(
      client,
      id,
      missing ? 'partial' : 'complete',
      missing
        ? `Published one verified trail. ${missing.name} could not be verified from the current NPS data.`
        : 'Both verified trails are in the catalog.',
      ['publishing'],
    );
    if (!updated) return;

    for (const hike of hikes) {
      await client.query(
        `INSERT INTO verified_hikes (park, id, document) VALUES ($1, $2, $3)
         ON CONFLICT (park, id) DO UPDATE SET document = EXCLUDED.document`,
        [PARK, hike.id, hike],
      );
    }
  });
}

async function setPhase(
  client: Pool | PoolClient,
  id: string,
  phase: HarvestJob['phase'],
  message: string,
  from: readonly string[],
): Promise<boolean> {
  const { rowCount } = await client.query(
    `UPDATE trail_harvest_jobs SET phase = $3, message = $4
     WHERE park = $1 AND id = $2 AND phase = ANY($5) AND expires_at > now()`,
    [PARK, id, phase, message, from],
  );
  return rowCount === 1;
}
