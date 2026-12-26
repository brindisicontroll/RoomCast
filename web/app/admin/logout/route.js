import { SESSION, audit, cookie, readCookie, sameOrigin, session, signOut, signOutAll } from '@/lib/auth';

export async function POST(request) {
  const token = readCookie(request.headers.get('cookie'), SESSION);
  const s = session(token);
  if (!s || !sameOrigin(request, s)) return new Response(null, { status: 403 });
  const all = new URL(request.url).searchParams.has('tutte');
  all ? signOutAll() : signOut(token);
  audit(s.name, all ? 'uscita da tutte le sessioni' : 'uscita');
  return new Response(null, { status: 204, headers: { 'Set-Cookie': cookie(SESSION, '', 0) } });
}
