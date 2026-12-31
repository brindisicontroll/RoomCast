'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Chart from './Chart';
import LivePanel from '../LivePanel';
import Releases from './Releases';

const TABS = ['Panoramica', 'Pubblico', 'Versioni', 'Compilazioni', 'Beta', 'Sicurezza'];
const num = n => (n || 0).toLocaleString('it-IT');
const when = d => new Date(d).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' });

function Spark({ values }) {
  const max = Math.max(1, ...values);
  const points = values.map((v, i) => `${(i / (values.length - 1)) * 100},${26 - (v / max) * 24}`).join(' ');
  return <svg className="spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><polyline points={points} /></svg>;
}

function Bars({ title, rows, empty = 'Ancora nessun dato' }) {
  const max = Math.max(1, ...rows.map(r => r[1]));
  return (
    <section className="panel">
      <header><h2>{title}</h2></header>
      {rows.length ? <ul className="bars">{rows.map(([name, n]) => <li key={name}><span>{name}</span><em>{num(n)}</em><i style={{ width: `${n / max * 100}%` }} /></li>)}</ul> : <p className="mu">{empty}</p>}
    </section>
  );
}

function BetaPanel() {
  const [data, setData] = useState(null);
  const [message, setMessage] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/beta', { cache: 'no-store' });
      if (res.ok) setData(await res.json());
    } catch { /* la prossima volta va meglio */ }
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, [load]);

  const act = async (action, id) => {
    const res = await fetch('/api/admin/beta', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': data.csrf }, body: JSON.stringify({ action, id }) });
    const out = await res.json().catch(() => ({}));
    setMessage(res.ok ? null : out.error || 'Errore');
    load();
  };

  if (!data) return <p className="mu">Caricamento…</p>;
  return (
    <>
      {message && <p className="err" role="alert">{message}</p>}
      <section className="panel">
        <header><h2>Richieste in attesa ({data.pending.length})</h2></header>
        {data.pending.length ? <ul className="list">{data.pending.map(r => (
          <li key={r.discordId}><span>{r.name}</span><time>{when(r.at)}</time>
            <button type="button" onClick={() => act('approve', r.discordId)}>Approva</button>
            <button type="button" onClick={() => act('deny', r.discordId)}>Rifiuta</button>
          </li>
        ))}</ul> : <p className="mu">Nessuna richiesta in attesa</p>}
      </section>
      <section className="panel">
        <header><h2>Codici emessi ({data.issued.length})</h2></header>
        {data.issued.length ? <ul className="list">{data.issued.map(c => (
          <li key={c.code}><span className={'badge ' + (c.redeemed ? 'ok' : 'wait')}>{c.redeemed ? 'Usato' : 'Non ancora usato'}</span>
            <span>{c.name}</span><code>{c.code}</code><time>{when(c.at)}</time>
            <button type="button" onClick={() => act('revoke', c.code)}>Revoca</button>
          </li>
        ))}</ul> : <p className="mu">Nessun codice emesso</p>}
      </section>
    </>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState(TABS[0]);
  const [message, setMessage] = useState(null);
  const timer = useRef(null);

  const say = useCallback((text, reauth) => {
    setMessage({ text, reauth });
    clearTimeout(timer.current);
    if (!reauth) timer.current = setTimeout(() => setMessage(null), 5000);
  }, []);

  const load = useCallback(async auto => {
    try {
      const res = await fetch('/api/admin/data' + (auto ? '?auto=1' : ''), { cache: 'no-store' });
      if (res.status === 401) return window.location.reload();
      setData(await res.json());
    } catch { say('Sito non raggiungibile'); }
  }, [say]);

  // ricorda su questo dispositivo di mostrare il pulsante "Pannello" nel sito (non dà alcun accesso)
  useEffect(() => { document.cookie = 'rc_panel=1; Path=/; Secure; SameSite=Lax; Max-Age=31536000'; }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => { if (!document.hidden) load(true); }, 20000);
    return () => clearInterval(t);
  }, [load]);

  const act = async (body, done) => {
    const res = await fetch('/api/admin/action', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': data.csrf }, body: JSON.stringify(body) });
    const out = await res.json().catch(() => ({}));
    say(res.ok ? done : out.error || 'Errore', out.reauth);
    setTimeout(load, 1500);
    return res.ok;
  };

  const logout = async all => {
    await fetch('/admin/logout' + (all ? '?tutte=1' : ''), { method: 'POST', headers: { 'X-CSRF': data.csrf } });
    window.location.reload();
  };

  if (!data) return <main className="signin"><p>Caricamento…</p></main>;
  const downloads = data.releases.reduce((n, r) => n + r.files.filter(f => f.name !== 'SHA256SUMS.txt').reduce((a, f) => a + f.downloads, 0), 0);
  const latest = data.releases.find(r => r.state === 'published');
  const kpi = (label, value, note, spark) => <div key={label}><dt>{label}</dt><dd>{value}</dd>{spark ? <Spark values={spark} /> : <small>{note}</small>}</div>;

  return (
    <div className="shell">
      <aside>
        <div className="logo"><img src="/logo.svg" alt="" width="28" height="28" />RoomCast</div>
        <nav>{TABS.map(t => <button type="button" key={t} aria-current={tab === t ? 'page' : undefined} onClick={() => setTab(t)}>{t}</button>)}</nav>
        <a className="tosite" href="/">← Torna al sito</a>
        <div className="me"><span>{data.me.name}</span><button type="button" onClick={() => logout(false)}>Esci</button></div>
      </aside>
      <main>
        <h1>{tab}</h1>
        {data.hostError && <p className="err" role="alert">Versioni non disponibili: {data.hostError}</p>}

        {tab === 'Panoramica' && <>
          <LivePanel live={data.live}>
          <dl className="kpis">
            {kpi('Visite totali', num(data.views), '', data.days.map(d => d.views))}
            {kpi('Download da GitHub', num(downloads), 'tutte le versioni')}
            {kpi('Download dal sito', num(Object.values(data.downloads).reduce((a, b) => a + b, 0)), Object.entries(data.downloads).map(([k, v]) => `${k} ${v}`).join(' · ') || 'ancora nessuno')}
            {kpi('Ultima versione', latest?.tag || '—', latest?.date)}
          </dl>
          </LivePanel>
          <Chart days={data.days} />
        </>}

        {tab === 'Pubblico' && <>
          <p className="mu">Ultimi 30 giorni, solo di chi ha accettato il cookie.</p>
          <div className="grid">
            <Bars title="Pagine" rows={data.pages} />
            <Bars title="Provenienza" rows={data.referrers} empty="Per ora solo visite dirette" />
            <Bars title="Lingue" rows={data.languages} />
            <Bars title="Dispositivi" rows={data.devices} />
            <Bars title="Download dal sito (sempre)" rows={Object.entries(data.downloads)} />
          </div>
        </>}

        {tab === 'Versioni' && <Releases releases={data.releases} act={act} />}

        {tab === 'Compilazioni' && <section className="panel">
          <ul className="list">{data.runs.map(r => {
            const state = r.status !== 'completed' ? ['wait', 'In corso'] : r.result === 'success' ? ['ok', 'Riuscita'] : ['bad', 'Fallita'];
            return <li key={r.url}><span className={'badge ' + state[0]}>{state[1]}</span><a href={r.url} target="_blank" rel="noopener noreferrer">{r.name} · {r.title}</a><time>{when(r.date)}</time></li>;
          })}</ul>
        </section>}

        {tab === 'Beta' && <BetaPanel />}

        {tab === 'Sicurezza' && <>
          <section className="panel">
            <header><h2>Sessioni aperte: {data.sessions}</h2><button type="button" onClick={() => logout(true)}>Chiudi tutte</button></header>
            <p className="mu">La sessione scade dopo 30 minuti senza attività e comunque dopo 8 ore. Pubblicare, ritirare una versione o renderla obbligatoria richiede un accesso fatto da meno di 15 minuti.</p>
          </section>
          <section className="panel">
            <header><h2>Registro</h2></header>
            <ul className="list">{data.audit.map((a, i) => <li key={i}><span className={'badge ' + (a.ok ? 'ok' : 'bad')}>{a.ok ? 'Ok' : 'No'}</span><span>{a.what}</span><span className="mu">{a.who}</span><time>{when(a.at)}</time></li>)}</ul>
          </section>
        </>}
      </main>
      {message && <div className="toast" role="status">{message.text}{message.reauth && <a href="/admin/login">Accedi di nuovo</a>}
        {message.reauth && <button type="button" onClick={() => setMessage(null)}>Chiudi</button>}</div>}
    </div>
  );
}
