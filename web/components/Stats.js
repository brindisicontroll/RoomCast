'use client';
import { useEffect, useState } from 'react';

const LEVEL = {
  it: { breaking: 'Obbligatorio', hotfix: 'Hotfix', fix: 'Bug fix', feature: 'Novità' },
  en: { breaking: 'Required', hotfix: 'Hotfix', fix: 'Bug fix', feature: 'New features' },
};

export default function Stats({ lang }) {
  const it = lang === 'it';
  const [data, setData] = useState(null);
  useEffect(() => {
    let alive = true;
    const load = () => !document.hidden && fetch('/api/stats').then(r => r.json()).then(d => alive && setData(d)).catch(() => {});
    load();
    const timer = setInterval(load, 60000);
    return () => { alive = false; clearInterval(timer); };
  }, []);

  const number = n => (n === undefined || n === null ? '–' : n.toLocaleString(it ? 'it-IT' : 'en-GB'));
  const repo = data?.repo;
  const latest = repo?.releases?.[0];
  const tiles = [
    [it ? 'Ultima versione' : 'Latest version', latest?.version ?? '–'],
    [it ? 'Download' : 'Downloads', number(data?.downloads)],
    [it ? 'Stelle su GitHub' : 'GitHub stars', number(repo?.stars)],
    [it ? 'Visite al sito' : 'Site visits', number(data?.views)],
    // solo dai server che hanno scelto di farsi contare
    ...(data?.live?.servers ? [
      [it ? 'Server attivi ora' : 'Servers on now', number(data.live.servers)],
      [it ? 'Stanze in riproduzione' : 'Rooms playing', number(data.live.playing)],
    ] : []),
  ];
  return (
    <section aria-label={it ? 'Numeri del progetto' : 'Project numbers'} className="stats">
      <dl className="tiles">{tiles.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {repo?.releases?.length > 0 && (
        <details className="log">
          <summary>{it ? 'Cosa è cambiato nelle ultime versioni' : 'What changed in recent versions'}</summary>
          <ul>
            {repo.releases.map(r => (
              <li key={r.version}>
                <b>{r.version}</b> <span className={`tag ${r.level}`}>{LEVEL[lang][r.level] ?? r.level}</span>
                <span className="mu small"> {new Date(r.date).toLocaleDateString(it ? 'it-IT' : 'en-GB')} · {number(r.downloads)} download</span>
                <p className="mu">{r[lang]}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
