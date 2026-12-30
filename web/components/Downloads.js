'use client';
import { useEffect, useState } from 'react';

// Ogni numero dichiara da dove viene: true = misurato, false = stima.
// Misure del 26/12/2026: server su mini PC (AMD Ryzen 7 6800H, un core assegnato), pacchetto Windows 0.3.0.
const L = {
  it: {
    guess: 'stima', step1: 'Installa il server', step2: 'Aggiungi le stanze', more: 'Consumi e dimensioni', what: 'Voce', copy: 'Copia', copied: 'Copiato', down: 'Da scaricare', disk: 'Spazio occupato', ram: 'Memoria', cpu: 'Processore', speed: 'Reattività',
    win: 'Scarica per Windows', andr: 'Scarica per Android', srv: 'Scarica l’archivio', sums: 'Impronte SHA-256 dei file',
    winSpeed: 'stato aggiornato ogni 2 s', srvSpeed: 'risposta in 0,5 ms (sul server)', buffer: 'audio con buffer di 500 ms, regolabile',
    core: '% di un core', pi: 'Su Raspberry Pi 4', part: 'RoomCast 25 + Snapcast 22 + AirPlay 21',
    note: 'I numeri senza indicazione sono misurati sui file pubblicati e su un server in funzione; «stima» è un valore non ancora verificato su quel dispositivo. I consumi cambiano con l’hardware.',
  },
  en: {
    guess: 'estimate', step1: 'Install the server', step2: 'Add your rooms', more: 'Usage and sizes', what: 'Item', copy: 'Copy', copied: 'Copied', down: 'Download', disk: 'Disk space', ram: 'Memory', cpu: 'Processor', speed: 'Responsiveness',
    win: 'Download for Windows', andr: 'Download for Android', srv: 'Download the archive', sums: 'SHA-256 checksums',
    winSpeed: 'state refreshed every 2 s', srvSpeed: '0.5 ms response (on the server)', buffer: 'audio with a 500 ms buffer, adjustable',
    core: '% of one core', pi: 'On a Raspberry Pi 4', part: 'RoomCast 25 + Snapcast 22 + AirPlay 21',
    note: 'Unmarked figures are measured on the published files and a running server; “estimate” is a value not yet verified on that device. Usage varies with hardware.',
  },
};

const ICONS = {
  server: 'M4 4h16v6H4V4zm0 10h16v6H4v-6zm3-7.8v1.6h1.6V6.200H7zm0 10v1.600h1.600v-1.600H7z',
  windows: 'M3 5.5l7.5-1v7H3v-6zm8.500-1.150L21 3v8.500h-9.500V4.350zM3 12.500h7.500v7l-7.500-1v-6zm8.500 0H21V21l-9.500-1.350V12.500z',
  android: 'M7 9h10v8a1 1 0 01-1 1h-1v3h-2v-3h-2v3H9v-3H8a1 1 0 01-1-1V9zm-3 0h2v6H4V9zm14 0h2v6h-2V9zM8.500 3.500l1.3 1.8A6 6 0 0112 4.800a6 6 0 012.200.5l1.300-1.8.8.6-1.2 1.700A5 5 0 0117 8H7a5 5 0 011.900-2.200L7.7 4.100l.8-.6z',
  room: 'M6 3h12v18H6V3zm6 3.500a1.500 1.500 0 100 3 1.500 1.500 0 000-3zm0 5.500a4 4 0 100 8 4 4 0 000-8zm0 2.500a1.500 1.500 0 110 3 1.500 1.500 0 010-3z',
};

