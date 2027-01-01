import BetaStatus from '@/components/BetaStatus';

export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <main className="signin">
      <div>
        <img src="/logo.svg" alt="" width="52" height="52" />
        <h1>Beta chiusa</h1>
        <p>Il nuovo motore (al posto di Snapcast e Shairport) è in prova chiusa: serve il ruolo beta nel server Discord di RoomCast.</p>
        <BetaStatus />
      </div>
    </main>
  );
}
