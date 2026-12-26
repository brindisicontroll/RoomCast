// Area riservata: accesso con Discord, sessioni in memoria, registro delle operazioni.
// Se manca la configurazione l'area resta chiusa.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { DATA } from './store';

export const PUBLIC_URL = process.env.PUBLIC_URL || 'https://roomcast.brindisicontroll.eu';
const API = process.env.DISCORD_API || 'https://discord.com/api';
const CLIENT_ID = process.env.DISCORD_CLIENT_ID || '1586386169942384652';
const SECRET = process.env.DISCORD_CLIENT_SECRET || '';
const ADMINS = (process.env.ADMIN_DISCORD_IDS || '').split(',').map(s => s.trim()).filter(s => /^\d{17,20}$/.test(s));

export const configured = () => Boolean(SECRET && ADMINS.length);

export const SESSION = '__Host-rc_admin';
export const STATE = '__Host-rc_state';
const MAX_AGE = 8 * 3600e3, IDLE = 30 * 60e3, FRESH = 15 * 60e3;

// globalThis: pagine e rotte devono vedere le stesse sessioni
const sessions = (globalThis.__rcSessions ||= new Map());
const attempts = (globalThis.__rcAttempts ||= new Map());

export const random = () => randomBytes(32).toString('base64url');
const hash = v => createHash('sha256').update(v).digest();
export const same = (a, b) => Boolean(a && b) && timingSafeEqual(hash(a), hash(b));

export const cookie = (name, value, seconds) => `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${seconds}`;
export const readCookie = (header, name) => (header || '').split(/;\s*/).find(c => c.startsWith(name + '='))?.slice(name.length + 1);

/** Al massimo 10 tentativi di accesso ogni 10 minuti per indirizzo (tenuto solo in memoria). */
export function allowed(request) {
  const key = hash(request.headers.get('cf-connecting-ip') || 'locale').toString('base64');
  const now = Date.now();
  if (attempts.size > 5000) attempts.clear();
  const list = (attempts.get(key) || []).filter(t => now - t < 10 * 60e3);
  list.push(now);
  attempts.set(key, list);
  return list.length <= 10;
}

const AUDIT = path.join(DATA, 'admin-audit.log');
export function audit(who, what, ok = true) {
  try {
    mkdirSync(DATA, { recursive: true });
    appendFileSync(AUDIT, JSON.stringify({ at: new Date().toISOString(), who, what, ok }) + '\n', { mode: 0o600 });
    const lines = readFileSync(AUDIT, 'utf8').trim().split('\n');
    if (lines.length > 600) writeFileSync(AUDIT, lines.slice(-500).join('\n') + '\n');
  } catch (e) { console.error('registro:', e.message); }
}
export function auditLog() {
  try { return readFileSync(AUDIT, 'utf8').trim().split('\n').slice(-100).reverse().map(JSON.parse); } catch { return []; }
}

export function authorizeUrl(state) {
  return `${API.replace(/\/api$/, '')}/oauth2/authorize?` + new URLSearchParams({
    response_type: 'code', client_id: CLIENT_ID, scope: 'identify', state, redirect_uri: `${PUBLIC_URL}/admin/callback`,
  });
}

const form = data => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: SECRET, ...data }), signal: AbortSignal.timeout(10000) });

/** Scambia il codice, controlla chi è e restituisce il token di sessione, oppure il motivo del rifiuto. */
export async function signIn(code) {
  const res = await fetch(`${API}/oauth2/token`, form({ grant_type: 'authorization_code', code, redirect_uri: `${PUBLIC_URL}/admin/callback` }));
  if (!res.ok) return { error: 'discord' };
  const { access_token } = await res.json();
  const me = await fetch(`${API}/users/@me`, { headers: { Authorization: `Bearer ${access_token}` }, signal: AbortSignal.timeout(10000) });
  const user = me.ok ? await me.json() : null;
  // il token Discord non serve più: si revoca subito
  fetch(`${API}/oauth2/token/revoke`, form({ token: access_token })).catch(() => {});
  if (!user?.id) return { error: 'discord' };
  if (!ADMINS.includes(user.id)) { audit(user.id, 'accesso rifiutato: account non autorizzato', false); return { error: 'denied' }; }
  if (!user.mfa_enabled) { audit(user.id, 'accesso rifiutato: verifica in due passaggi spenta', false); return { error: 'mfa' }; }
  const token = random();
  for (const [k, s] of sessions) if (expired(s)) sessions.delete(k);
  sessions.set(hash(token).toString('base64'), { id: user.id, name: user.global_name || user.username, csrf: random(), created: Date.now(), seen: Date.now() });
  audit(user.global_name || user.username, 'accesso');
  return { token };
}

const expired = s => Date.now() - s.created > MAX_AGE || Date.now() - s.seen > IDLE;

/** La sessione valida per questo cookie. Gli aggiornamenti automatici non contano come attività. */
export function session(token, { touch = true } = {}) {
  if (!token) return null;
  const key = hash(token).toString('base64');
  const s = sessions.get(key);
  if (!s || expired(s) || !ADMINS.includes(s.id)) { sessions.delete(key); return null; }
  if (touch) s.seen = Date.now();
  return s;
}

export const isFresh = s => Date.now() - s.created < FRESH;
export const signOut = token => token && sessions.delete(hash(token).toString('base64'));
export const signOutAll = () => sessions.clear();
export const openSessions = () => [...sessions.values()].filter(s => !expired(s)).length;

/** Per le richieste che modificano: stessa origine e codice anti-CSRF. */
export const sameOrigin = (request, s) => request.headers.get('origin') === PUBLIC_URL && same(request.headers.get('x-csrf') || '', s.csrf);
