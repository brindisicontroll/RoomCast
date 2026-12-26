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
