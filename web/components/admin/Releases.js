'use client';
import { useState } from 'react';

const LEVELS = { breaking: 'Breaking (obbligatorio)', hotfix: 'Hotfix (obbligatorio)', fix: 'Bug fix (facoltativo)', feature: 'Novità (facoltativo)' };
const STATES = { published: 'Pubblicata', beta: 'Beta', withdrawn: 'Ritirata' };

function next(releases, level) {
  const [a, b, c] = (releases[0]?.tag || 'v0.0.0').slice(1).split('.').map(Number);
  return (level === 'breaking' || level === 'feature' ? [a, b + 1, 0] : [a, b, c + 1]).join('.');
}

function Release({ r, act }) {
  const [body, setBody] = useState(null);
  const text = body ?? r.body.replace(/<!-- roomcast:level=\w+ -->\r?\n?/g, '');
  const change = (action, value, question) => { if (window.confirm(question)) act({ action, tag: r.tag, value }, 'Fatto'); };
  return (
    <li className="release">
      <div>
        <b>{r.tag}</b><span className={'badge ' + r.level}>{LEVELS[r.level].split(' (')[0]}</span>
        <span className="mu">{r.date} · {STATES[r.state]} · {r.files.reduce((n, f) => n + f.downloads, 0)} download</span>
        <select aria-label={'Gravità di ' + r.tag} value={r.level} onChange={e => change('level', e.target.value, `${r.tag}: cambiare la gravità in «${LEVELS[e.target.value]}»?`)}>
          {Object.entries(LEVELS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
        <select aria-label={'Stato di ' + r.tag} value={r.state} onChange={e => change('state', e.target.value, `${r.tag}: passare a «${STATES[e.target.value]}»?`)}>
          {Object.entries(STATES).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
      </div>
      <details>
        <summary>Note e file</summary>
        <textarea aria-label={'Note di ' + r.tag} value={text} onChange={e => setBody(e.target.value)} />
        <button type="button" onClick={async () => { if (await act({ action: 'body', tag: r.tag, value: text }, 'Note salvate')) setBody(null); }}>Salva note</button>
        <p className="mu">{r.files.map(f => `${f.name} (${(f.size / 1048576).toFixed(1)} MB, ${f.downloads})`).join(' · ')}</p>
      </details>
    </li>
  );
}

export default function Releases({ releases, act }) {
  const [level, setLevel] = useState('fix');
  const [typed, setTyped] = useState(null);
  const [it, setIt] = useState('');
  const [en, setEn] = useState('');
  const [beta, setBeta] = useState(false);
  const version = typed ?? next(releases, level);

  const publish = async e => {
    e.preventDefault();
    const forced = level === 'breaking' || level === 'hotfix' ? '\n\nTutti saranno obbligati ad aggiornare.' : '';
    if (!window.confirm(`Pubblicare la ${version} come «${LEVELS[level]}»?${forced}`)) return;
    if (await act({ action: 'publish', version, level, it, en, beta }, 'Compilazione avviata')) { setTyped(null); setIt(''); setEn(''); }
  };

  return (
    <>
      <form className="panel publish" onSubmit={publish}>
        <header><h2>Pubblica una nuova versione</h2></header>
        <div className="fields">
          <label>Gravità<select value={level} onChange={e => { setLevel(e.target.value); setTyped(null); }}>{Object.entries(LEVELS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
          <label>Versione<input value={version} onChange={e => setTyped(e.target.value)} pattern="\d{1,3}\.\d{1,3}\.\d{1,3}" required /></label>
          <label className="check"><input type="checkbox" checked={beta} onChange={e => setBeta(e.target.checked)} />Beta (le app la ignorano)</label>
        </div>
        <div className="two">
          <label>Cosa cambia (italiano)<textarea value={it} onChange={e => setIt(e.target.value)} maxLength={3000} /></label>
          <label>What changes (English)<textarea value={en} onChange={e => setEn(e.target.value)} maxLength={3000} /></label>
        </div>
        <div className="actions"><button className="primary">Pubblica</button><span className="mu">Compila il codice del ramo main su GitHub. Ci vogliono alcuni minuti.</span></div>
      </form>
      <section className="panel">
        <header><h2>Versioni pubblicate</h2></header>
        <ul className="list">{releases.map(r => <Release key={r.tag} r={r} act={act} />)}</ul>
      </section>
    </>
  );
}
