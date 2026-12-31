// Beta chiusa del nuovo motore: richieste, codici personali e biglietti di sblocco.
// Tutto in un file JSON, come le statistiche: niente database.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { DATA } from './store';

const FILE = path.join(DATA, 'beta.json');
const SECRET = process.env.BETA_TICKET_SECRET || process.env.DISCORD_CLIENT_SECRET || '';

function load() {
  try { return JSON.parse(readFileSync(FILE, 'utf8')); } catch { return { requests: {}, codes: {} }; }
}

function save(data) {
  mkdirSync(DATA, { recursive: true });
  writeFileSync(FILE + '.tmp', JSON.stringify(data));
  renameSync(FILE + '.tmp', FILE);
}

/** true se la richiesta è stata creata ora, false se c'era già una richiesta o un codice. */
export function request(discordId, name) {
  const data = load();
  if (data.requests[discordId] || Object.values(data.codes).some(c => c.discordId === discordId)) return false;
  data.requests[discordId] = { name, at: Date.now() };
  save(data);
  return true;
}

export function status(discordId) {
  const data = load();
  const found = Object.entries(data.codes).find(([, c]) => c.discordId === discordId);
  if (found) return { state: 'approvato', code: found[0] };
  if (data.requests[discordId]) return { state: 'attesa' };
  return { state: 'nessuna' };
}

export function pending() {
  const data = load();
  return Object.entries(data.requests).map(([discordId, r]) => ({ discordId, ...r })).sort((a, b) => a.at - b.at);
}

export function issued() {
  const data = load();
  return Object.entries(data.codes).map(([code, c]) => ({ code, ...c })).sort((a, b) => b.at - a.at);
}

function genCode() {
  // 8 caratteri esadecimali maiuscoli: facile da leggere e scrivere a mano.
  return randomBytes(4).toString('hex').toUpperCase();
}

export function approve(discordId) {
  const data = load();
  const r = data.requests[discordId];
  if (!r) throw new Error('nessuna richiesta in attesa per questo account');
  let code;
  do { code = genCode(); } while (data.codes[code]);
  data.codes[code] = { discordId, name: r.name, at: Date.now(), redeemed: false };
  delete data.requests[discordId];
  save(data);
  return code;
}

export function deny(discordId) {
  const data = load();
  if (!(discordId in data.requests)) throw new Error('nessuna richiesta in attesa per questo account');
  delete data.requests[discordId];
  save(data);
}

export function revoke(code) {
  const data = load();
  if (!(code in data.codes)) throw new Error('codice sconosciuto');
  delete data.codes[code];
  save(data);
}

function sign(payload) {
  return createHmac('sha256', SECRET).update(payload).digest('base64url');
}

/** Biglietto che prova lo sblocco: non scade, lo revoca solo `revoke` sul codice d'origine. */
function ticketFor(discordId, code) {
  const payload = `${discordId}.${code}`;
  return `${payload}.${sign(payload)}`;
}

export function verifyTicket(ticket) {
  const parts = String(ticket || '').split('.');
  if (parts.length !== 3) return null;
  const [discordId, code, sig] = parts;
  const expected = sign(`${discordId}.${code}`);
  const a = Buffer.from(expected), b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const data = load();
  const c = data.codes[code];
  if (!c || c.discordId !== discordId) return null; // il codice è stato revocato dopo aver emesso il biglietto
  return { discordId };
}

/** Marca il codice come usato e restituisce il biglietto da conservare nell'app. */
export function redeem(code) {
  const data = load();
  const c = data.codes[code];
  if (!c) return null;
  if (!c.redeemed) { c.redeemed = true; c.redeemedAt = Date.now(); save(data); }
  return ticketFor(c.discordId, code);
}
