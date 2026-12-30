// Cosa serve prima di scaricare: tre pezzi, senza prezzi né marche.
const ICON = {
  source: 'M7 3h10a1 1 0 011 1v16a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1zm4 15h2',
  server: 'M4 5h16v6H4zM4 13h16v6H4zM7 8h.01M7 16h.01',
  speaker: 'M6 3h12v18H6zM12 7h.01M12 11a3.500 3.500 0 100 7 3.500 3.500 0 000-7z',
};
const L = {
  it: { title: 'Cosa ti serve.', intro: 'Tre pezzi. Probabilmente due li hai già.', items: [
    ['source', 'Qualcosa che manda la musica', 'Un iPhone, un iPad o un Mac, con AirPlay. Android e Windows fanno da telecomando e da cassa, non da sorgente.'],
    ['server', 'Un computer sempre acceso', 'Un Raspberry Pi o un PC con Linux. Riceve la musica e la distribuisce alle stanze.'],
    ['speaker', 'Le stanze', 'PC Windows, telefoni Android o Raspberry e PC Linux, ognuno collegato alle sue casse.'],
  ] },
  en: { title: 'What you need.', intro: 'Three things. You probably have two already.', items: [
    ['source', 'Something that sends the music', 'An iPhone, iPad or Mac, with AirPlay. Android and Windows act as remote and speaker, not as the source.'],
    ['server', 'A computer that stays on', 'A Raspberry Pi or a Linux PC. It receives the music and sends it to the rooms.'],
    ['speaker', 'The rooms', 'Windows PCs, Android phones, or Raspberry Pi and Linux PCs, each connected to its own speakers.'],
  ] },
};

export default function Needs({ lang }) {
  const t = L[lang];
  return (
    <section id="needs">
      <h2>{t.title}</h2>
      <p className="intro">{t.intro}</p>
      <ul className="needs">{t.items.map(([icon, h, p]) => (
        <li key={icon}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICON[icon]} /></svg><h3>{h}</h3><p>{p}</p></li>
      ))}</ul>
    </section>
  );
}
