// Accesso con Discord per chiedere un codice beta: qualsiasi account va bene, a differenza
// del pannello admin. Sessioni in memoria come in auth.js, ma più leggere (niente MFA, niente lista).
import { createHash } from 'node:crypto';
import { PUBLIC_URL, cookie, random, readCookie } from './auth';

const API = process.env.DISCORD_API || 'https://discord.com/api';
const CLIENT_ID = process.env.DISCORD_CLIENT_ID || '1586386169942384652';
const SECRET = process.env.DISCORD_CLIENT_SECRET || '';

export const configured = () => Boolean(SECRET);
export const SESSION = '__Host-rc_beta';
export const STATE = '__Host-rc_betastate';

const sessions = (globalThis.__rcBetaSessions ||= new Map());
const hash = v => createHash('sha256').update(v).digest('base64');

export { cookie, random, readCookie };

export function authorizeUrl(state) {
  return `${API.replace(/\/api$/, '')}/oauth2/authorize?` + new URLSearchParams({
    response_type: 'code', client_id: CLIENT_ID, scope: 'identify', state, redirect_uri: `${PUBLIC_URL}/beta/callback`,
  });
}

const form = data => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: SECRET, ...data }), signal: AbortSignal.timeout(10000) });

export async function signIn(code) {
  const res = await fetch(`${API}/oauth2/token`, form({ grant_type: 'authorization_code', code, redirect_uri: `${PUBLIC_URL}/beta/callback` }));
  if (!res.ok) return { error: 'discord' };
  const { access_token } = await res.json();
  const me = await fetch(`${API}/users/@me`, { headers: { Authorization: `Bearer ${access_token}` }, signal: AbortSignal.timeout(10000) });
  const user = me.ok ? await me.json() : null;
  fetch(`${API}/oauth2/token/revoke`, form({ token: access_token })).catch(() => {});
  if (!user?.id) return { error: 'discord' };
  const token = random();
  for (const [k, s] of sessions) if (Date.now() - s.created > 8 * 3600e3) sessions.delete(k);
  sessions.set(hash(token), { id: user.id, name: user.global_name || user.username, csrf: random(), created: Date.now() });
  return { token };
}

export function session(token) {
  if (!token) return null;
  const s = sessions.get(hash(token));
  if (!s || Date.now() - s.created > 8 * 3600e3) return null;
  return s;
}
