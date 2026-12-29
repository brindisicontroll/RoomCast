import content from '@/lib/content.json';
import Gallery from './Gallery';
import Stats from './Stats';
import DownloadButton from './DownloadButton';
import Downloads from './Downloads';
import FloorPlan from './FloorPlan';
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

      <FloorPlan lang={lang} />

      <section id="features">
        <h2>{t.featt}</h2>
        <dl className="bento">{t.feats.map(([h, p]) => <div key={h}><dt>{h}</dt><dd>{p}</dd></div>)}</dl>
      </section>

      <section>
        <Gallery className="gallery" captions items={t.gal.map(([n, c]) => ({ src: `/shots/${n}-${lang}.png`, alt: c }))} />
        <p className="mu small" style={{ marginTop: 16 }}>{t.demo}</p>
      </section>

      <Privacy lang={lang} />

      <section id="before">
        <h2>{it ? 'Prima di iniziare' : 'Before you start'}</h2>
        <p className="intro">{it ? 'Perché tutto si trovi, controlla queste tre cose.' : 'For everything to find each other, check these three things.'}</p>
        <dl className="features">
          <div><dt>{it ? 'Stessa rete' : 'Same network'}</dt><dd>{it ? 'Server, stanze e dispositivi (iPhone, Mac, telefono, PC) sullo stesso router, via Wi-Fi o cavo.' : 'Server, rooms and devices (iPhone, Mac, phone, PC) on the same router, over Wi-Fi or cable.'}</dd></div>
          <div><dt>{it ? 'Stessa subnet' : 'Same subnet'}</dt><dd>{it ? 'Gli indirizzi devono iniziare allo stesso modo, per esempio tutti 192.168.1.x. Con 192.168.2.x non si trovano. Sul telefono l’indirizzo è nelle impostazioni Wi-Fi.' : 'Addresses must start the same way, for example all 192.168.1.x. With 192.168.2.x they will not find each other. A phone shows its address in the Wi-Fi settings.'}</dd></div>
          <div><dt>{it ? 'Attenzione a' : 'Watch out for'}</dt><dd>{it ? 'Rete ospiti, ripetitori con una rete separata e VPN attive.' : 'Guest networks, repeaters with a separate network and active VPNs.'}</dd></div>
        </dl>
      </section>

      <section id="download">
        <h2>{t.dlt}</h2>
        <p className="intro">{t.dli}</p>
        <Downloads lang={lang} rows={t.rows} smart={t.smart} sec={t.sec} />
      </section>

      <Status lang={lang} />

      <Timeline lang={lang} />

      <Faq lang={lang} />

      <section className="coffee">
        <div>
          <h2>{it ? 'Sempre gratis.' : 'Always free.'}</h2>
          <p className="intro">{it ? 'Niente versioni a pagamento, niente funzioni bloccate, niente pubblicità. Il codice è tutto pubblico. Se vuoi dare una mano a portarlo avanti, puoi offrirmi un caffè.' : 'No paid edition, no locked features, no ads. All the code is public. If you want to help keep it going, you can buy me a coffee.'}</p>
        </div>
        <a className="btn p" href="https://ko-fi.com/brindisicontroll" rel="noopener">{it ? '☕ Offrimi un caffè' : '☕ Buy me a coffee'}</a>
      </section>
    </main>
  );
}
