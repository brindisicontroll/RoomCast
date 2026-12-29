import content from '@/lib/content.json';
import NavBar from './NavBar';
import ViewBeacon from './ViewBeacon';
import Consent from './Consent';
import Version from './Version';

export default function Shell({ lang, children }) {
  const t = content[lang];
  const home = lang === 'it' ? '/' : '/en';
  const base = lang === 'it' ? '' : '/en';
  return (
    <html lang={lang}>
      <body>
        <NavBar lang={lang} home={home} base={base} t={{ how: t.how, features: t.features, download: t.download, other: t.other }} />
        {children}
        <footer>
          <div className="wrap">
            <div className="cols">
              <div>
                <a className="brand" href={home}><img src="/logo.svg" alt="" width="30" height="30" />RoomCast</a>
                <p>{lang === 'it' ? 'Un progetto di' : 'A project by'} <a href="https://easysolutions.brindisicontroll.eu/roomcast" rel="noopener">brindisicontroll × EasySolutions</a></p>
                <Version lang={lang} />
              </div>
              <ul>
                <li><a href={`${base}/docs`}>{lang === 'it' ? 'Guide' : 'Guides'}</a></li>
                <li><a href={lang === 'it' ? '/aiuto' : '/en/help'}>{lang === 'it' ? 'Non trovo il server' : 'Server not found'}</a></li>
                <li><a href={`${base}/demo`}>Demo</a></li>
                <li><a href="https://discord.gg/CVdWTMRxrd" rel="noopener">Discord</a></li>
                <li><a href="https://ko-fi.com/brindisicontroll" rel="noopener">{lang === 'it' ? '☕ Offrimi un caffè' : '☕ Buy me a coffee'}</a></li>
              </ul>
              <ul>
                <li><a href="https://github.com/brindisicontroll/RoomCast">GitHub</a></li>
                <li><a href="https://www.gnu.org/licenses/gpl-3.0.html">GPL-3.0</a></li>
                <li><a href="https://github.com/snapcast/snapcast">Snapcast</a></li>
                <li><a href="https://github.com/snapcast/snapdroid/tree/v0.29.0.2">Snapdroid</a></li>
                <li><a href={`${base}/privacy`}>Privacy</a></li>
                <li><a href={`${base}/terms`}>{lang === 'it' ? 'Termini' : 'Terms'}</a></li>
              </ul>
            </div>
            <p>{t.foot}</p>
            <Consent lang={lang} />
          </div>
        </footer>
        <ViewBeacon />
      </body>
    </html>
  );
}
