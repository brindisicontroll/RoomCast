'use client';
import { useState } from 'react';

const TEXT = {
  it: { all: 'Tutta la casa', day: 'Zona giorno', night: 'Zona notte', group: 'Volume del gruppo', play: 'Riproduci', pause: 'Pausa', mute: 'Muto', unmute: 'Riattiva', track: "Sere d'agosto", now: 'In riproduzione', idle: 'In pausa', rooms: ['Salotto', 'Cucina', 'Studio', 'Camera'] },
  en: { all: 'Whole home', day: 'Living area', night: 'Bedrooms', group: 'Group volume', play: 'Play', pause: 'Pause', mute: 'Mute', unmute: 'Unmute', track: 'August Evenings', now: 'Now playing', idle: 'Paused', rooms: ['Living room', 'Kitchen', 'Office', 'Bedroom'] },
};

export default function RoomsDemo({ lang }) {
  const t = TEXT[lang];
  const [rooms, setRooms] = useState(() => [55, 38, 62, 30].map((volume, id) => ({ id, volume, muted: false })));
  const [zone, setZone] = useState('all');
  const [playing, setPlaying] = useState(true);
  const ids = { all: [0, 1, 2, 3], day: [0, 1], night: [3] }[zone];
  const shown = rooms.filter(r => ids.includes(r.id));
  const average = Math.round(shown.reduce((n, r) => n + r.volume, 0) / shown.length);
  const change = (id, patch) => setRooms(list => list.map(r => (r.id === id ? { ...r, ...patch } : r)));
  // il volume di gruppo sposta tutte le stanze della stessa quantità: le proporzioni restano
  const group = value => setRooms(list => list.map(r => (ids.includes(r.id) ? { ...r, volume: Math.max(0, Math.min(100, r.volume + value - average)) } : r)));

  return (
    <div className={`demo${playing ? ' on' : ''}`}>
      <div className="now">
        <button type="button" className="btn p" onClick={() => setPlaying(!playing)}>{playing ? t.pause : t.play}</button>
        <div><span className="mu small">{playing ? t.now : t.idle}</span><strong>{t.track}</strong></div>
        <span className="eq" aria-hidden="true"><i /><i /><i /><i /><i /></span>
      </div>
      <div className="chips">{['all', 'day', 'night'].map(z => <button type="button" key={z} aria-pressed={zone === z} onClick={() => setZone(z)}>{t[z]}</button>)}</div>
      <label className="slider"><span>{t.group}</span><input type="range" min="0" max="100" value={average} onChange={e => group(+e.target.value)} /><output>{average}%</output></label>
      <div className="cards">
        {shown.map(r => (
          <div className={`room${r.muted ? ' muted' : ''}`} key={r.id}>
            <div className="head"><strong>{t.rooms[r.id]}</strong><span className="eq" aria-hidden="true"><i /><i /><i /><i /><i /></span></div>
            <label className="slider"><input type="range" min="0" max="100" value={r.volume} aria-label={t.rooms[r.id]} onChange={e => change(r.id, { volume: +e.target.value })} /><output>{r.volume}%</output></label>
            <button type="button" className="mute" aria-pressed={r.muted} onClick={() => change(r.id, { muted: !r.muted })}>{r.muted ? t.unmute : t.mute}</button>
          </div>
        ))}
      </div>
    </div>
  );
}
