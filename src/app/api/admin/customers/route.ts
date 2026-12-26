import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Order } from '@/models';
import { requireAdmin } from '@/lib/auth';
import { getOrderRecognizedRevenue } from '@/lib/finance';
import { roundMoney } from '@/lib/money';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function orderGross(order: any): number {
  const items = Array.isArray(order?.items) ? order.items : [];
  const fromItems = items.reduce(
    (sum: number, it: any) => sum + (Number(it?.qty) || 0) * (Number(it?.price) || 0),
    0
  );
  const stored = Number(order?.subtotal);
  return roundMoney(Number.isFinite(stored) && stored > 0 ? stored : fromItems);
}

export async function GET(request: Request) {
  try {
    if (!(await requireAdmin(request))) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    await connectDB();
    const orders = await Order.find().sort({ date: -1, createdAt: -1 }).lean();

    const byKey = new Map<string, any>();
    for (const o of orders as any[]) {
      const email = String(o.email || '').trim().toLowerCase();
      const phone = String(o.phone || '').trim();
      const key = email || phone || String(o._id);
      const gross = orderGross(o);
      const recognized = getOrderRecognizedRevenue(o);
      const refund = Math.max(0, Number(o.refundAmount) || 0);

      let row = byKey.get(key);
      if (!row) {
        row = {
          key,
          name: String(o.customer || 'Unknown Customer'),
          email: String(o.email || ''),
          phone: String(o.phone || ''),
          city: String(o.city || ''),
          ordersCount: 0,
          deliveredCount: 0,
          cancelledCount: 0,
          grossOrderValue: 0,
          recognizedRevenue: 0,
          refundedAmount: 0,
          lastOrderDate: String(o.date || ''),
          lastOrderId: String(o.orderId || ''),
          lastStatus: String(o.status || 'Pending'),
        };
        byKey.set(key, row);
      }
      row.ordersCount += 1;
      if (String(o.status || '').toLowerCase() === 'delivered') row.deliveredCount += 1;
      if (String(o.status || '').toLowerCase() === 'cancelled') row.cancelledCount += 1;
      row.grossOrderValue = roundMoney(row.grossOrderValue + gross);
      row.recognizedRevenue = roundMoney(row.recognizedRevenue + recognized);
      row.refundedAmount = roundMoney(row.refundedAmount + refund);
      if (String(o.date || '') > row.lastOrderDate) {
        row.lastOrderDate = String(o.date || '');
        row.lastOrderId = String(o.orderId || '');
        row.lastStatus = String(o.status || 'Pending');
      }
      if (!row.city && o.city) row.city = String(o.city);
      if (!row.phone && o.phone) row.phone = String(o.phone);
    }

    const customers = Array.from(byKey.values()).sort(
      (a, b) => b.lastOrderDate.localeCompare(a.lastOrderDate) || b.grossOrderValue - a.grossOrderValue
    );

    return NextResponse.json({
      customers,
      total: customers.length,
      basis: 'Derived from order records (grouped by email, then phone). Recognized revenue follows delivered/refund rules.',
    });
  } catch (err: any) {
    console.error('Get customers error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
