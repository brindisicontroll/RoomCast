'use client';
import { useRef, useState } from 'react';

// Una schermata grande alla volta, scelta con le schede; al tocco si ingrandisce.
const L = {
  it: { title: 'L’app, schermata per schermata.', text: {
    home: 'Volume e muto di ogni stanza, zone, brano in riproduzione e un volume di gruppo che mantiene le proporzioni.',
    server: 'Accendi, spegni e rinomina il server, regola il buffer e il ritardo di ogni stanza per togliere l’eco.',
    welcome: 'Trova il server da sola: nessun indirizzo da scrivere.',
    settings: 'Avvio automatico, notifiche, lingua, scorciatoie da tastiera e aggiornamenti.',
  } },
  en: { title: 'The app, screen by screen.', text: {
    home: 'Volume and mute for every room, zones, the track now playing and a group volume that keeps the proportions.',
    server: 'Start, stop and rename the server, tune the buffer and each room’s delay to remove echo.',
    welcome: 'It finds the server by itself: no address to type.',
    settings: 'Start at login, notifications, language, keyboard shortcuts and updates.',
  } },
};

export default function Showcase({ lang, shots, note }) {
  const t = L[lang];
  const [at, setAt] = useState(0);
  const box = useRef(null);
  const [name, label] = shots[at];
  const src = `/shots/${name}-${lang}.png`;
  return (
    <section id="app">
      <h2>{t.title}</h2>
      <div className="tabs" role="tablist">
        {shots.map(([n, c], i) => <button key={n} type="button" role="tab" aria-selected={i === at} onClick={() => setAt(i)}>{c}</button>)}
      </div>
      <figure className="stage" role="tabpanel">
        <button type="button" className="thumb" onClick={() => box.current.showModal()} aria-label={label}>
          <img src={src} alt={label} width="1080" height="720" />
        </button>
        <figcaption>{t.text[name]}</figcaption>
      </figure>
      <p className="mu small" style={{ marginTop: 12 }}>{note}</p>
      <dialog ref={box} className="zoom" onClick={() => box.current.close()}>
        <button type="button" className="x" aria-label="×">×</button>
        <img src={src} alt={label} />
      </dialog>
    </section>
  );
}
