import { PUBLIC_URL, same } from '@/lib/auth';
import { SESSION, readCookie, session } from '@/lib/betaAuth';
import { request as makeRequest } from '@/lib/beta';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const s = session(readCookie(request.headers.get('cookie'), SESSION));
  if (!s) return Response.json({ error: 'sessione scaduta' }, { status: 401 });
  if (request.headers.get('origin') !== PUBLIC_URL || !same(request.headers.get('x-csrf') || '', s.csrf)) {
    return Response.json({ error: 'richiesta non valida' }, { status: 403 });
  }
  const ok = makeRequest(s.id, s.name);
  return Response.json(ok ? { ok: true } : { error: 'richiesta già inviata' }, { status: ok ? 200 : 409 });
}
