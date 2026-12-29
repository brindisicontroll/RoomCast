'use client';
import { useEffect, useState } from 'react';

const L = {
  it: { title: 'Cosa è cambiato.', all: 'Tutte le versioni su GitHub', level: { breaking: 'Obbligatorio', hotfix: 'Hotfix', fix: 'Bug fix', feature: 'Novità' } },
  en: { title: 'What changed.', all: 'All releases on GitHub', level: { breaking: 'Required', hotfix: 'Hotfix', fix: 'Bug fix', feature: 'New features' } },
};

/** Le versioni pubblicate, lette da GitHub. Se non arrivano la sezione non compare. */
export default function Timeline({ lang }) {
  const t = L[lang];
  const [releases, setReleases] = useState([]);
  useEffect(() => { fetch('/api/stats').then(r => r.json()).then(d => setReleases(d.repo?.releases || [])).catch(() => {}); }, []);
  if (!releases.length) return null;
  return (
    <section id="changes">
      <h2>{t.title}</h2>
      <ol className="timeline">
        {releases.slice(0, 4).map(r => (
          <li key={r.version}>
            <p><b>{r.version}</b> <span className={`tag ${r.level}`}>{t.level[r.level] ?? r.level}</span> <span className="mu small">{new Date(r.date + 'T12:00:00').toLocaleDateString(lang === 'it' ? 'it-IT' : 'en-GB')}</span></p>
            <p className="mu notes">{r[lang]}</p>
          </li>
        ))}
      </ol>
      <p className="small"><a href="https://github.com/brindisicontroll/RoomCast/releases" rel="noopener">{t.all}</a></p>
    </section>
  );
}
