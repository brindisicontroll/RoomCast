import { cookies } from 'next/headers';
import { SESSION, configured, session } from '@/lib/auth';
import Dashboard from '@/components/admin/Dashboard';

export const dynamic = 'force-dynamic';

const ERRORS = {
  denied: 'Questo account Discord non è autorizzato.',
  mfa: 'Attiva la verifica in due passaggi sul tuo account Discord e riprova.',
  state: 'Accesso scaduto o non valido, riprova.',
  annullato: 'Accesso annullato.',
  discord: 'Discord non ha risposto correttamente, riprova.',
};

export default async function Page({ searchParams }) {
  const s = session((await cookies()).get(SESSION)?.value);
  if (s) return <Dashboard />;
  const error = ERRORS[(await searchParams).errore];
  return (
    <main className="signin">
      <div>
        <img src="/logo.svg" alt="" width="52" height="52" />
        <h1>Pannello RoomCast</h1>
        {configured() ? (
          <>
            <p>Area riservata. Serve l’account Discord autorizzato, con la verifica in due passaggi attiva.</p>
            {error && <p className="err" role="alert">{error}</p>}
            <a className="discord" href="/admin/login">Accedi con Discord</a>
          </>
        ) : <p>L’accesso non è ancora configurato.</p>}
      </div>
    </main>
  );
}
