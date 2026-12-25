function allowedOrigin(): string {
  return (
    process.env.WAYPOINT_APP_ORIGIN ??
    (process.env.VERCEL ? 'https://gswill0073.github.io' : 'http://localhost:4200')
  );
}

export function canStart(request: Request): boolean {
  const origin = request.headers.get('Origin');
  return origin === null || origin === allowedOrigin();
}

export function catalogHeaders(request: Request): Headers {
  const headers = new Headers({
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  if (request.method === 'GET' || request.method === 'HEAD') {
    headers.set('Access-Control-Allow-Origin', '*');
  } else {
    headers.set('Vary', 'Origin');
    if (request.headers.get('Origin') === allowedOrigin()) {
      headers.set('Access-Control-Allow-Origin', allowedOrigin());
      headers.set('Access-Control-Expose-Headers', 'Retry-After');
    }
  }
  return headers;
}

export async function readResponse(
  request: Request,
  read: () => Promise<unknown>,
): Promise<Response> {
  const headers = catalogHeaders(request);
  try {
    return Response.json(await read(), { headers });
  } catch (error) {
    return unavailable(error, headers);
  }
}

export function unavailable(error: unknown, headers: Headers): Response {
  console.error('Trail catalog operation failed.', error);
  return Response.json(
    { error: 'The trail catalog is temporarily unavailable.' },
    { status: 503, headers },
  );
}
