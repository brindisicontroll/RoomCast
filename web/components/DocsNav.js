'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

// Menu delle guide con ricerca; aggiunge anche il pulsante "Copia" ai blocchi di codice.
export default function DocsNav({ lang, current, sections, pages, root }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const it = lang === 'it';
  const q = query.trim().toLowerCase();
  const href = slug => (slug ? `${root}/${slug}` : root);
  const excerpt = p => {
    const i = p.text.toLowerCase().indexOf(q);
    return i < 0 ? '' : (i > 30 ? '…' : '') + p.text.slice(Math.max(0, i - 30), i + 60) + '…';
  };
  const results = q ? pages.filter(p => (p.title + ' ' + p.text).toLowerCase().includes(q)) : null;

  useEffect(() => {
    setOpen(false);
    for (const pre of document.querySelectorAll('.doc pre')) {
      if (pre.querySelector('button')) continue;
      const button = Object.assign(document.createElement('button'), { type: 'button', textContent: it ? 'Copia' : 'Copy', className: 'copy' });
      button.onclick = async () => {
        try { await navigator.clipboard.writeText(pre.querySelector('code').textContent); button.textContent = it ? 'Copiato' : 'Copied'; } catch {}
        setTimeout(() => { button.textContent = it ? 'Copia' : 'Copy'; }, 1500);
      };
      pre.append(button);
    }
  }, [current, it]);

  const item = (slug, label, note) => (
    <li key={slug}><Link href={href(slug)} aria-current={slug === current ? 'page' : undefined} onClick={() => setQuery('')}>{label}{note && <small>{note}</small>}</Link></li>
  );
  return (
    <nav className={'docnav' + (open ? ' open' : '')} aria-label={it ? 'Guide' : 'Guides'}>
      <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={it ? 'Cerca nelle guide' : 'Search the guides'} aria-label={it ? 'Cerca nelle guide' : 'Search the guides'} />
      <button type="button" className="toggle" aria-expanded={open} onClick={() => setOpen(!open)}>{it ? 'Indice delle guide' : 'All guides'}</button>
      <div className="list">
        {results ? <ul>{results.length ? results.map(p => item(p.slug, p.title, excerpt(p))) : <li className="mu">{it ? 'Nessun risultato' : 'No results'}</li>}</ul>
          : sections.map(([title, list]) => <div key={title}><p>{title}</p><ul>{list.map(slug => item(slug, pages.find(p => p.slug === slug).title))}</ul></div>)}
      </div>
    </nav>
  );
}
