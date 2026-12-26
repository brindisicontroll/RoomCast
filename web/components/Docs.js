import Link from 'next/link';
import DocsNav from './DocsNav';
import { SECTIONS, base, index, page, slugs } from '@/lib/docs';

export default function Docs({ lang, slug }) {
  const it = lang === 'it';
  const doc = page(lang, slug);
  const pages = index(lang);
  const order = slugs(lang), at = order.indexOf(slug), root = base(lang);
  const near = (i, label, cls) => order[i] !== undefined && (
    <Link className={cls} href={order[i] ? `${root}/${order[i]}` : root}><small>{label}</small>{pages.find(p => p.slug === order[i]).title}</Link>
  );
  return (
    <main className="wrap docs">
      <DocsNav lang={lang} current={slug} sections={SECTIONS[lang]} pages={pages} root={root} />
      <article className="doc">
        <div dangerouslySetInnerHTML={{ __html: doc.html }} />
        <div className="pager">{near(at - 1, it ? 'Precedente' : 'Previous', 'prev')}{near(at + 1, it ? 'Successiva' : 'Next', 'next')}</div>
      </article>
      <aside className="toc">
        {doc.toc.length > 0 && <><p>{it ? 'In questa pagina' : 'On this page'}</p><ul>{doc.toc.map(h => <li key={h.id} className={'d' + h.depth}><a href={'#' + h.id}>{h.text}</a></li>)}</ul></>}
      </aside>
    </main>
  );
}
