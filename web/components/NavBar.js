'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

export default function NavBar({ lang, home, base, t }) {
  const path = usePathname();
  // il pulsante del pannello compare solo sui dispositivi da cui si è già entrati
  const [panel, setPanel] = useState(false);
  useEffect(() => setPanel(/(^|; )rc_panel=1/.test(document.cookie)), []);
  const rest = lang === 'it' ? path : path.replace(/^\/en/, '') || '/';
  // nelle guide alcuni nomi cambiano con la lingua
  const names = { stanze: 'rooms', uso: 'usage', problemi: 'troubleshooting', sicurezza: 'security', sviluppo: 'development' };
  const swap = lang === 'it' ? names : Object.fromEntries(Object.entries(names).map(([a, b]) => [b, a]));
  const moved = rest.replace(/^\/docs\/([a-z]+)$/, (m, s) => `/docs/${swap[s] ?? s}`);
  const page = { '/aiuto': '/help', '/help': '/aiuto' }[moved] ?? moved;
  const other = lang === 'it' ? `/en${page === '/' ? '' : page}` : page;
  return (
    <header className="bar">
      <nav className="wrap">
        <Link className="brand" href={home}><img src="/logo.svg" alt="" width="30" height="30" />RoomCast</Link>
        <a className="hide" href={`${home}#how`}>{t.how}</a>
        <a className="hide" href={`${home}#app`}>{lang === 'it' ? 'L’app' : 'The app'}</a>
        <Link href={`${base}/demo`}>Demo</Link>
        <Link href={`${base}/docs`}>Docs</Link>
        <a href={`${home}#download`}>{t.download}</a>
        <a className="hide" href="https://github.com/brindisicontroll/RoomCast">GitHub</a>
        {/* cambio lingua: ricarica la pagina, così cambia anche <html lang> */}
        <a href={other}>{t.other}</a>
        {panel && <a className="panelbtn" href="/admin">{lang === 'it' ? 'Pannello' : 'Panel'}</a>}
      </nav>
    </header>
  );
}
