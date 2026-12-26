// Il riquadro "in diretta", uguale nel sito e nel pannello.
const L = {
  it: { live: 'In diretta', one: 'stanza sta suonando adesso', many: 'stanze stanno suonando adesso', none: 'nessuna stanza in riproduzione ora',
    servers: 'Server attivi', rooms: 'Stanze collegate', visitors: 'Persone sul sito', note: 'Contiamo solo i server con il conteggio anonimo acceso.' },
  en: { live: 'Live now', one: 'room is playing right now', many: 'rooms are playing right now', none: 'no room is playing right now',
    servers: 'Servers on', rooms: 'Rooms connected', visitors: 'People on the site', note: 'Only servers with the anonymous count on are included.' },
};

export default function LivePanel({ lang = 'it', live, children }) {
  const t = L[lang];
  const n = v => (v === undefined || v === null ? '–' : v.toLocaleString(lang === 'it' ? 'it-IT' : 'en-GB'));
  const playing = live?.playing;
  return (
    <div className={'livepanel' + (playing ? ' on' : '')}>
      <div className="lp-main">
        <p className="title"><i className="dot" aria-hidden="true" />{t.live}</p>
        <div className="big">
          <strong>{n(playing)}</strong>
          <span className="eq" aria-hidden="true">{[...Array(9)].map((_, i) => <i key={i} />)}</span>
        </div>
        <p className="what">{playing === 0 ? t.none : playing === 1 ? t.one : t.many}</p>
      </div>
      <dl>
        {[[t.servers, live?.servers], [t.rooms, live?.rooms], [t.visitors, live?.visitorsOnline]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{n(v)}</dd></div>)}
      </dl>
      {children && <div className="extra">{children}</div>}
      <p className="note">{t.note}</p>
    </div>
  );
}
