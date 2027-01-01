'use client';
import { useEffect, useState } from 'react';

export default function BetaStatus() {
  const [me, setMe] = useState(null); // null finché non sappiamo, false se non loggato
  const [code, setCode] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  useEffect(() => {
    fetch('/api/v1/me', { cache: 'no-store' })
      .then(res => res.ok ? res.json() : { ok: false })
      .then(body => setMe(body.ok ? body.data : false))
      .catch(() => setMe(false));
  }, []);

  const ask = async () => {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch('/api/v1/beta/code', { method: 'POST' });
      const body = await res.json().catch(() => ({}));
      if (res.ok && body.ok) setCode(body.data.code);
      else setErr(body.error?.message || 'Errore');
    } catch {
      setErr('Errore di rete');
    }
    setBusy(false);
  };

  if (me === null) return <p>Caricamento…</p>;
  if (!me) return <a className="discord" href="/api/v1/auth/discord/login?return=/beta">Accedi con Discord</a>;
  return (
    <div className="beta-status">
      <p>Ciao {me.username}.</p>
      {!me.beta && <p>Il tuo account non ha ancora il ruolo beta: chiedilo nel server Discord di RoomCast.</p>}
      {me.beta && code && <>
        <p>Il tuo codice beta, da scrivere nell'app:</p>
        <p className="code">{code}</p>
      </>}
      {me.beta && !code && <button type="button" onClick={ask} disabled={busy}>Chiedi il codice beta</button>}
      {err && <p className="err" role="alert">{err}</p>}
    </div>
  );
}
