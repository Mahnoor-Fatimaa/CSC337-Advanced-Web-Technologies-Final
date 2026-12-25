import { NextResponse } from 'next/server';
import { api } from '@/lib/api';
import { withRequest } from '@/lib/route';

export const dynamic = 'force-dynamic';

export const GET = withRequest(async (_request, context) => {
  let reachable = true;
  try {
    // The API's own health route also checks its database.
    await api('/api/health', { context, timeoutMs: 5000 });
  } catch {
    reachable = false;
  }
  return NextResponse.json(
    {
      status: reachable ? 'healthy' : 'unhealthy',
      uptime: Number(process.uptime().toFixed(1)),
      timestamp: new Date().toISOString(),
      dependencies: { api: reachable ? 'up' : 'down' },
    },
    { status: reachable ? 200 : 503, headers: { 'cache-control': 'no-store' } },
  );
});
