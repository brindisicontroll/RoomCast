'use client';
import { useState } from 'react';

const L = {
  it: { title: 'Scegli dove suona.', intro: 'Tocca una stanza per accenderla o spegnerla. È un esempio: nel programma le stanze hanno i nomi che dai tu.', on: 'suona', off: 'in silenzio', none: 'La casa è in silenzio.', count: n => (n === 1 ? '1 stanza in sincrono' : `${n} stanze in sincrono`), rooms: { living: 'Soggiorno', kitchen: 'Cucina', bed: 'Camera', study: 'Studio', bath: 'Bagno' } },
  en: { title: 'Choose where it plays.', intro: 'Tap a room to switch it on or off. This is an example: in the app, rooms have the names you give them.', on: 'playing', off: 'silent', none: 'The house is silent.', count: n => (n === 1 ? '1 room in sync' : `${n} rooms in sync`), rooms: { living: 'Living room', kitchen: 'Kitchen', bed: 'Bedroom', study: 'Study', bath: 'Bathroom' } },
};

export default function FloorPlan({ lang }) {
  const t = L[lang];
  const [on, setOn] = useState({ living: true, kitchen: true });
  const count = Object.values(on).filter(Boolean).length;
  return (
    <section id="plan">
      <h2>{t.title}</h2>
      <p className="intro">{t.intro}</p>
      <div className="plan">
        {Object.entries(t.rooms).map(([id, name]) => (
          <button key={id} type="button" className={id} aria-pressed={Boolean(on[id])} onClick={() => setOn(s => ({ ...s, [id]: !s[id] }))}>
            <span className="spk" aria-hidden="true"><i /><i /></span>
            <strong>{name}</strong>
            <small>{on[id] ? t.on : t.off}</small>
          </button>
        ))}
      </div>
      <p className="mu" role="status" style={{ marginTop: 16 }}>{count ? t.count(count) : t.none}</p>
    </section>
  );
}
