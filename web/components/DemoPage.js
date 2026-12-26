import RoomsDemo from './RoomsDemo';
import SyncDemo from './SyncDemo';
import UpdateDemo from './UpdateDemo';

export default function DemoPage({ lang }) {
  const it = lang === 'it';
  return (
    <main className="wrap">
      <section className="first">
        <h1 className="page">{it ? 'Demo interattive' : 'Interactive demos'}</h1>
        <p className="intro">{it ? 'Simulazioni di come funziona RoomCast. Nessun suono e nessun server: tutto succede nel browser.' : 'Simulations of how RoomCast works. No sound and no server: everything happens in your browser.'}</p>
        <RoomsDemo lang={lang} />
      </section>
      <section>
        <h2>{it ? 'Togli l’eco' : 'Remove the echo'}</h2>
        <p className="intro">{it ? 'Ogni cassa ha il suo ritardo. In RoomCast lo regoli stanza per stanza.' : 'Every speaker has its own delay. In RoomCast you tune it room by room.'}</p>
        <SyncDemo lang={lang} />
      </section>
      <section>
        <h2>{it ? 'Gli avvisi di aggiornamento' : 'Update notices'}</h2>
        <p className="intro">{it ? 'Scegli la gravità e guarda cosa vede chi usa l’app.' : 'Pick a level and see what users get.'}</p>
        <UpdateDemo lang={lang} />
      </section>
    </main>
  );
}
