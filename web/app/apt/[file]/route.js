// Archivio apt: file preparati e firmati fuori da qui, serviti da data/apt
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { DATA } from '@/lib/store';

export const dynamic = 'force-dynamic';

const ALLOWED = /^(Packages(\.gz)?|Release(\.gpg)?|InRelease|roomcast\.gpg|setup\.sh|roomcast_\d+\.\d+\.\d+_all\.deb)$/;

export async function GET(request, { params }) {
  const { file } = await params;
  if (!ALLOWED.test(file)) return new Response('Not found', { status: 404 });
  try {
    const body = readFileSync(path.join(DATA, 'apt', file));
    const type = file.endsWith('.sh') || /Release$|Packages$/.test(file) ? 'text/plain; charset=utf-8' : 'application/octet-stream';
    return new Response(body, { headers: { 'Content-Type': type, 'Cache-Control': 'no-store' } });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
