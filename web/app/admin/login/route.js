import { PUBLIC_URL, STATE, allowed, authorizeUrl, configured, cookie, random } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export function GET(request) {
  if (!configured()) return Response.redirect(`${PUBLIC_URL}/admin`, 303);
  if (!allowed(request)) return new Response('Troppi tentativi, riprova fra qualche minuto.', { status: 429 });
  const state = random();
  return new Response(null, { status: 303, headers: { Location: authorizeUrl(state), 'Set-Cookie': cookie(STATE, state, 600) } });
}
