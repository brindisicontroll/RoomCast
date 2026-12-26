import { createReadStream, statSync } from 'node:fs';
import { Readable } from 'node:stream';
import path from 'node:path';
import { DATA, addDownload, fresh } from '@/lib/store';

export const dynamic = 'force-dynamic';

const FILES = {
  windows: ['RoomCast-Setup.exe', 'application/octet-stream'],
  android: ['RoomCast.apk', 'application/vnd.android.package-archive'],
  server: ['roomcast-server.tar.gz', 'application/gzip'],
  checksums: ['SHA256SUMS.txt', 'text/plain; charset=utf-8'],
};

export async function GET(request, { params }) {
  const { what } = await params;
  if (!Object.hasOwn(FILES, what)) return new Response('Not found', { status: 404 });
  const [name, type] = FILES[what];
  const file = path.join(DATA, 'downloads', name);
  let size;
  try { size = statSync(file).size; } catch { return new Response('Not available', { status: 404 }); }
  if (what !== 'checksums' && fresh(request, what)) addDownload(what);
  return new Response(Readable.toWeb(createReadStream(file)), {
    headers: {
      'Content-Type': type, 'Content-Length': String(size), 'Cache-Control': 'no-store',
      'Content-Disposition': `attachment; filename="${name}"`,
    },
  });
}
