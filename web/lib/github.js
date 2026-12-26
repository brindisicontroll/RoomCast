// Dati pubblici della repository: versioni, download per file, stelle. Tenuti in memoria 10 minuti
// (senza accesso GitHub concede 60 richieste all'ora).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { DATA } from './store';

const REPO = process.env.GITHUB_REPO || 'brindisicontroll/RoomCast';
let cache = { at: 0, data: null };
// l'ultima risposta buona resta su disco: dopo un riavvio i numeri ci sono anche se GitHub rifiuta
const SAVED = path.join(DATA, 'github.json');
try { cache.data = JSON.parse(readFileSync(SAVED, 'utf8')); } catch {}
const keep = data => {
  try { mkdirSync(DATA, { recursive: true }); writeFileSync(SAVED, JSON.stringify(data)); } catch (e) { console.error('github.json:', e.message); }
  return data;
};
let running = null;

const get = async path => {
  const res = await fetch(`https://api.github.com/repos/${REPO}${path}`, {
    headers: { 'User-Agent': 'RoomCast-web', Accept: 'application/vnd.github+json' },
    signal: AbortSignal.timeout(8000), cache: 'no-store',
  });
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  return res.json();
};

const notes = (body, lang) => {
  const part = body.match(new RegExp(`<!-- roomcast:${lang} -->([\\s\\S]*?)(?=<!-- roomcast:|$)`));
  return (part ? part[1] : body).replace(/<!--[\s\S]*?-->/g, '').split('\n## Download')[0]
    .replace(/^#+\s*.*$/gm, '').replace(/[`*]/g, '').trim().slice(0, 600);
};

async function load() {
  const [repo, releases] = await Promise.all([get(''), get('/releases?per_page=30')]);
  const published = releases.filter(r => !r.draft && !r.prerelease);
  // per ogni piattaforma l'ultima versione che ne contiene il file: un rilascio può non toccarle tutte
  const latest = name => {
    const r = published.find(r => r.assets.some(a => name.test(a.name)));
    return r ? { version: r.tag_name.replace(/^v/, ''), date: (r.published_at || '').slice(0, 10) } : null;
  };
  return {
    versions: {
      server: latest(/^roomcast_.*\.deb$|^roomcast-server-.*\.tar\.gz$/),
      windows: latest(/^RoomCast-Setup\.exe$/),
      android: latest(/^RoomCast\.apk$/),
    },
    stars: repo.stargazers_count,
    forks: repo.forks_count,
    githubDownloads: published.flatMap(r => r.assets).filter(a => a.name !== 'SHA256SUMS.txt').reduce((n, a) => n + a.download_count, 0),
    releases: published.slice(0, 6).map(r => ({
      version: r.tag_name.replace(/^v/, ''),
      date: (r.published_at || '').slice(0, 10),
      level: (r.body || '').match(/roomcast:level=(\w+)/)?.[1] || 'fix',
      url: r.html_url,
      it: notes(r.body || '', 'it'),
      en: notes(r.body || '', 'en'),
      downloads: r.assets.filter(a => a.name !== 'SHA256SUMS.txt').reduce((n, a) => n + a.download_count, 0),
    })),
  };
}

export async function github() {
  if (cache.data && Date.now() - cache.at < 10 * 60 * 1000) return cache.data;
  running ||= load()
    .then(data => (cache = { at: Date.now(), data: keep(data) }).data)
    .catch(() => { cache.at = Date.now() - 8 * 60 * 1000; return cache.data; })   // riprova fra 2 minuti
    .finally(() => { running = null; });
  return running;
}
