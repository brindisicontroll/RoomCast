'use client';
import { useEffect, useState } from 'react';

// Ogni numero dichiara da dove viene: true = misurato, false = stima.
// Misure del 26/12/2026: server su mini PC (AMD Ryzen 7 6800H, un core assegnato), pacchetto Windows 0.3.0.
const L = {
  it: {
    guess: 'stima', mine: 'Il tuo dispositivo', step1: 'Installa il server', step2: 'Aggiungi le stanze', usage: 'Consumi e prestazioni', copy: 'Copia', copied: 'Copiato', down: 'Da scaricare', disk: 'Spazio occupato', ram: 'Memoria', cpu: 'Processore', speed: 'Reattività',
    win: 'Scarica per Windows', andr: 'Scarica per Android', srv: 'Scarica l’archivio', sums: 'Impronte SHA-256 dei file',
    winSpeed: 'stato ogni 2 s', srvSpeed: '0,5 ms', buffer: 'buffer 500 ms',
    core: '% di un core', pi: 'Su Raspberry Pi 4', part: 'RoomCast 25 + Snapcast 22 + AirPlay 21',
    note: 'I numeri senza indicazione sono misurati sui file pubblicati e su un server in funzione; «stima» è un valore non ancora verificato su quel dispositivo. I consumi cambiano con l’hardware.',
  },
  en: {
    guess: 'estimate', mine: 'Your device', step1: 'Install the server', step2: 'Add your rooms', usage: 'Usage and performance', copy: 'Copy', copied: 'Copied', down: 'Download', disk: 'Disk space', ram: 'Memory', cpu: 'Processor', speed: 'Responsiveness',
    win: 'Download for Windows', andr: 'Download for Android', srv: 'Download the archive', sums: 'SHA-256 checksums',
    winSpeed: 'state every 2 s', srvSpeed: '0.5 ms', buffer: '500 ms buffer',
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
  const [os, setOs] = useState(null);
  useEffect(() => {
    const ua = navigator.userAgent;
    // Android si dichiara anche Linux: va controllato prima
    setOs(/Android/i.test(ua) ? 'android' : /Windows/i.test(ua) ? 'windows' : /Linux/i.test(ua) ? 'room' : null);
  }, []);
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
      [t.pi, lang === 'it' ? '5–15% di un core' : '5–15% of one core', false],
      [t.speed, t.srvSpeed, true, t.buffer],
    ] },
    { id: 'windows', row: windows, button: { href: '/download/windows', text: t.win, primary: true }, metrics: [
      [t.down, size('windows', 35425866), true], [t.disk, '≈ 140 MB', true], [t.ram, '100–160 MB', false],
      [t.cpu, lang === 'it' ? 'meno del 2%' : 'under 2%', false], [t.speed, t.winSpeed, true],
    ] },
    { id: 'android', row: android, button: { href: '/download/android', text: t.andr }, metrics: [
      [t.down, size('android', 3281850), true], [t.disk, '6–10 MB', false], [t.ram, '60–120 MB', false],
      [t.cpu, lang === 'it' ? '2–5%' : '2–5%', false], [t.speed, lang === 'it' ? 'meno di 100 ms' : 'under 100 ms', false],
    ] },
    { id: 'room', row: room, metrics: [
      [t.down, lang === 'it' ? '≈ 7,4 MB' : '≈ 7.4 MB', true], [t.ram, '5–15 MB', false],
      [t.cpu, lang === 'it' ? '1–5% su un Pi' : '1–5% on a Pi', false], [t.speed, t.buffer, true],
    ] },
  ];
  const copy = (id, text) => navigator.clipboard?.writeText(text).then(() => { setCopied(id); setTimeout(() => setCopied(null), 1500); });
  const [srv, ...rooms] = cards;
  const head = c => (
    <header>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path fillRule="evenodd" d={ICONS[c.id]} /></svg>
      {os === c.id && <span className="pill mine">{t.mine}</span>}
      {version(c.id) && <span className="pill">v{version(c.id).version} · {day(version(c.id).date)}</span>}
    </header>
  );
  const specs = c => (
    <dl className="meter" aria-label={t.usage}>
      {c.metrics.map(([name, value, real, extra]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}{!real && <span className="src">{t.guess}</span>}{extra && <small>{extra}</small>}</dd>
        </div>
      ))}
    </dl>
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
        <div className="main">
          {head(srv)}
          <h4>{srv.row.name}</h4>
          <p className="mu">{srv.row.text}</p>
        </div>
        {specs(srv)}
        <div className="act">
          {code(srv)}
          <a className="btn" href={srv.button.href}>{srv.button.text}</a>
        </div>
      </article>
      <h3 className="step"><b>2</b>{t.step2}</h3>
      <div className="platforms">
        {rooms.map(c => (
          <article key={c.id} className={`platform${os === c.id ? ' here' : ''}`}>
            {head(c)}
            <div><h4>{c.row.name}</h4><p className="mu">{c.row.text}</p></div>
            {specs(c)}
            {c.row.code ? code(c) : <a className={`btn${c.button.primary ? ' p' : ''}`} href={c.button.href}>{c.button.text}</a>}
          </article>
        ))}
      </div>
      <p className="mu small" style={{ marginTop: 16 }}>{t.note}</p>
      <p className="mu small" style={{ marginTop: 20 }}>{smart}<br />{sec}<br /><a href="/download/checksums">{t.sums}</a></p>
    </>
  );
}
