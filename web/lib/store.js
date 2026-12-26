// Contatori del sito (visite e download) in un file. Solo numeri: niente cookie, IP o profili.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import path from 'node:path';

export const DATA = process.env.DATA_DIR || path.join(process.cwd(), '.data');
const FILE = path.join(DATA, 'stats.json');
const salt = randomBytes(16);      // cambia a ogni riavvio
const seen = new Map();            // impronta -> scadenza, solo in memoria

export function counters() {
  try { return JSON.parse(readFileSync(FILE, 'utf8')); } catch { return { views: 0, days: {}, downloads: {} }; }
}

function save(data) {
  mkdirSync(DATA, { recursive: true });
  writeFileSync(FILE + '.tmp', JSON.stringify(data));
  renameSync(FILE + '.tmp', FILE);
}

/** Vero la prima volta in mezz'ora per lo stesso visitatore e la stessa cosa. */
export function fresh(request, what) {
  const who = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || '';
  const agent = request.headers.get('user-agent') || '';
  if (!agent || /bot|crawl|spider|curl|wget|headless/i.test(agent)) return false;
  const key = createHash('sha256').update(salt).update(who + agent + what).digest('base64');
  const now = Date.now();
  if (seen.size > 20000) seen.clear();
  if (seen.get(key) > now) return false;
  seen.set(key, now + 30 * 60 * 1000);
  return true;
}

export function addView() {
  const data = counters();
  const day = new Date().toISOString().slice(0, 10);
  data.views += 1;
  data.days[day] = (data.days[day] || 0) + 1;
  data.days = Object.fromEntries(Object.entries(data.days).sort().slice(-30));
  save(data);
}

export function addDownload(what) {
  const data = counters();
  data.downloads[what] = (data.downloads[what] || 0) + 1;
  save(data);
}

// ---------- statistiche di chi accetta il cookie ----------
// Chi ha la home aperta adesso: impronta temporanea con sale casuale, mai scritta su disco
const viewers = new Map();

export function present(request) {
  const who = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || '';
  const agent = request.headers.get('user-agent') || '';
  if (!agent || /bot|crawl|spider|curl|wget|headless|python|RoomCast/i.test(agent)) return;
  if (viewers.size < 10000) viewers.set(createHash('sha256').update(salt).update(who + agent).digest('base64'), Date.now());
}

function bump(map, key) {
  if (key && (key in map || Object.keys(map).length < 200)) map[key] = (map[key] || 0) + 1;
}

export function addVisit(visitor, { page, ref, lang, device }) {
  const data = counters();
  const day = new Date().toISOString().slice(0, 10);
  data.analytics ||= {};
  const d = (data.analytics[day] ||= { pageviews: 0, visitors: [], pages: {}, referrers: {}, languages: {}, devices: {} });
  const id = createHash('sha256').update(visitor).digest('hex').slice(0, 12);
  d.pageviews += 1;
  if (!d.visitors.includes(id) && d.visitors.length < 20000) d.visitors.push(id);
  bump(d.pages, page); bump(d.referrers, ref); bump(d.languages, lang); bump(d.devices, device);
  data.analytics = Object.fromEntries(Object.entries(data.analytics).sort().slice(-90));
  save(data);
}

// ---------- server RoomCast che hanno scelto di farsi contare ----------
const servers = new Map();         // codice casuale -> ultimo segnale

export function addPing(id, info) {
  if (!servers.has(id) && servers.size >= 5000) return;
  servers.set(id, { ...info, at: Date.now() });
}

export function live() {
  const now = Date.now();
  for (const [id, s] of servers) if (now - s.at > 12 * 60 * 1000) servers.delete(id);
  for (const [key, at] of viewers) if (now - at > 40 * 1000) viewers.delete(key);
  const list = [...servers.values()];
  return {
    servers: list.length,
    rooms: list.reduce((n, s) => n + s.rooms, 0),
    playing: list.reduce((n, s) => n + s.playing, 0),
    visitorsOnline: viewers.size,
  };
}
