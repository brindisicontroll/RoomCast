'use client';
import { useEffect, useState } from 'react';
import LivePanel from './LivePanel';

export default function Stats({ lang }) {
  const it = lang === 'it';
  const [data, setData] = useState(null);
  useEffect(() => {
    let alive = true;
    const load = () => !document.hidden && fetch('/api/stats').then(r => r.json()).then(d => alive && setData(d)).catch(() => {});
    load();
    const timer = setInterval(load, 10000);
    return () => { alive = false; clearInterval(timer); };
  }, []);

  const number = n => (n === undefined || n === null ? '–' : n.toLocaleString(it ? 'it-IT' : 'en-GB'));
  const repo = data?.repo;
  const latest = repo?.releases?.[0];
  const facts = [
    [latest?.version ?? '–', it ? 'ultima versione' : 'latest version'],
    [number(data?.downloads), it ? 'download' : 'downloads'],
    [number(repo?.stars), it ? (repo?.stars === 1 ? 'stella su GitHub' : 'stelle su GitHub') : repo?.stars === 1 ? 'GitHub star' : 'GitHub stars'],
    [number(data?.views), it ? 'visite' : 'visits'],
  ];
  return (
    <section aria-label={it ? 'Numeri del progetto' : 'Project numbers'} className="stats">
      <LivePanel lang={lang} live={data?.live}>
        <ul className="facts">{facts.map(([v, k]) => <li key={k}><b>{v}</b> {k}</li>)}</ul>
      </LivePanel>
    </section>
  );
}
