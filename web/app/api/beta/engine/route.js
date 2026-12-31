// Scarica il motore beta: lo chiama l'app desktop con il biglietto ottenuto da /api/beta/redeem.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { DATA } from '@/lib/store';
import { verifyTicket } from '@/lib/beta';

export const dynamic = 'force-dynamic';

const DIR = process.env.BETA_ENGINE_DIR || path.join(DATA, 'beta-engine');
const FILES = { 'room-windows': 'rc-room.exe', 'server-linux': 'roomcast-server-beta.tar.gz' };
const TYPE = { 'room-windows': 'application/octet-stream', 'server-linux': 'application/gzip' };

export async function GET(request) {
  const q = new URL(request.url).searchParams;
  if (!verifyTicket(q.get('ticket'))) return Response.json({ error: 'biglietto non valido' }, { status: 403 });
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
