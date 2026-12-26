'use client';
import { useState } from 'react';

const wave = Array.from({ length: 48 }, (_, i) => 18 + Math.abs(Math.sin(i * 0.7) * Math.cos(i * 0.23)) * 70);

export default function SyncDemo({ lang }) {
  const it = lang === 'it';
  const [delay, setDelay] = useState(180);
  const aligned = Math.abs(delay) <= 10;
  return (
    <div className="demo">
      {[[it ? 'Salotto' : 'Living room', 0], [it ? 'Cucina' : 'Kitchen', delay]].map(([name, shift]) => (
        <div className="track" key={name}>
          <span>{name}</span>
          <svg viewBox="0 0 480 100" preserveAspectRatio="none" aria-hidden="true">
            <g style={{ transform: `translateX(${shift / 4}px)` }}>{wave.map((h, i) => <rect key={i} x={i * 10 + 2} y={50 - h / 2} width="5" height={h} rx="2.5" />)}</g>
          </svg>
        </div>
      ))}
      <label className="slider"><span>{it ? 'Ritardo cucina' : 'Kitchen delay'}</span><input type="range" min="-300" max="300" step="10" value={delay} onChange={e => setDelay(+e.target.value)} /><output>{delay} ms</output></label>
      <p className={aligned ? 'ok' : 'mu'}>{aligned ? (it ? 'In sincronia: niente eco.' : 'In sync: no echo.') : (it ? 'Si sente l’eco: porta il ritardo a zero.' : 'You would hear an echo: bring the delay to zero.')}</p>
    </div>
  );
}
