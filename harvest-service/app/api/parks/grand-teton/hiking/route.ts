import { readCatalog } from '@/lib/catalog';
import { readResponse } from '@/lib/http';

export async function GET(request: Request): Promise<Response> {
  return readResponse(request, readCatalog);
}
