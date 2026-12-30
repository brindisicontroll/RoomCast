// Le tre cose da controllare perché server, stanze e telecomandi si trovino.
const L = {
  it: { title: 'Prima di iniziare', intro: 'Perché tutto si trovi, controlla queste tre cose.', ok: 'si trova', no: 'non si trova',
    net: ['Stessa rete', 'Server, stanze e telefoni sullo stesso router, via Wi-Fi o cavo.'],
    sub: ['Stessa subnet', 'Gli indirizzi devono iniziare allo stesso modo. Sul telefono lo leggi nelle impostazioni Wi-Fi.'],
    watch: ['Niente ostacoli', 'La rete ospiti, i ripetitori con una rete separata e le VPN attive nascondono il server.'],
    ask: 'Non lo trova lo stesso?', help: 'Rispondi a due domande' },
  en: { title: 'Before you start', intro: 'For everything to find each other, check these three things.', ok: 'found', no: 'not found',
    net: ['Same network', 'Server, rooms and phones on the same router, over Wi-Fi or cable.'],
    sub: ['Same subnet', 'Addresses must start the same way. A phone shows its own in the Wi-Fi settings.'],
    watch: ['Nothing in the way', 'Guest networks, repeaters with a separate network and active VPNs hide the server.'],
    ask: 'Still not found?', help: 'Answer two questions' },
};
const ICON = {
  net: 'M5 13a10 10 0 0114 0M8 16a6 6 0 018 0M12 19h.01M2 10a14 14 0 0120 0',
  sub: 'M5 9h14M5 15h14M10 4l-2 16M16 4l-2 16',
  watch: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM9 12l2 2 4-4',
};

export default function Before({ lang }) {
  const t = L[lang];
  const card = key => (
    <li key={key}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICON[key]} /></svg>
      <h3>{t[key][0]}</h3>
      <p>{t[key][1]}</p>
      {key === 'sub' && <ul className="ips">
        <li><span>192.168.1.10</span><b>server</b></li>
        <li><span>192.168.1.23</span><b>✓ {t.ok}</b></li>
        <li className="no"><span>192.168.2.23</span><b>✗ {t.no}</b></li>
      </ul>}
    </li>
  );
  return (
    <section id="before">
      <h2>{t.title}</h2>
      <p className="intro">{t.intro}</p>
      <ul className="checks">{['net', 'sub', 'watch'].map(card)}</ul>
      <p>{t.ask} <a href={lang === 'it' ? '/aiuto' : '/en/help'}>{t.help}</a></p>
    </section>
  );
}
