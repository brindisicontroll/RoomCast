import { statSync } from 'node:fs';
import path from 'node:path';
import { DATA, counters, live, present } from '@/lib/store';
import { github } from '@/lib/github';

export const dynamic = 'force-dynamic';

// peso vero dei file che il sito sta servendo
function sizes() {
  const files = { windows: 'RoomCast-Setup.exe', android: 'RoomCast.apk', server: 'roomcast-server.tar.gz' };
  return Object.fromEntries(Object.entries(files).map(([key, name]) => {
    try { return [key, statSync(path.join(DATA, 'downloads', name)).size]; } catch { return [key, 0]; }
  }));
}

export async function GET(request) {
  present(request);
  const [repo, site] = [await github(), counters()];
  const siteDownloads = Object.values(site.downloads).reduce((a, b) => a + b, 0);
  return Response.json({
    repo,
    live: live(),
    sizes: sizes(),
    views: site.views,
    days: site.days,
    downloads: siteDownloads + (repo?.githubDownloads || 0),
  }, { headers: { 'Cache-Control': 'no-store' } });
}
