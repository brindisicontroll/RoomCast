'use client';
import { useState } from 'react';

// Le risposte vengono dalle guide in docs/: se cambiano quelle, vanno cambiate anche qui.
const L = {
  it: {
    title: 'Domande frequenti.', search: 'Cerca nelle domande', none: 'Nessuna risposta trovata. Prova le guide o chiedi su Discord.', help: 'Non trovo il server: aiuto guidato',
    list: [
      ['Serve internet?', 'Solo per installare, per il primo download di snapclient e per gli aggiornamenti.'],
      ['Funziona con Spotify o YouTube?', 'Sì, se l’app sull’iPhone o sul Mac può trasmettere via AirPlay. RoomCast riceve AirPlay, non si collega ai servizi musicali.'],
      ['Posso usare il PC Windows come sorgente?', 'No, per ora la sorgente è AirPlay. Il PC fa da cassa e da telecomando.'],
      ['Quante stanze posso avere?', 'RoomCast non mette un limite.'],
      ['Posso avere più server?', 'Sì, ognuno è indipendente. L’app ne usa uno alla volta.'],
      ['Sento un’eco tra due stanze', 'Regola il ritardo della singola stanza.'],
      ['La musica va a scatti', 'Aumenta il buffer (800-1000 ms) e, se puoi, usa il cavo.'],
      ['Posso ascoltare da fuori casa?', 'Non esporre il server su internet. Da fuori casa usa una VPN.'],
      ['Quanto costa?', 'Niente. È gratuito e a codice aperto, con licenza GPL-3.0.'],
      ['È collegato ad Apple o a Snapcast?', 'No. AirPlay è un marchio di Apple. RoomCast usa i progetti liberi Snapcast e Shairport Sync.'],
    ],
  },
  en: {
    title: 'Questions and answers.', search: 'Search the questions', none: 'No answer found. Try the guides or ask on Discord.', help: 'Server not found: guided help',
    list: [
      ['Do I need the internet?', 'Only to install, for the first snapclient download and for updates.'],
      ['Does it work with Spotify or YouTube?', 'Yes, if the app on your iPhone or Mac can send over AirPlay. RoomCast receives AirPlay, it does not connect to music services.'],
      ['Can a Windows PC be the source?', 'No, the source is AirPlay for now. The PC is a speaker and a remote.'],
      ['How many rooms can I have?', 'RoomCast sets no limit.'],
      ['Can I have more than one server?', 'Yes, each one is independent. The app uses one at a time.'],
      ['I hear an echo between two rooms', 'Adjust the delay of that room.'],
      ['The music stutters', 'Raise the buffer (800-1000 ms) and use a cable if you can.'],
      ['Can I listen away from home?', 'Do not expose the server to the internet. Use a VPN from outside.'],
      ['What does it cost?', 'Nothing. It is free and open source, under the GPL-3.0 licence.'],
      ['Is it affiliated with Apple or Snapcast?', 'No. AirPlay is a trademark of Apple. RoomCast uses the open projects Snapcast and Shairport Sync.'],
    ],
  },
};

const plain = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

export default function Faq({ lang }) {
  const t = L[lang];
  const [q, setQ] = useState('');
  const words = plain(q).split(/\s+/).filter(Boolean);
  const found = t.list.filter(([a, b]) => words.every(w => plain(a + ' ' + b).includes(w)));
  return (
    <section id="faq" className="faqgrid">
      <div className="faqside">
        <h2>{t.title}</h2>
        <input className="search" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={t.search} aria-label={t.search} />
        <a className="helpbox" href={lang === 'it' ? '/aiuto' : '/en/help'}><span>{t.help}</span><b aria-hidden="true">→</b></a>
      </div>
      <div className="faq">
        {found.map(([a, b]) => <details key={a}><summary>{a}</summary><p>{b}</p></details>)}
        <p className="mu" role="status">{found.length ? '' : t.none}</p>
      </div>
    </section>
  );
}
