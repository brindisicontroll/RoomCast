import { PUBLIC_URL, same } from '@/lib/auth';
import { SESSION, STATE, configured, cookie, readCookie, signIn } from '@/lib/betaAuth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const back = (error, token) => {
    const headers = new Headers({ Location: `${PUBLIC_URL}/beta${error ? '?errore=' + error : ''}` });
    headers.append('Set-Cookie', cookie(STATE, '', 0));
    if (token) headers.append('Set-Cookie', cookie(SESSION, token, 8 * 3600));
    return new Response(null, { status: 303, headers });
  };
  if (!configured()) return back('discord');
  const q = new URL(request.url).searchParams;
  if (!same(q.get('state') || '', readCookie(request.headers.get('cookie'), STATE) || '')) return back('state');
  const code = q.get('code');
  if (!code) return back('annullato');
  const result = await signIn(code).catch(() => ({ error: 'discord' }));
  return back(result.error, result.token);
}
