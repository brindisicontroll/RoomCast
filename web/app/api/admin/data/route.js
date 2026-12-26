import { SESSION, auditLog, isFresh, openSessions, readCookie, session } from '@/lib/auth';
import { bridge } from '@/lib/bridge';
import { counters, live } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const s = session(readCookie(request.headers.get('cookie'), SESSION), { touch: !new URL(request.url).searchParams.has('auto') });
  if (!s) return Response.json({ error: 'sessione scaduta' }, { status: 401 });
  const data = counters();
  const host = await bridge('GET', '/data').catch(e => ({ releases: [], runs: [], error: e.message }));
  const days = [...Array(30)].map((_, i) => {
    const day = new Date(Date.now() - (29 - i) * 864e5).toISOString().slice(0, 10);
    const a = data.analytics?.[day];
    return { day, views: data.days?.[day] || 0, visitors: a?.visitors.length || 0, pageviews: a?.pageviews || 0 };
  });
  const total = key => Object.entries(Object.values(data.analytics || {}).slice(-30).reduce((sum, d) => {
    for (const [name, n] of Object.entries(d[key] || {})) sum[name] = (sum[name] || 0) + n;
    return sum;
  }, {})).sort((a, b) => b[1] - a[1]).slice(0, 8);
  return Response.json({
    me: { name: s.name, fresh: isFresh(s) }, csrf: s.csrf,
    live: live(), views: data.views, downloads: data.downloads, days,
    pages: total('pages'), referrers: total('referrers'), languages: total('languages'), devices: total('devices'),
    releases: host.releases, runs: host.runs, hostError: host.error || null,
    audit: auditLog(), sessions: openSessions(),
  }, { headers: { 'Cache-Control': 'no-store' } });
}
