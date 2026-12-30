// Sezioni della pagina principale senza stato: schema di rete, privacy e stato del progetto.
const L = {
  it: {
    net: 'Come passa la musica', from: 'iPhone o Mac', fromSub: 'manda con AirPlay', server: 'Server RoomCast', serverSub: 'Raspberry Pi o Linux', rooms: ['Soggiorno', 'Cucina', 'Camera'], home: 'Tutto dentro la rete di casa',
    privT: 'Resta tutto a casa.', privI: 'Niente account e niente cloud: la musica passa solo nella tua rete. Ecco cosa esce, senza asterischi.',
    stays: 'Resta in casa', staysList: ['La musica', 'Titoli, artisti e copertine', 'Nomi delle stanze e impostazioni', 'La password del server'],
    goes: 'Esce, e solo questo', goesList: [['Ricerca degli aggiornamenti', 'verso GitHub'], ['Download di Snapcast', 'solo dove manca'], ['Conteggio anonimo delle stanze', 'si spegne con un interruttore'], ['Titolo e artista su Discord', 'spento finché non lo accendi']],
    privMore: 'Informativa completa', statT: 'Cosa è provato e cosa no.', statI: 'RoomCast è giovane. Meglio saperlo prima di iniziare.',
    report: 'L’hai provato su qualcosa che manca?', reportLink: 'Raccontalo su GitHub',
    tested: 'Provato', untested: 'Non ancora provato', experimental: 'Sperimentale',
    stat: [['Server su Debian 13 (x86-64)', 'tested'], ['App per Windows', 'tested'], ['App per Android', 'tested'], ['Server su Ubuntu 24.04 (in container)', 'tested'], ['Server su Raspberry Pi OS', 'untested'], ['Server su macOS', 'experimental'], ['Server su Windows con WSL2', 'experimental']],
  },
  en: {
    net: 'How the music travels', from: 'iPhone or Mac', fromSub: 'sends with AirPlay', server: 'RoomCast server', serverSub: 'Raspberry Pi or Linux', rooms: ['Living room', 'Kitchen', 'Bedroom'], home: 'All inside your home network',
    privT: 'It all stays home.', privI: 'No accounts, no cloud: music only travels on your own network. Here is what does leave, with no small print.',
    stays: 'Stays home', staysList: ['The music', 'Titles, artists and cover art', 'Room names and settings', 'The server password'],
    goes: 'Leaves, and only this', goesList: [['Update check', 'to GitHub'], ['Snapcast download', 'only where it is missing'], ['Anonymous count of rooms', 'one switch turns it off'], ['Title and artist on Discord', 'off until you turn it on']],
    privMore: 'Full privacy policy', statT: 'What is tested and what is not.', statI: 'RoomCast is young. Better to know before you start.',
    report: 'Tried it on something that is missing?', reportLink: 'Tell us on GitHub',
    tested: 'Tested', untested: 'Not tested yet', experimental: 'Experimental',
    stat: [['Server on Debian 13 (x86-64)', 'tested'], ['Windows app', 'tested'], ['Android app', 'tested'], ['Server on Ubuntu 24.04 (container)', 'tested'], ['Server on Raspberry Pi OS', 'untested'], ['Server on macOS', 'experimental'], ['Server on Windows with WSL2', 'experimental']],
  },
};

export function Network({ lang }) {
  const t = L[lang];
  return (
    <figure className="net" aria-label={t.net}>
      <div className="node"><strong>{t.from}</strong><span>{t.fromSub}</span></div>
      <i className="wire" aria-hidden="true" />
      <div className="node main"><strong>{t.server}</strong><span>{t.serverSub}</span></div>
      <i className="wire" aria-hidden="true" />
      <ul>{t.rooms.map(r => <li key={r} className="node">{r}</li>)}</ul>
      <figcaption>{t.home}</figcaption>
    </figure>
  );
}

export function Privacy({ lang }) {
  const t = L[lang];
  return (
    <section id="privacy">
      <h2>{t.privT}</h2>
      <p className="intro">{t.privI}</p>
      <div className="priv">
        <div className="house">
          <h3>{t.stays}</h3>
          <ul>{t.staysList.map(x => <li key={x}>{x}</li>)}</ul>
        </div>
        <div className="out">
          <h3>{t.goes}</h3>
          <ul>{t.goesList.map(([what, how]) => <li key={what}><span>{what}</span><small>{how}</small></li>)}</ul>
        </div>
      </div>
      <p className="small" style={{ marginTop: 16 }}><a href={lang === 'it' ? '/privacy' : '/en/privacy'}>{t.privMore}</a></p>
    </section>
  );
}

export function Status({ lang }) {
  const t = L[lang];
  return (
    <section id="status">
      <h2>{t.statT}</h2>
      <p className="intro">{t.statI}</p>
      <div className="status">
        {['tested', 'untested', 'experimental'].map(group => {
          const names = t.stat.filter(([, st]) => st === group).map(([name]) => name);
          return (
            <div key={group} className={group}>
              <h3><i aria-hidden="true">{{ tested: '✓', untested: '?', experimental: '!' }[group]}</i>{t[group]}<b>{names.length}</b></h3>
              <ul>{names.map(name => <li key={name}>{name}</li>)}</ul>
            </div>
          );
        })}
      </div>
      <p className="small mu" style={{ marginTop: 16 }}>{t.report} <a href="https://github.com/brindisicontroll/RoomCast/issues" rel="noopener">{t.reportLink}</a></p>
    </section>
  );
}
