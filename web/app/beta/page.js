export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <main className="signin">
      <div>
        <img src="/logo.svg" alt="" width="52" height="52" />
        <h1>Beta chiusa</h1>
        <p>Il nuovo motore (al posto di Snapcast e Shairport) è in prova chiusa. Il codice si chiede direttamente nel server Discord di RoomCast, con il comando <code>/beta</code> — serve il ruolo beta.</p>
        <a className="discord" href="https://discord.gg/CVdWTMRxrd">Vai al server Discord</a>
      </div>
    </main>
  );
}
