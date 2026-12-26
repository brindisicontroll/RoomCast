'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

const KEY = 'rc_consent';
const read = () => { try { return localStorage.getItem(KEY); } catch { return 'no'; } };

const L = {
  it: { text: 'Usiamo un cookie per contare le visite, solo se accetti.', yes: 'Accetta', no: 'Rifiuta', more: 'Dettagli', again: 'Cookie' },
  en: { text: 'We use a cookie to count visits, only if you accept.', yes: 'Accept', no: 'Decline', more: 'Details', again: 'Cookies' },
};

export default function Consent({ lang }) {
  const t = L[lang];
  const path = usePathname();
  const [choice, setChoice] = useState(undefined);
  const [open, setOpen] = useState(false);

  useEffect(() => { const c = read(); setChoice(c); setOpen(!c); }, []);
  useEffect(() => {
    if (choice !== 'yes') return;
    fetch('/api/collect', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ page: path, ref: document.referrer }) }).catch(() => {});
  }, [choice, path]);

  const pick = value => {
    try { localStorage.setItem(KEY, value); } catch {}
    if (value === 'no') fetch('/api/collect', { method: 'DELETE' }).catch(() => {});
    setChoice(value); setOpen(false);
  };

  return (
    <>
      <button type="button" className="cookie-again" onClick={() => setOpen(true)}>{t.again}</button>
      {open && (
        <div className="consent" role="dialog" aria-label={t.again}>
          <p>{t.text} <a href={lang === 'it' ? '/privacy' : '/en/privacy'}>{t.more}</a></p>
          <div><button type="button" onClick={() => pick('no')}>{t.no}</button><button type="button" onClick={() => pick('yes')}>{t.yes}</button></div>
        </div>
      )}
    </>
  );
}
