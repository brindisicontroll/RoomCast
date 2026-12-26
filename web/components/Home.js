import content from '@/lib/content.json';
import Gallery from './Gallery';
import Stats from './Stats';
import RoomsDemo from './RoomsDemo';
import DownloadButton from './DownloadButton';
import Downloads from './Downloads';

export default function Home({ lang }) {
  const t = content[lang];
  const it = lang === 'it';
  return (
    <main className="wrap">
      <div className="hero">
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

      <Stats lang={lang} />

      <section id="try">
        <h2>{it ? 'Provalo qui, senza installare niente.' : 'Try it here, nothing to install.'}</h2>
        <p className="intro">{it
          ? 'È una simulazione: muovi i volumi, scegli una zona, silenzia una stanza. Nessun suono esce dal tuo computer.'
          : 'This is a simulation: move the volumes, pick a zone, mute a room. No sound comes out of your computer.'}</p>
        <RoomsDemo lang={lang} />
        <p style={{ marginTop: 20 }}><a className="btn" href={it ? '/demo' : '/en/demo'}>{it ? 'Le altre demo' : 'More demos'}</a></p>
      </section>

      <section id="how">
        <h2>{t.howt}</h2>
        <p className="intro">{t.howi}</p>
        <ol className="flow">{t.steps.map(([h, p]) => <li key={h}><h3>{h}</h3><p className="mu">{p}</p></li>)}</ol>
      </section>

      <section id="features">
        <h2>{t.featt}</h2>
        <dl className="features">{t.feats.map(([h, p]) => <div key={h}><dt>{h}</dt><dd>{p}</dd></div>)}</dl>
      </section>

      <section>
        <Gallery className="gallery" captions items={t.gal.map(([n, c]) => ({ src: `/shots/${n}-${lang}.png`, alt: c }))} />
        <p className="mu small" style={{ marginTop: 16 }}>{t.demo}</p>
      </section>

      <section id="download">
        <h2>{t.dlt}</h2>
        <p className="intro">{t.dli}</p>
        <Downloads lang={lang} rows={t.rows} smart={t.smart} sec={t.sec} />
      </section>

      <section className="friends">
        <h2>{it ? 'Progetti amici' : 'Friends of the project'}</h2>
        <a className="friend" href="https://musicflow.stuporeh.cloud" rel="noopener" target="_blank">
          <strong>{it ? '🎧 Stanco dei soliti servizi di musica?' : '🎧 Tired of the usual music services?'}</strong>
          <span className="mu">{it ? 'Prova MusicFlow: testi a tempo, Jam con gli amici, PC e telefono collegati. Ora in beta chiusa su Discord.' : 'Try MusicFlow: synced lyrics, Jam with friends, PC and phone connected. Now in closed beta on Discord.'}</span>
          <span className="go">musicflow.stuporeh.cloud →</span>
        </a>
      </section>

      <section className="coffee">
        <h2>{it ? 'Ti è utile RoomCast?' : 'Is RoomCast useful to you?'}</h2>
        <p className="intro">{it ? 'È gratis e resta gratis. Se vuoi dare una mano a portarlo avanti, puoi offrirmi un caffè.' : 'It is free and stays free. If you want to help keep it going, you can buy me a coffee.'}</p>
        <a className="btn p" href="https://ko-fi.com/brindisicontroll" rel="noopener">{it ? '☕ Offrimi un caffè' : '☕ Buy me a coffee'}</a>
      </section>
    </main>
  );
}
