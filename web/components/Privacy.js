import { readFileSync } from 'node:fs';
import path from 'node:path';

export default function Privacy({ lang }) {
  const text = readFileSync(path.join(process.cwd(), '..', 'docs', 'privacy.md'), 'utf8');
  const part = text.split(lang === 'en' ? '**English.**' : '**Italiano.**')[1].split('**Italiano.**')[0].trim();
  return (
    <main className="wrap text">
      <h1 className="page">{lang === 'it' ? 'Informativa sulla privacy' : 'Privacy policy'}</h1>
      <p className="mu">{lang === 'it' ? 'Ultimo aggiornamento: 26 dicembre 2026' : 'Last updated: 26 December 2026'}</p>
      {part.split('\n\n').map((block, i) => block.startsWith('- ')
        ? <ul key={i}>{block.slice(2).split('\n- ').map(x => <li key={x}>{x}</li>)}</ul>
        : <p key={i}>{block}</p>)}
    </main>
  );
}
