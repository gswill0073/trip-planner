import { start } from 'workflow/api';
import { readJob, startOrJoin } from '@/lib/catalog';
import { canStart, catalogHeaders, readResponse, unavailable } from '@/lib/http';
import { harvestTrails } from '@/workflows/trail-harvest';

export const maxDuration = 30;

export async function GET(request: Request): Promise<Response> {
  return readResponse(request, async () => ({ job: await readJob() }));
}

export function OPTIONS(request: Request): Response {
  const headers = catalogHeaders(request);
  if (!canStart(request)) return new Response(null, { status: 403, headers });
  headers.set('Access-Control-Allow-Methods', 'POST');
  return new Response(null, { status: 204, headers });
}

export async function POST(request: Request): Promise<Response> {
  const headers = catalogHeaders(request);
  if (!canStart(request)) {
    return Response.json({ error: 'This site cannot start a harvest.' }, { status: 403, headers });
  }

  try {
    const { status, job } = await startOrJoin((id) => start(harvestTrails, [id]));
    if (status === 429) {
      headers.set('Retry-After', String(Math.max(1, Math.ceil((job.retryAt - Date.now()) / 1000))));
    }
    return Response.json({ job }, { status, headers });
  } catch (error) {
    return unavailable(error, headers);
  }
}
