'use client';
import { useState } from 'react';

const L = {
  it: { breaking: 'Obbligatorio', hotfix: 'Hotfix', fix: 'Bug fix', feature: 'Novità', need: 'Devi aggiornare alla versione 2.0.0', have: 'Disponibile la versione 2.0.0', later: 'Più tardi', install: 'Installa', done: 'Nella vera app qui partirebbe l’aggiornamento.' },
  en: { breaking: 'Required', hotfix: 'Hotfix', fix: 'Bug fix', feature: 'New features', need: 'You need to update to version 2.0.0', have: 'Version 2.0.0 is available', later: 'Later', install: 'Install', done: 'In the real app the update would start here.' },
};

export default function UpdateDemo({ lang }) {
  const t = L[lang];
  const [level, setLevel] = useState('fix');
  const [note, setNote] = useState('');
  const mandatory = level === 'breaking' || level === 'hotfix';
  return (
    <div className="demo">
      <div className="chips">{['feature', 'fix', 'hotfix', 'breaking'].map(k => <button type="button" key={k} aria-pressed={level === k} onClick={() => { setLevel(k); setNote(''); }}>{t[k]}</button>)}</div>
      <div className="popup">
        <span className={`tag ${level}`}>{t[level]}</span>
        <h3>{mandatory ? t.need : t.have}</h3>
        <div className="btns">
          {!mandatory && <button type="button" className="btn" onClick={() => setNote('')}>{t.later}</button>}
          <button type="button" className="btn p" onClick={() => setNote(t.done)}>{t.install}</button>
        </div>
        <p className="mu small" role="status">{note}</p>
      </div>
    </div>
  );
}
