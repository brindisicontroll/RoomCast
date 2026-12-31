import { SESSION, audit, readCookie, sameOrigin, session } from '@/lib/auth';
import { approve, deny, issued, pending, revoke } from '@/lib/beta';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const s = session(readCookie(request.headers.get('cookie'), SESSION), { touch: !new URL(request.url).searchParams.has('auto') });
  if (!s) return Response.json({ error: 'sessione scaduta' }, { status: 401 });
  return Response.json({ csrf: s.csrf, pending: pending(), issued: issued() }, { headers: { 'Cache-Control': 'no-store' } });
}

const ACTIONS = {
  approve: id => `approva beta per ${id}`,
  deny: id => `rifiuta beta per ${id}`,
  revoke: id => `revoca codice beta ${id}`,
};

export async function POST(request) {
  const s = session(readCookie(request.headers.get('cookie'), SESSION));
  if (!s) return Response.json({ error: 'sessione scaduta' }, { status: 401 });
  if (!sameOrigin(request, s) || request.headers.get('content-type') !== 'application/json') return Response.json({ error: 'richiesta non valida' }, { status: 403 });
  const text = await request.text();
  let b;
  try { b = JSON.parse(text); } catch {}
  if (text.length > 1000 || !b || !Object.hasOwn(ACTIONS, b.action) || typeof b.id !== 'string') return Response.json({ error: 'richiesta non valida' }, { status: 400 });
  const what = ACTIONS[b.action](b.id).slice(0, 120);
  try {
    const code = b.action === 'approve' ? approve(b.id) : b.action === 'deny' ? deny(b.id) : revoke(b.id);
    audit(s.name, what);
    return Response.json({ ok: true, code });
  } catch (e) {
    audit(s.name, what + ' — ' + e.message.slice(0, 120), false);
    return Response.json({ error: e.message }, { status: 400 });
  }
}
