import { SESSION, readCookie, session } from '@/lib/betaAuth';
import { status } from '@/lib/beta';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const s = session(readCookie(request.headers.get('cookie'), SESSION));
  if (!s) return Response.json({ error: 'sessione scaduta' }, { status: 401 });
  return Response.json({ name: s.name, csrf: s.csrf, ...status(s.id) }, { headers: { 'Cache-Control': 'no-store' } });
}
