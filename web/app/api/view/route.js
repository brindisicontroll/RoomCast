import { addView, fresh } from '@/lib/store';

export async function POST(request) {
  if (fresh(request, 'view')) addView();
  return new Response(null, { status: 204 });
}
