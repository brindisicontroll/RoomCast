'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function NavBar({ lang, home, base, t }) {
  const path = usePathname();
  const rest = lang === 'it' ? path : path.replace(/^\/en/, '') || '/';
  const other = lang === 'it' ? `/en${rest === '/' ? '' : rest}` : rest;
  return (
    <header className="bar">
      <nav className="wrap">
        <Link className="brand" href={home}><img src="/logo.svg" alt="" width="30" height="30" />RoomCast</Link>
        <a className="hide" href={`${home}#how`}>{t.how}</a>
        <a className="hide" href={`${home}#features`}>{t.features}</a>
        <Link href={`${base}/demo`}>Demo</Link>
        <a href={`${home}#download`}>{t.download}</a>
        <a className="hide" href="https://github.com/brindisicontroll/RoomCast">GitHub</a>
        {/* cambio lingua: ricarica la pagina, così cambia anche <html lang> */}
        <a href={other}>{t.other}</a>
      </nav>
    </header>
  );
}
