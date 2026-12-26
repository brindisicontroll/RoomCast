import { addPing } from '@/lib/store';

// Segnale dei server RoomCast con il conteggio acceso: codice casuale, versione e numero di stanze.
// L'indirizzo di chi chiama non viene letto né salvato.
export async function POST(request) {
  if (request.headers.get('content-type') !== 'application/json') return new Response(null, { status: 415 });
  const b = await request.json().catch(() => null);
  const count = n => Number.isInteger(n) && n >= 0 && n <= 64;
  if (!b || !/^[0-9a-f]{32}$/.test(b.id) || !/^\d+\.\d+\.\d+(-dev)?$/.test(b.version) || !count(b.rooms) || !count(b.playing) || b.playing > b.rooms) {
    return new Response(null, { status: 400 });
  }
  addPing(b.id, { version: b.version, rooms: b.rooms, playing: b.playing });
  return new Response(null, { status: 204 });
}
