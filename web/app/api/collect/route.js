import { randomUUID } from 'node:crypto';
import { addVisit, fresh } from '@/lib/store';

// Chiamata solo dopo che il visitatore ha accettato il cookie
const COOKIE = 'rc_vid';
const flags = 'Path=/; HttpOnly; Secure; SameSite=Lax';

const existing = request => (request.headers.get('cookie') || '').match(/(?:^|;\s*)rc_vid=([0-9a-f-]{36})/)?.[1];

export async function POST(request) {
  if (request.headers.get('content-type') !== 'application/json') return new Response(null, { status: 415 });
  const body = await request.json().catch(() => null);
  const page = String(body?.page || '');
  if (!/^\/[a-z0-9/_-]{0,60}$/i.test(page)) return new Response(null, { status: 400 });
  const visitor = existing(request) || randomUUID();
  let ref = '';
  try { ref = new URL(String(body.ref)).hostname; } catch {}
  if (ref === (request.headers.get('host') || '').split(':')[0]) ref = '';
  // le ripetizioni ravvicinate della stessa pagina non contano
  if (fresh(request, 'page ' + page)) {
    addVisit(visitor, {
      page, ref,
      lang: (request.headers.get('accept-language') || '').slice(0, 2).toLowerCase(),
      device: /mobi|android|iphone/i.test(request.headers.get('user-agent') || '') ? 'mobile' : 'desktop',
    });
  }
  return new Response(null, { status: 204, headers: { 'Set-Cookie': `${COOKIE}=${visitor}; Max-Age=15552000; ${flags}` } });
}

export async function DELETE() {
  return new Response(null, { status: 204, headers: { 'Set-Cookie': `${COOKIE}=; Max-Age=0; ${flags}` } });
}
