import content from '@/lib/content.json';
import Gallery from './Gallery';
import Stats from './Stats';
import DownloadButton from './DownloadButton';
import Downloads from './Downloads';
import Showcase from './Showcase';
import Needs from './Needs';
import Before from './Before';
import Timeline from './Timeline';
import Faq from './Faq';
import { Network, Privacy, Status } from './Extra';

export default function Home({ lang }) {
  const t = content[lang];
  const it = lang === 'it';
  return (
    <main className="wrap">
      <div className="hero">
        <div className="waves" aria-hidden="true"><i /><i /><i /><i /></div>
        <div>
          <div className="bars" aria-hidden="true"><i /><i /><i /></div>
          <h1>RoomCast</h1>
          <p className="claim" dangerouslySetInnerHTML={{ __html: t.claim }} />
          <p className="lead" dangerouslySetInnerHTML={{ __html: t.lead }} />
          <div className="btns">
            <DownloadButton lang={lang} />
            <a className="btn" href="#download">{t.server}</a>
          </div>
        </div>
        <Gallery className="shots" items={[
          { src: `/shots/server-${lang}.png`, alt: t.gal[1][1] },
          { src: `/shots/home-${lang}.png`, alt: t.gal[0][1] },
        ]} />
      </div>

      <a className="friend" href="https://musicflow.stuporeh.cloud" rel="noopener" target="_blank">
        <span className="msg"><strong>{it ? 'Stanco dei soliti servizi di musica?' : 'Tired of the usual music services?'}</strong> <span className="mu">{it ? 'Prova MusicFlow: testi a tempo, Jam con gli amici, PC e telefono collegati. In beta chiusa.' : 'Try MusicFlow: synced lyrics, Jam with friends, PC and phone connected. In closed beta.'}</span></span>
        <span className="go">{it ? 'Scopri' : 'Discover'} →</span>
      </a>

      <Stats lang={lang} />

      <section id="how">
        <h2>{t.howt}</h2>
        <p className="intro">{t.howi}</p>
        <ol className="flow">{t.steps.map(([h, p]) => <li key={h}><h3>{h}</h3><p className="mu">{p}</p></li>)}</ol>
        <Network lang={lang} />
      </section>

      <Showcase lang={lang} shots={t.gal} note={t.demo} />

      <Privacy lang={lang} />

      <Needs lang={lang} />

      <Before lang={lang} />

      <section id="download">
        <h2>{t.dlt}</h2>
        <p className="intro">{t.dli}</p>
        <Downloads lang={lang} rows={t.rows} smart={t.smart} sec={t.sec} />
      </section>

      <Status lang={lang} />

      <Timeline lang={lang} />

      <Faq lang={lang} />

      <section className="coffee">
        <div className="card">
          <svg viewBox="0 0 64 64" aria-hidden="true">
            <path className="steam" d="M23 6c-5 6 5 8 0 15M33 6c-5 6 5 8 0 15M43 6c-5 6 5 8 0 15" />
            <path d="M12 28h40v14a14 14 0 01-14 14H26a14 14 0 01-14-14zM52 32h2a7 7 0 010 14h-3" />
          </svg>
          <h2>{it ? 'Sempre gratis.' : 'Always free.'}</h2>
          <p className="mu">{it ? 'Se vuoi dare una mano a portarlo avanti, puoi offrirmi un caffè.' : 'If you want to help keep it going, you can buy me a coffee.'}</p>
          <ul>{(it ? ['Nessuna versione a pagamento', 'Nessuna funzione bloccata', 'Nessuna pubblicità', 'Codice tutto pubblico'] : ['No paid edition', 'No locked features', 'No ads', 'All code public']).map(x => <li key={x}>{x}</li>)}</ul>
          <div className="btns">
            <a className="btn p" href="https://ko-fi.com/brindisicontroll" rel="noopener">{it ? 'Offrimi un caffè' : 'Buy me a coffee'}</a>
            <a className="btn" href="https://github.com/brindisicontroll/RoomCast" rel="noopener">{it ? 'Guarda il codice' : 'See the code'}</a>
          </div>
        </div>
      </section>
    </main>
  );
}
