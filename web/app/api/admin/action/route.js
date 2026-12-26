import { SESSION, audit, isFresh, readCookie, sameOrigin, session } from '@/lib/auth';
import { bridge } from '@/lib/bridge';

const LABEL = { publish: b => `pubblica ${b.version} (${b.level}${b.beta ? ', beta' : ''})`, level: b => `gravità ${b.tag} → ${b.value}`,
  state: b => `stato ${b.tag} → ${b.value}`, body: b => `note di ${b.tag}` };

export async function POST(request) {
  const s = session(readCookie(request.headers.get('cookie'), SESSION));
  if (!s) return Response.json({ error: 'sessione scaduta' }, { status: 401 });
  if (!sameOrigin(request, s) || request.headers.get('content-type') !== 'application/json') return Response.json({ error: 'richiesta non valida' }, { status: 403 });
  const text = await request.text();
  let b;
  try { b = JSON.parse(text); } catch {}
  if (text.length > 20000 || !b || !Object.hasOwn(LABEL, b.action)) return Response.json({ error: 'richiesta non valida' }, { status: 400 });
  // le operazioni che arrivano agli utenti vogliono un accesso recente
  const delicate = b.action === 'publish' || b.action === 'state' || (b.action === 'level' && ['breaking', 'hotfix'].includes(b.value));
  if (delicate && !isFresh(s)) return Response.json({ error: 'Per questa operazione serve un accesso fatto da meno di 15 minuti.', reauth: true }, { status: 403 });
  const what = LABEL[b.action](b).slice(0, 120);
  try {
    await bridge('POST', '/action', b);
    audit(s.name, what);
    return Response.json({ ok: true });
  } catch (e) {
    audit(s.name, what + ' — ' + e.message.slice(0, 120), false);
    return Response.json({ error: e.message }, { status: 400 });
  }
}
