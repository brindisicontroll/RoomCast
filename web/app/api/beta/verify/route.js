// Chiamata dal server RoomCast (sulla rete dell'utente) per controllare il biglietto che gli
// manda il client prima di aggiornarsi al motore beta. Nessuna sessione, solo il biglietto.
import { verifyTicket } from '@/lib/beta';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  if (!(request.headers.get('content-type') || '').startsWith('application/json')) return Response.json({ error: 'richiesta non valida' }, { status: 400 });
  const text = await request.text();
  let b;
  try { b = JSON.parse(text); } catch {}
  if (text.length > 500 || typeof b?.ticket !== 'string') return Response.json({ error: 'richiesta non valida' }, { status: 400 });
  const r = verifyTicket(b.ticket);
  return Response.json({ valid: Boolean(r) });
}
