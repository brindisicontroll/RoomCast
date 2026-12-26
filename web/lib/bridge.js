// Parla con l'host che ha la chiave di GitHub. Qui non c'è nessun token: solo richieste firmate
// per le poche operazioni che il pannello può chiedere.
import { createHash, createHmac, randomBytes } from 'node:crypto';

const URL_ = process.env.BRIDGE_URL || '';
const KEY = process.env.BRIDGE_KEY || '';

export async function bridge(method, path, body) {
  if (!URL_ || !KEY) throw new Error('collegamento con l’host non configurato');
  const data = body ? JSON.stringify(body) : '';
  const ts = String(Math.floor(Date.now() / 1000)), nonce = randomBytes(16).toString('hex');
  const sign = createHmac('sha256', KEY).update([method, path, ts, nonce, createHash('sha256').update(data).digest('hex')].join('\n')).digest('hex');
  const res = await fetch(URL_ + path, {
    method, body: data || undefined, cache: 'no-store', signal: AbortSignal.timeout(25000),
    headers: { 'Content-Type': 'application/json', 'X-Ts': ts, 'X-Nonce': nonce, 'X-Sign': sign },
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(out.error || `host: ${res.status}`);
  return out;
}
