'use client';
import { useEffect, useState } from 'react';

export default function BetaStatus({ name }) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const load = async () => {
    const res = await fetch('/api/beta/status', { cache: 'no-store' });
    if (res.ok) setData(await res.json());
  };
  useEffect(() => { load(); }, []);

  const ask = async () => {
    setBusy(true);
    setErr(null);
    const res = await fetch('/api/beta/request', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': data.csrf }, body: '{}' });
    if (res.ok) await load(); else setErr((await res.json().catch(() => ({}))).error || 'Errore');
    setBusy(false);
  };

  if (!data) return <p>Caricamento…</p>;
  return (
    <div className="beta-status">
      <p>Ciao {name}.</p>
      {data.state === 'approvato' && <>
        <p>Il tuo codice beta, da scrivere nell'app:</p>
        <p className="code">{data.code}</p>
      </>}
      {data.state === 'attesa' && <p>Richiesta inviata, in attesa di approvazione.</p>}
      {data.state === 'nessuna' && <>
        <p>Non hai ancora chiesto il codice.</p>
        <button type="button" onClick={ask} disabled={busy}>Chiedi il codice beta</button>
      </>}
      {err && <p className="err" role="alert">{err}</p>}
    </div>
  );
}
