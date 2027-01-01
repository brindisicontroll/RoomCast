// Ultima build beta pubblicata: la legge l'app al posto delle release GitHub, che ora hanno solo
// le versioni stabili e aperte a tutti.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { DATA } from '@/lib/store';
import { validateBetaToken } from '@/lib/betaValidate';

export const dynamic = 'force-dynamic';

const DIR = process.env.BETA_ENGINE_DIR || path.join(DATA, 'beta-engine');

export async function GET(request) {
  const q = new URL(request.url).searchParams;
  if (!(await validateBetaToken(q.get('ticket')))) return Response.json({ error: 'token non valido' }, { status: 403 });
  try {
    const data = JSON.parse(await readFile(path.join(DIR, 'latest.json'), 'utf8'));
    return Response.json({ ok: true, data });
  } catch {
    return Response.json({ error: 'nessuna build beta pubblicata' }, { status: 404 });
  }
}
