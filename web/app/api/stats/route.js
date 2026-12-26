import { counters } from '@/lib/store';
import { github } from '@/lib/github';

export const dynamic = 'force-dynamic';

export async function GET() {
  const [repo, site] = [await github(), counters()];
  const siteDownloads = Object.values(site.downloads).reduce((a, b) => a + b, 0);
  return Response.json({
    repo,
    views: site.views,
    days: site.days,
    downloads: siteDownloads + (repo?.githubDownloads || 0),
  }, { headers: { 'Cache-Control': 'no-store' } });
}
