import { PUBLIC_URL } from '@/lib/auth';
import { STATE, authorizeUrl, configured, cookie, random } from '@/lib/betaAuth';

export const dynamic = 'force-dynamic';

export function GET() {
  if (!configured()) return Response.redirect(`${PUBLIC_URL}/beta`, 303);
  const state = random();
  return new Response(null, { status: 303, headers: { Location: authorizeUrl(state), 'Set-Cookie': cookie(STATE, state, 600) } });
}