export default function Downloads({ lang, rows, smart, sec }) {
  const t = L[lang];
  const [sizes, setSizes] = useState({});
  const [versions, setVersions] = useState({});
  const [copied, setCopied] = useState(null);
  useEffect(() => { fetch('/api/stats').then(r => r.json()).then(d => { setSizes(d.sizes || {}); setVersions(d.repo?.versions || {}); }).catch(() => {}); }, []);
  // le stanze Linux usano lo script servito dal server: hanno la sua versione
  const version = id => versions[id === 'room' ? 'server' : id];
  const day = d => new Date(d + 'T12:00:00').toLocaleDateString(lang === 'it' ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'short' });
  const size = (key, fallback) => {
    const n = sizes[key] || fallback;
    const [v, u] = n >= 1e6 ? [n / 1e6, 'MB'] : [n / 1e3, 'KB'];
    return `${v.toLocaleString(lang === 'it' ? 'it-IT' : 'en-GB', { maximumFractionDigits: v < 10 ? 1 : 0 })} ${u}`;
  };
  const [server, windows, android, room] = rows;
  const cards = [
    { id: 'server', row: server, wide: true, button: { href: '/download/server', text: t.srv }, metrics: [
      [t.down, size('server', 30000), true],
      [t.ram, '≈ 70 MB', true, t.part],
      [t.cpu, `≈ 3,4${t.core}`.replace('3,4', lang === 'it' ? '3,4' : '3.4'), true],
      [t.speed, t.srvSpeed, true, t.buffer],
      [t.pi, lang === 'it' ? '5–15% di un core' : '5–15% of one core', false],
    ] },
    { id: 'windows', row: windows, button: { href: '/download/windows', text: t.win, primary: true }, metrics: [
      [t.down, size('windows', 35425866), true], [t.disk, '≈ 140 MB', true], [t.ram, '100–160 MB', false],
      [t.cpu, lang === 'it' ? 'meno del 2%' : 'under 2%', false], [t.speed, t.winSpeed, true],
    ] },
    { id: 'android', row: android, button: { href: '/download/android', text: t.andr }, metrics: [
      [t.down, size('android', 3281850), true], [t.disk, '6–10 MB', false], [t.ram, '60–120 MB', false],
      [t.cpu, lang === 'it' ? '2–5% in riproduzione' : '2–5% while playing', false], [t.speed, lang === 'it' ? 'comandi in meno di 100 ms sul Wi-Fi' : 'commands under 100 ms on Wi-Fi', false],
    ] },
    { id: 'room', row: room, metrics: [
      [t.down, lang === 'it' ? 'meno di 2 MB' : 'under 2 MB', false], [t.ram, '5–15 MB', false],
      [t.cpu, lang === 'it' ? '1–5% su Raspberry Pi' : '1–5% on a Raspberry Pi', false], [t.speed, t.buffer, true],
    ] },
  ];
  const copy = (id, text) => navigator.clipboard?.writeText(text).then(() => { setCopied(id); setTimeout(() => setCopied(null), 1500); });
  const [srv, ...rooms] = cards;
  const head = c => (
    <header>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path fillRule="evenodd" d={ICONS[c.id]} /></svg>
      <div>
        <h4>{c.row.name}</h4>
        {version(c.id) && <span className="ver">v{version(c.id).version} · {day(version(c.id).date)}</span>}
      </div>
    </header>
  );
  const code = c => (
    <div className="cmd">
      <pre>{c.row.code}</pre>
      <button type="button" onClick={() => copy(c.id, c.row.code)}>{copied === c.id ? t.copied : t.copy}</button>
    </div>
  );
  return (
    <>
      <h3 className="step"><b>1</b>{t.step1}</h3>
      <article className="platform server">
        <div>{head(srv)}<p className="mu">{srv.row.text}</p><a className="btn" href={srv.button.href}>{srv.button.text}</a></div>
        {code(srv)}
      </article>
      <h3 className="step"><b>2</b>{t.step2}</h3>
      <div className="platforms">
        {rooms.map(c => (
          <article key={c.id} className="platform">
            {head(c)}
            <p className="mu">{c.row.text}</p>
            {c.row.code ? code(c) : <a className={`btn${c.button.primary ? ' p' : ''}`} href={c.button.href}>{c.button.text}</a>}
          </article>
        ))}
      </div>
      <details className="specs">
        <summary>{t.more}</summary>
        {cards.map(c => (
          <dl key={c.id}>
            <h4>{c.row.name}</h4>
            {c.metrics.map(([name, value, real, extra]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd><b>{value}</b>{!real && <span className="src">{t.guess}</span>}{extra && <small>{extra}</small>}</dd>
              </div>
            ))}
          </dl>
        ))}
        <p className="mu small">{t.note}</p>
      </details>
      <p className="mu small" style={{ marginTop: 20 }}>{smart}<br />{sec}<br /><a href="/download/checksums">{t.sums}</a></p>
    </>
  );
}
