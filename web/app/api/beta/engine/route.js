// Scarica il motore beta: lo chiama l'app desktop o roomcast.py con il token ottenuto dall'addon Discord.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { DATA } from '@/lib/store';
import { validateBetaToken } from '@/lib/betaValidate';

export const dynamic = 'force-dynamic';

const DIR = process.env.BETA_ENGINE_DIR || path.join(DATA, 'beta-engine');
const FILES = { 'room-windows': 'rc-room.exe', 'server-linux': 'roomcast-server-beta.tar.gz', 'app-windows': 'RoomCast-Setup.exe' };
const TYPE = { 'room-windows': 'application/octet-stream', 'server-linux': 'application/gzip', 'app-windows': 'application/octet-stream' };

export async function GET(request) {
  const q = new URL(request.url).searchParams;
  if (!(await validateBetaToken(q.get('ticket')))) return Response.json({ error: 'token non valido' }, { status: 403 });
  const what = q.get('what');
  const name = FILES[what];
  if (!name) return Response.json({ error: 'richiesta non valida' }, { status: 400 });
  try {
    const data = await readFile(path.join(DIR, name));
    return new Response(data, { headers: { 'Content-Type': TYPE[what], 'Content-Disposition': `attachment; filename="${name}"` } });
  } catch {
    return Response.json({ error: 'motore non ancora disponibile' }, { status: 404 });
  }
}
