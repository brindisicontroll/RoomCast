import { cookies } from 'next/headers';
import { SESSION, configured, session } from '@/lib/betaAuth';
import BetaStatus from '@/components/BetaStatus';

export const dynamic = 'force-dynamic';

const ERRORS = { state: 'Accesso scaduto o non valido, riprova.', annullato: 'Accesso annullato.', discord: 'Discord non ha risposto correttamente, riprova.' };

export default async function Page({ searchParams }) {
  const s = session((await cookies()).get(SESSION)?.value);
  const error = ERRORS[(await searchParams).errore];
  return (
    <main className="signin">
      <div>
        <img src="/logo.svg" alt="" width="52" height="52" />
        <h1>Beta chiusa</h1>
        {s ? <BetaStatus name={s.name} /> : (
          configured() ? (
            <>
              <p>Il nuovo motore (al posto di Snapcast e Shairport) è in prova chiusa. Accedi con Discord per chiedere un codice personale.</p>
              {error && <p className="err" role="alert">{error}</p>}
              <a className="discord" href="/beta/login">Accedi con Discord</a>
            </>
          ) : <p>Non ancora disponibile.</p>
        )}
      </div>
    </main>
  );
}
