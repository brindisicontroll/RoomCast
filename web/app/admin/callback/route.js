import { PUBLIC_URL, SESSION, STATE, allowed, configured, cookie, readCookie, same, signIn } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const back = (error, token) => {
    const headers = new Headers({ Location: `${PUBLIC_URL}/admin${error ? '?errore=' + error : ''}` });
    headers.append('Set-Cookie', cookie(STATE, '', 0));
    if (token) headers.append('Set-Cookie', cookie(SESSION, token, 8 * 3600));
    return new Response(null, { status: 303, headers });
  };
  if (!configured()) return back('discord');
  if (!allowed(request)) return new Response('Troppi tentativi, riprova fra qualche minuto.', { status: 429 });
  const q = new URL(request.url).searchParams;
  // lo "state" lega la risposta di Discord a questo browser
  if (!same(q.get('state') || '', readCookie(request.headers.get('cookie'), STATE) || '')) return back('state');
  const code = q.get('code');
  if (!code) return back('annullato');
  const result = await signIn(code).catch(() => ({ error: 'discord' }));
  return back(result.error, result.token);
}
