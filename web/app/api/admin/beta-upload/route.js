// Pubblica una build beta dell'app: la chiama solo la action di rilascio su GitHub (non un browser),
// con una chiave a parte dal login admin, perché gira senza una persona davanti.
import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { DATA } from '@/lib/store';

export const dynamic = 'force-dynamic';

const DIR = process.env.BETA_ENGINE_DIR || path.join(DATA, 'beta-engine');
const KEY = process.env.BETA_UPLOAD_KEY || '';

export async function POST(request) {
  const auth = request.headers.get('authorization') || '';
  if (!KEY || auth !== `Bearer ${KEY}`) return Response.json({ error: 'non autorizzato' }, { status: 401 });

  const form = await request.formData();
  const version = String(form.get('version') || '');
  if (!/^\d+\.\d+\.\d+$/.test(version)) return Response.json({ error: 'versione non valida' }, { status: 400 });
  const installer = form.get('installer');
  if (!(installer instanceof File)) return Response.json({ error: 'manca il file' }, { status: 400 });

  const bytes = Buffer.from(await installer.arrayBuffer());
  const sha256 = createHash('sha256').update(bytes).digest('hex');

  await mkdir(DIR, { recursive: true });
  await writeFile(path.join(DIR, 'RoomCast-Setup.exe'), bytes);
  await writeFile(path.join(DIR, 'latest.json'), JSON.stringify({
    version, sha256,
    notesIt: String(form.get('notesIt') || ''),
    notesEn: String(form.get('notesEn') || ''),
  }));
  return Response.json({ ok: true });
}
