import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getFinanceOverview } from '@/lib/finance';

export async function GET(request: Request) {
  try {
    const isAdmin = await requireAdmin(request);
    if (!isAdmin) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    const url = new URL(request.url);
    const from = url.searchParams.get('from') || undefined;
    const to = url.searchParams.get('to') || undefined;
    const data = await getFinanceOverview({ from, to });
    return NextResponse.json(data);
  } catch (err: any) {
    console.error('Finance overview error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
