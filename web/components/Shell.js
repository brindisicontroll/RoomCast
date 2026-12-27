import content from '@/lib/content.json';
import NavBar from './NavBar';
import ViewBeacon from './ViewBeacon';
import Consent from './Consent';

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
            <p>
              <a href="https://ko-fi.com/brindisicontroll" rel="noopener">{lang === 'it' ? '☕ Offrimi un caffè' : '☕ Buy me a coffee'}</a> ·{' '}
              <a href="https://discord.gg/CVdWTMRxrd" rel="noopener">Discord</a> ·{' '}
              <a href={`${base}/privacy`}>Privacy</a> ·{' '}
              <a href={`${base}/terms`}>{lang === 'it' ? 'Termini' : 'Terms'}</a> · <a href="https://github.com/brindisicontroll/RoomCast">GitHub</a> ·{' '}
              <a href={`${base}/docs`}>{lang === 'it' ? 'Guide' : 'Guides'}</a> ·{' '}
              <a href="https://www.gnu.org/licenses/gpl-3.0.html">GPL-3.0</a> · <a href="https://github.com/snapcast/snapcast">Snapcast</a> ·{' '}
              <a href="https://github.com/snapcast/snapdroid/tree/v0.29.0.2">Snapdroid</a>
            </p>
            <p>{lang === 'it' ? 'Un progetto di' : 'A project by'} <a href="https://easysolutions.brindisicontroll.eu/roomcast" rel="noopener">brindisicontroll × EasySolutions</a></p>
            <p>{t.foot}</p>
            <Consent lang={lang} />
          </div>
        </footer>
        <ViewBeacon />
      </body>
    </html>
  );
}
