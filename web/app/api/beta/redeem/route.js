// Chiamata dall'app desktop quando l'utente scrive il suo codice: nessuna sessione, solo il codice.
import { redeem } from '@/lib/beta';

export const dynamic = 'force-dynamic';
const CODE = /^[0-9A-F]{8}$/;

export async function POST(request) {
  if (!(request.headers.get('content-type') || '').startsWith('application/json')) return Response.json({ error: 'richiesta non valida' }, { status: 400 });
  const text = await request.text();
  let b;
  try { b = JSON.parse(text); } catch {}
  const code = String(b?.code || '').toUpperCase();
  if (text.length > 200 || !CODE.test(code)) return Response.json({ error: 'codice non valido' }, { status: 400 });
  const ticket = redeem(code);
  if (!ticket) return Response.json({ error: 'codice sconosciuto' }, { status: 404 });
  return Response.json({ ticket });
}
